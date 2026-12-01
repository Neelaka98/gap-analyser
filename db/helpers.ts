import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const service = process.env.SUPABASE_SERVICE_ROLE_KEY

// Fork pull requests have no secrets; the suite skips itself there.
export const hasDb = Boolean(url && anon && service)

const options = { auth: { persistSession: false, autoRefreshToken: false } }
export const admin = () => createClient(url!, service!, options)
export const anonymous = () => createClient(url!, anon!, options)

export async function makeUser() {
  const email = `test-${randomUUID()}@example.com`
  const password = randomUUID()
  const created = await admin().auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw created.error
  const client: SupabaseClient = anonymous()
  const signedIn = await client.auth.signInWithPassword({ email, password })
  if (signedIn.error) throw signedIn.error
  const id = created.data.user.id
  return { client, id, email, remove: async () => void (await admin().auth.admin.deleteUser(id)) }
}

export const bullets = [
  { id: 'b1', text: 'Designed the checkout flow in Figma' },
  { id: 'b2', text: 'Built the component library in React' },
  { id: 'b3', text: 'Ran usability tests with customers' },
]
