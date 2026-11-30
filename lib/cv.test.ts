import { expect, test } from 'vitest'
import { nextBulletId, splitBullets } from './cv'

test('one bullet per non-empty line, ids in order', () => {
  const text = 'Designed the checkout flow in Figma\n\nBuilt the component library in React'
  expect(splitBullets(text)).toEqual([
    { id: 'b1', text: 'Designed the checkout flow in Figma' },
    { id: 'b2', text: 'Built the component library in React' },
  ])
})

test('list markers are removed', () => {
  const text = [
    '- Ran usability tests with twelve customers',
    '• Rebuilt the landing page in Next.js',
    '3. Cut page weight by half on the home page',
    '* Wrote the design tokens documentation',
  ].join('\r\n')
  expect(splitBullets(text).map((b) => b.text)).toEqual([
    'Ran usability tests with twelve customers',
    'Rebuilt the landing page in Next.js',
    'Cut page weight by half on the home page',
    'Wrote the design tokens documentation',
  ])
})

test('headings and dates under 20 characters are dropped', () => {
  expect(splitBullets('Experience\n2021 to 2024\nLed the redesign of the booking flow')).toHaveLength(1)
})

test('long bullets are kept whole so the limit check can report them', () => {
  const long = 'x'.repeat(700)
  expect(splitBullets(long)[0].text).toHaveLength(700)
})

test('nextBulletId continues after the highest id, even with gaps', () => {
  expect(nextBulletId([{ id: 'b1', text: 'a' }, { id: 'b7', text: 'b' }])).toBe('b8')
  expect(nextBulletId([])).toBe('b1')
})
