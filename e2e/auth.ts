import { createClient } from '@supabase/supabase-js'
import { test as base, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'

// Playwright does not read .env.local; locally the dev project's keys live there, in CI they come from secrets.
if (existsSync('.env.local')) process.loadEnvFile('.env.local')

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const service = process.env.SUPABASE_SERVICE_ROLE_KEY
export const hasDb = Boolean(url && service)

const admin = () => createClient(url!, service!, { auth: { persistSession: false, autoRefreshToken: false } })

export const deleteUser = async (id: string) => void (await admin().auth.admin.deleteUser(id))

// Signs in through the app's own confirm route, so the test covers the real link handling.
export async function signIn(page: Page) {
  const email = `e2e-${randomUUID()}@example.com`
  const created = await admin().auth.admin.createUser({ email, email_confirm: true })
  if (created.error) throw created.error
  const link = await admin().auth.admin.generateLink({ type: 'magiclink', email })
  if (link.error) throw link.error
  await page.goto(`/auth/confirm?token_hash=${link.data.properties.hashed_token}&type=magiclink`)
  return { email, id: created.data.user.id }
}

export const test = base.extend<{ account: { email: string; id: string } }>({
  account: async ({ page }, provide) => {
    const account = await signIn(page)
    await provide(account)
    await deleteUser(account.id)
  },
})
