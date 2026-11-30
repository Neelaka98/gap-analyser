export const LIMITS = {
  postingMin: 200,
  postingMax: 15_000,
  bulletsMin: 3,
  bulletsMax: 150,
  bulletMax: 600,
  splitMinLength: 20,
} as const

const n = (value: number) => value.toLocaleString('en-US')

export function inputProblems(
  posting: string,
  bullets: { text: string }[],
): { posting?: string; bullets?: string } {
  const problems: { posting?: string; bullets?: string } = {}
  const length = posting.trim().length
  if (length < LIMITS.postingMin) {
    problems.posting = `Paste the full posting. It needs at least ${n(LIMITS.postingMin)} characters and has ${n(length)}.`
  } else if (length > LIMITS.postingMax) {
    problems.posting = `The posting is too long. The limit is ${n(LIMITS.postingMax)} characters and it has ${n(length)}.`
  }
  if (bullets.length < LIMITS.bulletsMin) {
    problems.bullets = `Add at least ${LIMITS.bulletsMin} CV bullets.`
  } else if (bullets.length > LIMITS.bulletsMax) {
    problems.bullets = `The limit is ${LIMITS.bulletsMax} CV bullets. Remove ${bullets.length - LIMITS.bulletsMax}.`
  } else if (bullets.some((b) => b.text.length > LIMITS.bulletMax)) {
    problems.bullets = `Each bullet can have at most ${LIMITS.bulletMax} characters. Shorten the long ones.`
  } else if (bullets.some((b) => b.text.trim().length === 0)) {
    problems.bullets = 'Remove or fill in the empty bullets.'
  }
  return problems
}
