import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { DONE, fillInputs, mockStatus, mockStream, POSTING, rowFor, ROWS } from './fixtures'

test('a full run on the sample CV shows rows with cited bullet text', async ({ page }) => {
  await mockStream(page, [...ROWS, DONE])
  await fillInputs(page)
  const firstBullet = await page.getByLabel('Bullet b1', { exact: true }).inputValue()
  await page.getByRole('button', { name: 'Analyse' }).click()

  const table = page.getByRole('table', { name: 'Gap report' })
  await expect(table.getByRole('row')).toHaveCount(4)
  await expect(rowFor(page, 'Figma')).toContainText(`b1: ${firstBullet}`)
  await expect(rowFor(page, 'Design systems')).toContainText('Wording gap')
  await expect(page.getByRole('button', { name: 'Regenerate' })).toBeVisible()
})

test('a pasted CV can be edited before the run and the edit is what gets cited', async ({ page }) => {
  await mockStream(page, [...ROWS, DONE])
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByLabel('Paste your CV').fill(
    ['- Designed the checkout flow in Figma', '- Built a token based component library', '- Shipped the booking redesign to production'].join('\n'),
  )
  await page.getByRole('button', { name: 'Split into bullets' }).click()
  await page.getByLabel('Bullet b1', { exact: true }).fill('Designed every screen of the checkout in Figma')
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(rowFor(page, 'Figma')).toContainText('b1: Designed every screen of the checkout in Figma')
})

test('input problems are shown with the limit and no request is made', async ({ page }) => {
  let called = false
  await page.route('**/api/analyse', (route) => {
    called = true
    return route.abort()
  })
  await page.goto('/')
  await page.getByLabel('Job posting').fill('too short')
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByText(/at least 200 characters/)).toBeVisible()
  await expect(page.getByText('Add at least 3 CV bullets.')).toBeVisible()
  expect(called).toBe(false)
})

test('a row can be overridden and restored', async ({ page }) => {
  await mockStream(page, [...ROWS, DONE])
  await fillInputs(page)
  await page.getByRole('button', { name: 'Analyse' }).click()

  const row = rowFor(page, 'Usability testing')
  await row.getByText('Edit row').click()
  await row.getByLabel('Status').selectOption('covered')
  await row.getByLabel('Cited bullets').selectOption(['b3'])
  await expect(row).toContainText('Edited by you')
  await expect(row).toContainText('Covered')

  await row.getByRole('button', { name: 'Restore' }).click()
  await expect(row).not.toContainText('Edited by you')
  await expect(row).toContainText('Missing')
})

test('editing the posting marks the report stale and regenerate reruns it', async ({ page }) => {
  await mockStream(page, [...ROWS, DONE])
  await fillInputs(page)
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('table', { name: 'Gap report' })).toBeVisible()

  await page.getByLabel('Job posting').fill(POSTING + ' Experience with motion design is a bonus.')
  await expect(page.getByText('The inputs changed since this report was made.')).toBeVisible()

  await page.unroute('**/api/analyse')
  await mockStream(page, [ROWS[0], { ...DONE, rows: 1 }])
  await page.getByRole('button', { name: 'Regenerate' }).click()
  await expect(page.getByRole('table', { name: 'Gap report' }).getByRole('row')).toHaveCount(2)
  await expect(page.getByText('The inputs changed since this report was made.')).toBeHidden()
})

test('a stream cut after two rows keeps the rows and offers retry', async ({ page }) => {
  await mockStream(page, ROWS.slice(0, 2))
  await fillInputs(page)
  await page.getByRole('button', { name: 'Analyse' }).click()

  const alert = page.getByRole('main').getByRole('alert')
  await expect(alert).toContainText('The connection dropped after 2 rows.')
  await expect(alert).toBeFocused()
  await expect(page.getByRole('table', { name: 'Gap report' }).getByRole('row')).toHaveCount(3)

  await page.unroute('**/api/analyse')
  await mockStream(page, [...ROWS, DONE])
  await alert.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('table', { name: 'Gap report' }).getByRole('row')).toHaveCount(4)
  await expect(page.getByRole('main').getByRole('alert')).toBeHidden()
})

test('retry after clearing the key runs the keyword check and sends nothing', async ({ page }) => {
  await mockStream(page, ROWS.slice(0, 2))
  await fillInputs(page)
  await page.getByRole('button', { name: 'Analyse' }).click()
  const alert = page.getByRole('main').getByRole('alert')
  await expect(alert).toContainText('The connection dropped after 2 rows.')

  let called = false
  await page.unroute('**/api/analyse')
  await page.route('**/api/analyse', (route) => {
    called = true
    return route.abort()
  })
  await page.getByLabel('Anthropic API key (optional)').fill('')
  await alert.getByRole('button', { name: 'Retry' }).click()

  await expect(page.getByRole('table', { name: 'Keyword check' })).toBeVisible()
  expect(called).toBe(false)
})

test('a 429 shows the limit message with the wait and no retry button', async ({ page }) => {
  await mockStatus(page, 429, 'Too Many Requests', { 'retry-after': '120' })
  await fillInputs(page)
  await page.getByRole('button', { name: 'Analyse' }).click()
  const alert = page.getByRole('main').getByRole('alert')
  await expect(alert).toContainText('You have reached the limit for now. Try again in about 2 minutes.')
  await expect(alert.getByRole('button', { name: 'Retry' })).toHaveCount(0)
})

test('a refusal tells the visitor to edit the posting', async ({ page }) => {
  await mockStatus(page, 422, JSON.stringify({ code: 'refused' }), { 'content-type': 'application/json' })
  await fillInputs(page)
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('The model declined to analyse this posting.')
})

test('dropped rows and citations are reported under the table', async ({ page }) => {
  await mockStream(page, [...ROWS, { ...DONE, droppedLines: 1, droppedCitations: 2 }])
  await fillInputs(page)
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByText('1 rows and 2 citations')).toBeVisible()
})

test('the finished report has no detectable accessibility violations', async ({ page }) => {
  await mockStream(page, [...ROWS, DONE])
  await fillInputs(page)
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('table', { name: 'Gap report' })).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})

test('with no key, the sample CV and a sample posting get the keyword check and the example report', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use the sample posting: Product designer' }).click()
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('table', { name: 'Keyword check' })).toBeVisible()

  await page.getByRole('button', { name: 'See an example full report' }).click()
  await expect(page.getByRole('table', { name: 'Gap report' }).getByRole('row')).toHaveCount(13)
  await expect(page.getByText(/Example report, written in advance by Claude/)).toBeVisible()
  await expect(rowFor(page, 'Information architecture')).toContainText('Wording gap')
  await expect(page.getByRole('table', { name: 'Keyword check' })).toHaveCount(0)
})

test('editing the posting after a sample check removes the example report button', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Use the sample posting: Product designer' }).click()
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('table', { name: 'Keyword check' })).toBeVisible()

  const posting = page.getByLabel('Job posting')
  await posting.fill((await posting.inputValue()) + ' Edited.')

  await expect(page.getByText('The inputs changed since this report was made.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'See an example full report' })).toHaveCount(0)
})

test('with no key, an own posting gets the keyword check and nothing is sent', async ({ page }) => {
  let called = false
  await page.route('**/api/analyse', (route) => {
    called = true
    return route.abort()
  })
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()

  await expect(page.getByRole('group', { name: 'Checked as a designer role' })).toBeVisible()
  await expect(page.getByText(/This check looks for keywords/)).toBeVisible()
  await expect(rowFor(page, 'Figma')).toContainText('Found')
  await expect(rowFor(page, 'Working with PMs and engineers')).toBeVisible()
  await expect(page.getByRole('button', { name: 'See an example full report' })).toHaveCount(0)
  expect(called).toBe(false)
})

test('switching the role reruns the keyword check with that role', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await page.getByRole('radio', { name: 'Front-end role' }).check()

  await expect(page.getByRole('group', { name: 'Checked as a front-end role' })).toBeVisible()
  await expect(rowFor(page, 'Working with PMs and engineers')).toHaveCount(0)
  await expect(rowFor(page, 'Figma')).toContainText('of front-end postings')
})

test('a posting for neither role asks which kind it is', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(
    'Management accountant\n\nWe are looking for a management accountant to run month-end close, prepare board packs and forecasts, keep the general ledger in order and work with budget holders across the business on spending and savings.',
  )
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()

  await expect(page.getByRole('group', { name: 'What kind of role is this?' })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Keyword check' })).toHaveCount(0)
  await page.getByRole('radio', { name: 'Something else' }).check()
  await expect(page.getByText('The free check covers design and front-end roles for now.')).toBeVisible()
})

test('editing the posting marks the keyword check stale', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await page.getByLabel('Job posting').fill(POSTING + ' Experience with motion design is a bonus.')
  await expect(page.getByText('The inputs changed since this report was made.')).toBeVisible()
})

test('the keyword check has no detectable accessibility violations', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByRole('button', { name: 'Use the sample CV' }).click()
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('table', { name: 'Keyword check' })).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})

test('a key is sent in a header and the report is not labelled as an example', async ({ page }) => {
  let key: string | null = null
  await page.route('**/api/analyse', (route) => {
    key = route.request().headers()['x-anthropic-key'] ?? null
    return route.fulfill({
      status: 200,
      contentType: 'application/x-ndjson',
      body: [...ROWS, DONE].map((e) => JSON.stringify(e) + '\n').join(''),
    })
  })
  await fillInputs(page)
  await page.getByLabel('Anthropic API key (optional)').fill('sk-test')
  await page.getByRole('button', { name: 'Analyse' }).click()
  await expect(page.getByRole('table', { name: 'Gap report' }).getByRole('row')).toHaveCount(4)
  expect(key).toBe('sk-test')
  await expect(page.getByText(/Example report/)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Keyword check' })).toHaveCount(0)
})
