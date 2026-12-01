import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { admin, anonymous, bullets, hasDb, makeUser } from './helpers'

describe.skipIf(!hasDb)('row-level security and caps', () => {
  let a: Awaited<ReturnType<typeof makeUser>>
  let b: Awaited<ReturnType<typeof makeUser>>
  let cvId: string
  let reportId: string

  beforeAll(async () => {
    a = await makeUser()
    b = await makeUser()
    const cv = await a.client.from('cvs').insert({ title: 'Mine', bullets }).select('id').single()
    expect(cv.error).toBeNull()
    cvId = cv.data!.id
    const report = await a.client
      .from('reports')
      .insert({ cv_id: cvId, title: 'Designer at Acme', posting: 'x'.repeat(200), bullets, rows: [] })
      .select('id')
      .single()
    expect(report.error).toBeNull()
    reportId = report.data!.id
  })
  afterAll(async () => {
    await a.remove()
    await b.remove()
  })

  test('the owner reads their own rows', async () => {
    expect((await a.client.from('cvs').select('id')).data).toHaveLength(1)
    expect((await a.client.from('reports').select('id')).data).toHaveLength(1)
  })

  test('another user and a signed-out visitor read nothing', async () => {
    expect((await b.client.from('cvs').select('id')).data).toEqual([])
    expect((await b.client.from('reports').select('id')).data).toEqual([])
    // anon has no table grant, so a signed-out read is refused outright rather than filtered to nothing.
    expect((await anonymous().from('cvs').select('id')).data ?? []).toEqual([])
  })

  test('another user cannot update or delete the rows', async () => {
    await b.client.from('cvs').update({ title: 'Stolen' }).eq('id', cvId)
    await b.client.from('reports').delete().eq('id', reportId)
    const cv = await a.client.from('cvs').select('title').eq('id', cvId).single()
    expect(cv.data!.title).toBe('Mine')
    expect((await a.client.from('reports').select('id')).data).toHaveLength(1)
  })

  test('a user cannot insert a row owned by someone else', async () => {
    const res = await b.client.from('cvs').insert({ title: 'Planted', bullets, user_id: a.id })
    expect(res.error).not.toBeNull()
  })

  test('the 21st CV is refused', async () => {
    for (let i = 0; i < 20; i++) {
      expect((await b.client.from('cvs').insert({ title: `CV ${i}`, bullets })).error).toBeNull()
    }
    expect((await b.client.from('cvs').insert({ title: 'One too many', bullets })).error).not.toBeNull()
  })

  test('deleting a CV keeps its reports', async () => {
    await a.client.from('cvs').delete().eq('id', cvId)
    const report = await a.client.from('reports').select('cv_id').eq('id', reportId).single()
    expect(report.data!.cv_id).toBeNull()
  })

  test('deleting the account removes every row', async () => {
    const c = await makeUser()
    await c.client.from('cvs').insert({ title: 'Going away', bullets })
    await c.remove()
    const left = await admin().from('cvs').select('id').eq('user_id', c.id)
    expect(left.data).toEqual([])
  })
})
