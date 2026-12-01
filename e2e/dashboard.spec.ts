import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const firstRow = (page: import('@playwright/test').Page, table: string) =>
  page.getByRole('table', { name: table }).getByRole('row').nth(1)

test('the default view is the designer track, most common ask first', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What 1,500 job postings ask for')
  await expect(page.getByRole('link', { name: 'Designer roles, 851 postings' })).toHaveAttribute('aria-current', 'page')
  await expect(firstRow(page, 'Requirements')).toContainText('Prototyping')
  await expect(firstRow(page, 'Requirements')).toContainText('75%')
  await expect(page.getByRole('table', { name: 'Postings by region' })).toBeVisible()
})

test('switching track shows the front-end requirements', async ({ page }) => {
  await page.goto('/dashboard')
  await page.getByRole('link', { name: 'Front-end roles, 649 postings' }).click()
  await expect(page).toHaveURL(/track=frontend/)
  await expect(firstRow(page, 'Requirements')).toContainText('React')
  await expect(firstRow(page, 'Requirements')).toContainText('80%')
  await expect(page.getByText('This tag also matches nearby phrases')).toBeVisible()
})

test('choosing a region shows its top asks and keeps the track', async ({ page }) => {
  await page.goto('/dashboard?track=frontend')
  await page.getByRole('combobox', { name: 'Region' }).selectOption('United States')
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(page).toHaveURL(/track=frontend/)
  await expect(page.getByText('134 postings for front-end roles in United States.')).toBeVisible()
  await expect(firstRow(page, 'Top asks in United States')).toContainText('React')
  await expect(firstRow(page, 'Top asks in United States')).toContainText('91%')
})

test('a junk query string shows the default view', async ({ page }) => {
  await page.goto('/dashboard?track=%3Cscript%3E&region=Atlantis')
  await expect(firstRow(page, 'Requirements')).toContainText('Prototyping')
  await expect(page.getByRole('table', { name: 'Postings by region' })).toBeVisible()
})

test('the analyser links to the dashboard', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'See what 1,500 postings ask for.' }).click()
  await expect(page).toHaveURL(/\/dashboard/)
})

test('the dashboard has no detectable accessibility violations', async ({ page }) => {
  await page.goto('/dashboard?track=designer&region=Australia')
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})
