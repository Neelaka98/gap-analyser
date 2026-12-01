import Anthropic from '@anthropic-ai/sdk'
import { expect, test } from 'vitest'
import sampleCv from '@/data/sample-cv.json'
import { toEvents } from './analyse'
import { KeyRequiredError, toErrorCode } from './anthropic'
import { splitBullets } from './cv'
import { chooseDeltas, exampleFor, replay, SAMPLE_POSTINGS } from './demo'
import type { ReportEvent } from './report'

const bullets = splitBullets(sampleCv.join('\n'))
const signal = new AbortController().signal
const drain = async (it: AsyncIterable<string>) => {
  const out: string[] = []
  for await (const chunk of it) out.push(chunk)
  return out
}

test.each(SAMPLE_POSTINGS.map((p) => [p.id, p.text]))(
  'the %s example passes the live parser and citation check with nothing dropped',
  async (_id, posting) => {
    const rows = exampleFor(posting, bullets)
    expect(rows).not.toBeNull()
    const events: ReportEvent[] = []
    for await (const e of toEvents(replay(rows!, 0), new Set(bullets.map((b) => b.id)))) events.push(e)
    expect(events.at(-1)).toEqual({ type: 'done', rows: rows!.length, droppedLines: 0, droppedCitations: 0 })
  },
)

test('an edited CV or posting has no example', () => {
  const posting = SAMPLE_POSTINGS[0].text
  expect(exampleFor(posting + ' Extra line.', bullets)).toBeNull()
  expect(exampleFor(posting, bullets.slice(1))).toBeNull()
  expect(exampleFor(posting, [{ ...bullets[0], text: 'Changed' }, ...bullets.slice(1)])).toBeNull()
})

test('no key and no example asks for a key', async () => {
  const deltas = chooseDeltas(undefined, undefined, 0)
  await expect(drain(deltas('any posting', bullets, signal))).rejects.toBeInstanceOf(KeyRequiredError)
})

test('no key with the samples replays the example', async () => {
  const deltas = chooseDeltas(undefined, undefined, 0)
  const lines = await drain(deltas(SAMPLE_POSTINGS[1].text, bullets, signal))
  expect(lines.length).toBeGreaterThan(3)
})

test('a key always runs live with that key, even on the samples', async () => {
  let usedKey = ''
  const live = async function* (_p: string, _b: unknown, _s: AbortSignal, key: string) {
    usedKey = key
    yield 'live\n'
  }
  const deltas = chooseDeltas('sk-test', live, 0)
  expect(await drain(deltas(SAMPLE_POSTINGS[0].text, bullets, signal))).toEqual(['live\n'])
  expect(usedKey).toBe('sk-test')
})

test('key errors map to their own codes', () => {
  expect(toErrorCode(new KeyRequiredError(), false)).toBe('key_required')
  expect(toErrorCode(Object.create(Anthropic.AuthenticationError.prototype), false)).toBe('key_invalid')
})
