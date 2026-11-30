import { expect, test } from 'vitest'
import { readNdjson } from './stream'

const streamOf = (...parts: string[]) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder()
      for (const part of parts) controller.enqueue(encoder.encode(part))
      controller.close()
    },
  })
const done = '{"type":"done","rows":0,"droppedLines":0,"droppedCitations":0}'

test('yields one event per line', async () => {
  const out = []
  for await (const event of readNdjson(streamOf(done + '\n' + done + '\n'))) out.push(event)
  expect(out).toHaveLength(2)
})

test('a line split across chunks is reassembled', async () => {
  const out = []
  for await (const event of readNdjson(streamOf(done.slice(0, 12), done.slice(12) + '\n'))) out.push(event)
  expect(out).toEqual([JSON.parse(done)])
})

test('an unterminated tail is ignored, because it is a cut stream', async () => {
  const out = []
  for await (const event of readNdjson(streamOf(done + '\n', '{"type":"ro'))) out.push(event)
  expect(out).toHaveLength(1)
})
