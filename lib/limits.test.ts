import { expect, test } from 'vitest'
import { inputProblems, LIMITS } from './limits'

const okPosting = 'x'.repeat(LIMITS.postingMin)
const okBullets = [{ text: 'a' }, { text: 'b' }, { text: 'c' }]

test('valid input has no problems', () => {
  expect(inputProblems(okPosting, okBullets)).toEqual({})
})

test('short posting is reported with the limit', () => {
  expect(inputProblems('short', okBullets).posting).toContain('200')
})

test('long posting is reported with the limit', () => {
  expect(inputProblems('x'.repeat(LIMITS.postingMax + 1), okBullets).posting).toContain('15,000')
})

test('too few bullets is reported', () => {
  expect(inputProblems(okPosting, okBullets.slice(0, 2)).bullets).toContain('3')
})

test('an over-long bullet is reported', () => {
  const bullets = [...okBullets, { text: 'x'.repeat(LIMITS.bulletMax + 1) }]
  expect(inputProblems(okPosting, bullets).bullets).toContain('600')
})
