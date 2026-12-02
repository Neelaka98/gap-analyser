import type { Page } from '@playwright/test'

export const POSTING =
  'We are hiring a product designer who works in Figma every day, builds and maintains design systems, runs usability tests with real customers, and partners closely with engineers to ship accessible interfaces on the web.'

const row = (n: number, requirement: string, status: string, bulletIds: string[]) => ({
  type: 'row',
  row: { id: `r${n}`, requirement, importance: 'required', status, bulletIds, note: `Note for ${requirement}.` },
})

export const ROWS = [
  row(1, 'Figma', 'covered', ['b1']),
  row(2, 'Design systems', 'wording_gap', ['b2']),
  row(3, 'Usability testing', 'missing', []),
]
export const DONE = { type: 'done', rows: 3, droppedLines: 0, droppedCitations: 0 }

const ndjson = (events: object[]) => events.map((e) => JSON.stringify(e) + '\n').join('')

export async function mockStream(page: Page, events: object[]) {
  await page.route('**/api/analyse', (route) =>
    route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: ndjson(events) }),
  )
}

export async function mockStatus(page: Page, status: number, body: string, headers: Record<string, string> = {}) {
  await page.route('**/api/analyse', (route) => route.fulfill({ status, body, headers }))
}

// Rows are found by their header cell. A row's full accessible name also
// holds cited bullet text, which can contain another row's requirement.
export const rowFor = (page: Page, requirement: string) =>
  page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: requirement, exact: true }) })

// Without a key the page runs the free keyword check, so a full run needs one.
// The route is mocked in these tests, so the key is never checked.
export async function fillInputs(page: Page) {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByLabel('Anthropic API key (optional)').fill('sk-test')
}
