import { expect, test } from 'vitest'
import { EMPTY_REPORT, runReport, type ReportState } from './runReport'

const input = { posting: 'p', bullets: [{ id: 'b1', text: 't' }] }
const row = { id: 'r1', requirement: 'Figma', importance: 'required', status: 'covered', bulletIds: ['b1'], note: 'n' }
const ndjson = (...events: object[]) => events.map((e) => JSON.stringify(e) + '\n').join('')

async function run(fetchImpl: typeof fetch, signal = new AbortController().signal) {
  let state: ReportState = { ...EMPTY_REPORT, status: 'running' }
  await runReport(input, signal, (patch) => (state = patch(state)), { fetchImpl })
  return state
}
const respond = (body: string, init?: ResponseInit) => (async () => new Response(body, init)) as typeof fetch

test('rows then done', async () => {
  const done = { type: 'done', rows: 1, droppedLines: 2, droppedCitations: 1 }
  const state = await run(respond(ndjson({ type: 'row', row }, done)))
  expect(state).toMatchObject({ status: 'done', rows: [row], dropped: { lines: 2, citations: 1 } })
})

test('a stream that ends with no done is interrupted and keeps its rows', async () => {
  const state = await run(respond(ndjson({ type: 'row', row })))
  expect(state).toMatchObject({ status: 'failed', failure: 'interrupted', rows: [row] })
})

test('an error event after rows keeps the rows', async () => {
  const state = await run(respond(ndjson({ type: 'row', row }, { type: 'error', code: 'timeout' })))
  expect(state).toMatchObject({ status: 'failed', failure: 'timeout', rows: [row] })
})

test('an error status with a code uses the code', async () => {
  const state = await run(respond(JSON.stringify({ code: 'refused' }), { status: 422 }))
  expect(state).toMatchObject({ status: 'failed', failure: 'refused' })
})

test('a bare 429 from the firewall is rate_limited with the retry time', async () => {
  const state = await run(respond('Too Many Requests', { status: 429, headers: { 'retry-after': '120' } }))
  expect(state).toMatchObject({ status: 'failed', failure: 'rate_limited', retryAfterSeconds: 120 })
})

test('a key goes in its own header and never in the body', async () => {
  let sent: RequestInit | undefined
  const fetchImpl = (async (_url: string, init: RequestInit) => {
    sent = init
    return new Response('')
  }) as unknown as typeof fetch
  await runReport(input, new AbortController().signal, () => {}, { fetchImpl, apiKey: 'sk-test' })
  expect(new Headers(sent?.headers).get('x-anthropic-key')).toBe('sk-test')
  expect(String(sent?.body)).not.toContain('sk-test')
})

test('a rejected fetch is offline', async () => {
  const state = await run((async () => {
    throw new TypeError('Failed to fetch')
  }) as typeof fetch)
  expect(state).toMatchObject({ status: 'failed', failure: 'offline' })
})

test('an aborted run changes nothing', async () => {
  const controller = new AbortController()
  controller.abort()
  const state = await run((async () => {
    throw new DOMException('aborted', 'AbortError')
  }) as typeof fetch, controller.signal)
  expect(state.status).toBe('running')
})
