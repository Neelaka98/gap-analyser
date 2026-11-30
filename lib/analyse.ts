import { parseLine, validateCitations, type ReportEvent } from './report'

export async function* toEvents(
  deltas: AsyncIterable<string>,
  knownIds: ReadonlySet<string>,
): AsyncGenerator<ReportEvent> {
  let buffer = ''
  let rows = 0
  let droppedLines = 0
  let droppedCitations = 0

  const toRow = (raw: string): ReportEvent | null => {
    const line = raw.trim()
    if (!line) return null
    const parsed = parseLine(line)
    if (!parsed) {
      droppedLines += 1
      return null
    }
    const { row, dropped } = validateCitations(parsed, knownIds)
    droppedCitations += dropped
    rows += 1
    return { type: 'row', row: { id: `r${rows}`, ...row } }
  }

  for await (const delta of deltas) {
    buffer += delta
    let newline = buffer.indexOf('\n')
    while (newline >= 0) {
      const event = toRow(buffer.slice(0, newline))
      buffer = buffer.slice(newline + 1)
      if (event) yield event
      newline = buffer.indexOf('\n')
    }
  }
  const last = toRow(buffer)
  if (last) yield last
  yield { type: 'done', rows, droppedLines, droppedCitations }
}
