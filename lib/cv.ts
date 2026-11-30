import { LIMITS } from './limits'
import type { Bullet } from './report'

const LIST_MARKER = /^\s*(?:[-*•–·▪]|\d+[.)])\s+/

export function splitBullets(text: string): Bullet[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(LIST_MARKER, '').trim())
    .filter((line) => line.length >= LIMITS.splitMinLength)
    .map((line, index) => ({ id: `b${index + 1}`, text: line }))
}

// Ids are never reused after a delete, because report rows on screen may
// still cite the deleted id and must not start pointing at a new bullet.
export function nextBulletId(bullets: Bullet[]): string {
  const highest = bullets.reduce((max, b) => Math.max(max, Number(b.id.slice(1))), 0)
  return `b${highest + 1}`
}
