import { expect, type Page } from '@playwright/test'
import { deleteUser, hasDb, signIn, test } from './auth'
import { DONE, mockStream, POSTING, rowFor, ROWS } from './fixtures'

test.skip(!hasDb, 'needs the dev Supabase project keys')

const CV = ['Designed the checkout flow in Figma', 'Built a token based component library', 'Shipped the booking redesign to production']

async function pasteCv(page: Page) {
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByLabel('Paste your CV').fill(CV.join('\n'))
  await page.getByRole('button', { name: 'Split into bullets' }).click()
}

async function runAndOpenSavedReport(page: Page) {
  await mockStream(page, [...ROWS, DONE])
  await pasteCv(page)
  await page.getByLabel('Anthropic API key (optional)').fill('sk-test')
  await page.getByRole('button', { name: 'Analyse' }).click()
  await page.getByRole('link', { name: 'Saved to My reports' }).click()
  // The link navigates on the client, so the URL changes after click() returns.
  await page.waitForURL(/\/reports\/[0-9a-f-]+$/)
}

test('the header shows the signed-in email', async ({ page, account }) => {
  await expect(page.getByRole('link', { name: account.email })).toBeVisible()
})

test('a saved CV survives a reload and can be loaded again', async ({ page, account }) => {
  void account
  await pasteCv(page)
  await page.getByLabel('CV title').fill('Design CV')
  await page.getByRole('button', { name: 'Save CV' }).click()
  await expect(page.getByText('CV saved.')).toBeVisible()
  await page.reload()
  await page.getByLabel('Saved CVs').selectOption({ label: 'Design CV' })
  await expect(page.getByLabel('Bullet b1', { exact: true })).toHaveValue(CV[0])
})

test('a finished report is saved, keeps its overrides and can be deleted', async ({ page, account }) => {
  void account
  await runAndOpenSavedReport(page)

  await expect(rowFor(page, 'Figma')).toContainText(`b1: ${CV[0]}`)
  const row = rowFor(page, 'Usability testing')
  await row.getByText('Edit row').click()
  await row.getByLabel('Status').selectOption('covered')
  await row.getByLabel('Cited bullets').selectOption(['b3'])
  await expect(row).toContainText('Edited by you')
  await expect(page.getByText('Edits saved.')).toBeVisible()
  await page.reload()
  await expect(rowFor(page, 'Usability testing')).toContainText('Edited by you')

  await page.getByRole('link', { name: 'My reports' }).click()
  await expect(page.getByText('2 covered')).toBeVisible()
  await page.getByRole('button', { name: 'Delete report' }).click()
  await expect(page.getByText('No reports yet. Run one from the analyser.')).toBeVisible()
})

test('another account cannot open the report', async ({ page, account, browser }) => {
  void account
  await runAndOpenSavedReport(page)
  const reportUrl = page.url()

  const other = await browser.newContext()
  const otherPage = await other.newPage()
  const intruder = await signIn(otherPage)
  try {
    await otherPage.goto(reportUrl)
    await expect(otherPage.getByText('This report does not exist or is not yours.')).toBeVisible()
  } finally {
    await other.close()
    await deleteUser(intruder.id)
  }
})

test('deleting the account signs the visitor out', async ({ page, account }) => {
  void account
  await page.goto('/account')
  await page.getByLabel('Type DELETE to confirm').fill('DELETE')
  await page.getByRole('button', { name: 'Delete my account and data' }).click()
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
})
