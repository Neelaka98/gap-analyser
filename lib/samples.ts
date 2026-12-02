import sampleCv from '@/data/sample-cv.json'
import postings from '@/data/sample-postings.json'
import { splitBullets } from './cv'
import type { Bullet } from './report'

// Kept apart from demo.ts, which imports the Anthropic SDK, so the page can use it.
export const SAMPLE_POSTINGS: { id: string; title: string; text: string }[] = postings
const SAMPLE_BULLETS = splitBullets(sampleCv.join('\n'))

// The example reports cite sample bullets by id, so they only make sense for
// the untouched sample CV and an untouched sample posting. Returns that posting's id.
export function sampleFor(posting: string, bullets: Bullet[]): string | null {
  const sample = SAMPLE_POSTINGS.find((p) => p.text.trim() === posting.trim())
  const sameCv =
    bullets.length === SAMPLE_BULLETS.length &&
    bullets.every((b, i) => b.id === SAMPLE_BULLETS[i].id && b.text === SAMPLE_BULLETS[i].text)
  return sample && sameCv ? sample.id : null
}
