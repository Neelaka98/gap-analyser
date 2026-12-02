import reports from '@/data/example-reports.json'
import { KeyRequiredError, textDeltas } from './anthropic'
import type { Deltas } from './handler'
import type { Bullet } from './report'
import { sampleFor } from './samples'

export { SAMPLE_POSTINGS } from './samples'
const EXAMPLE_REPORTS: Record<string, unknown[]> = reports

export function exampleFor(posting: string, bullets: Bullet[]): unknown[] | null {
  const id = sampleFor(posting, bullets)
  return id ? (EXAMPLE_REPORTS[id] ?? null) : null
}

// Example rows go through the same line parser and citation check as live output.
export async function* replay(rows: unknown[], delayMs: number): AsyncGenerator<string> {
  for (const row of rows) {
    await new Promise((resolve) => setTimeout(resolve, delayMs))
    yield JSON.stringify(row) + '\n'
  }
}

export function chooseDeltas(apiKey: string | undefined, live = textDeltas, delayMs = 250): Deltas {
  return async function* (posting, bullets, signal) {
    if (apiKey) return yield* live(posting, bullets, signal, apiKey)
    const example = exampleFor(posting, bullets)
    if (!example) throw new KeyRequiredError()
    yield* replay(example, delayMs)
  }
}
