import { expect, test } from 'vitest'
import { NO_EVIDENCE_NOTE, parseLine, validateCitations, type ModelRow } from './report'

const row: ModelRow = {
  requirement: 'Figma',
  importance: 'required',
  status: 'covered',
  bulletIds: ['b1', 'b9'],
  note: 'Used daily.',
}
const known = new Set(['b1', 'b2'])

test('parseLine accepts a valid row', () => {
  expect(parseLine(JSON.stringify(row))).toEqual(row)
})

test('parseLine rejects malformed JSON', () => {
  expect(parseLine('{"requirement":')).toBeNull()
})

test('parseLine rejects an unknown status', () => {
  expect(parseLine(JSON.stringify({ ...row, status: 'maybe' }))).toBeNull()
})

test('parseLine rejects extra keys', () => {
  expect(parseLine(JSON.stringify({ ...row, quote: 'made up' }))).toBeNull()
})

test('validateCitations removes unknown ids and counts them', () => {
  const out = validateCitations(row, known)
  expect(out.row.bulletIds).toEqual(['b1'])
  expect(out.dropped).toBe(1)
  expect(out.row.status).toBe('covered')
})

test('a row left with no citations becomes missing with the fixed note', () => {
  const out = validateCitations({ ...row, bulletIds: ['b9'] }, known)
  expect(out.row).toMatchObject({ status: 'missing', bulletIds: [], note: NO_EVIDENCE_NOTE })
  expect(out.dropped).toBe(1)
})

test('a missing row never keeps citations', () => {
  const out = validateCitations({ ...row, status: 'missing', bulletIds: ['b1'] }, known)
  expect(out.row.bulletIds).toEqual([])
  expect(out.row.note).toBe('Used daily.')
  expect(out.dropped).toBe(0)
})

test('duplicate ids are collapsed without counting as dropped', () => {
  const out = validateCitations({ ...row, bulletIds: ['b1', 'b1'] }, known)
  expect(out.row.bulletIds).toEqual(['b1'])
  expect(out.dropped).toBe(0)
})
