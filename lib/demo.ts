import reports from '@/data/example-reports.json'
import sampleCv from '@/data/sample-cv.json'
import postings from '@/data/sample-postings.json'
import { splitBullets } from './cv'
import { KeyRequiredError, textDeltas } from './anthropic'
import type { Deltas } from './handler'
import type { Bullet } from './report'

export const SAMPLE_POSTINGS: { id: string; title: string; text: string }[] = postings
const EXAMPLE_REPORTS: Record<string, unknown[]> = reports
const SAMPLE_BULLETS = splitBullets(sampleCv.join('\n'))

// The example reports cite sample bullets by id, so they only make sense for
// the untouched sample CV and an untouched sample posting.
export function exampleFor(posting: string, bullets: Bullet[]): unknown[] | null {
  const sample = SAMPLE_POSTINGS.find((p) => p.text.trim() === posting.trim())
  const sameCv =
    bullets.length === SAMPLE_BULLETS.length &&
    bullets.every((b, i) => b.id === SAMPLE_BULLETS[i].id && b.text === SAMPLE_BULLETS[i].text)
  return sample && sameCv ? (EXAMPLE_REPORTS[sample.id] ?? null) : null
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
