import { expect, test } from 'vitest'
import { pickRegion, pickTrack, postings } from './postings'

test('the committed file parses and its totals add up', () => {
  expect(postings.total).toBe(1500)
  expect(postings.tracks.reduce((sum, t) => sum + t.postings, 0)).toBe(postings.total)
  expect(postings.regions.reduce((sum, r) => sum + r.total, 0)).toBe(postings.total)
  for (const track of postings.tracks) {
    expect(track.regions.reduce((sum, r) => sum + r.postings, 0)).toBe(track.postings)
  }
})

test('requirements are in descending order of share', () => {
  for (const track of postings.tracks) {
    const shares = track.requirements.map((r) => r.share)
    expect(shares).toEqual([...shares].sort((a, b) => b - a))
  }
})

test('pickTrack falls back to designer', () => {
  expect(pickTrack('frontend').id).toBe('frontend')
  expect(pickTrack(undefined).id).toBe('designer')
  expect(pickTrack('<script>').id).toBe('designer')
})

test('pickRegion returns null for a missing or unknown region', () => {
  const designer = pickTrack('designer')
  expect(pickRegion(designer, 'United States')?.postings).toBe(214)
  expect(pickRegion(designer, undefined)).toBeNull()
  expect(pickRegion(designer, 'Atlantis')).toBeNull()
})
