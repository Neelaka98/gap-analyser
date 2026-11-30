import type { ReportEvent } from './report'

export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncGenerator<ReportEvent> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    buffer += decoder.decode(value, { stream: true })
    let newline = buffer.indexOf('\n')
    while (newline >= 0) {
      const line = buffer.slice(0, newline).trim()
      buffer = buffer.slice(newline + 1)
      if (line) yield JSON.parse(line) as ReportEvent
      newline = buffer.indexOf('\n')
    }
  }
}
