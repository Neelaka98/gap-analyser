import { expect, test } from 'vitest'
import sampleCv from '@/data/sample-cv.json'
import { splitBullets } from './cv'
import { SAMPLE_POSTINGS, sampleFor } from './samples'

const bullets = splitBullets(sampleCv.join('\n'))

test('sampleFor names the sample posting only with the untouched sample CV', () => {
  expect(sampleFor(SAMPLE_POSTINGS[0].text + '\n', bullets)).toBe(SAMPLE_POSTINGS[0].id)
  expect(sampleFor(SAMPLE_POSTINGS[0].text, bullets.slice(1))).toBeNull()
  expect(sampleFor('Some other posting', bullets)).toBeNull()
})
