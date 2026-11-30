import { expect, test } from 'vitest'
import { toEvents } from './analyse'
import { buildUserMessage } from './prompt'
import type { ReportEvent } from './report'

async function* chunks(...parts: string[]) {
  for (const part of parts) yield part
}
async function collect(gen: AsyncIterable<ReportEvent>) {
  const out: ReportEvent[] = []
  for await (const event of gen) out.push(event)
  return out
}
const line = (over: object = {}) =>
  JSON.stringify({ requirement: 'Figma', importance: 'required', status: 'covered', bulletIds: ['b1'], note: 'n', ...over })
const known = new Set(['b1', 'b2'])

test('rows get server ids and a done event closes the stream', async () => {
  const events = await collect(toEvents(chunks(line() + '\n' + line({ requirement: 'React' }) + '\n'), known))
  expect(events.map((e) => e.type)).toEqual(['row', 'row', 'done'])
  expect(events[0]).toMatchObject({ row: { id: 'r1', requirement: 'Figma' } })
  expect(events[1]).toMatchObject({ row: { id: 'r2', requirement: 'React' } })
  expect(events[2]).toEqual({ type: 'done', rows: 2, droppedLines: 0, droppedCitations: 0 })
})

test('a line split across deltas is reassembled', async () => {
  const text = line()
  const events = await collect(toEvents(chunks(text.slice(0, 10), text.slice(10) + '\n'), known))
  expect(events[0].type).toBe('row')
})

test('a final line with no newline still counts', async () => {
  const events = await collect(toEvents(chunks(line()), known))
  expect(events.map((e) => e.type)).toEqual(['row', 'done'])
})

test('bad lines and unknown citations are dropped and counted', async () => {
  const text = ['```json', line({ bulletIds: ['b1', 'b9'] }), 'not json', ''].join('\n')
  const events = await collect(toEvents(chunks(text), known))
  expect(events.at(-1)).toEqual({ type: 'done', rows: 1, droppedLines: 2, droppedCitations: 1 })
})

test('an upstream error surfaces after the rows already produced', async () => {
  async function* failing() {
    yield line() + '\n'
    throw new Error('boom')
  }
  const gen = toEvents(failing(), known)
  expect((await gen.next()).value).toMatchObject({ type: 'row' })
  await expect(gen.next()).rejects.toThrow('boom')
})

test('the user message labels the posting and lists bullets by id', () => {
  const message = buildUserMessage('We need Figma.', [{ id: 'b1', text: 'Designed in Figma' }])
  expect(message).toContain('<posting>\nWe need Figma.\n</posting>')
  expect(message).toContain('b1: Designed in Figma')
})
