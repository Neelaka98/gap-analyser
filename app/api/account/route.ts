import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export async function DELETE() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return new Response(null, { status: 401 })
  // The id comes from the verified session, never from the request, so a caller can only delete themself.
  const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await admin.auth.admin.deleteUser(data.user.id)
  if (error) return Response.json({ code: 'upstream_error' }, { status: 502 })
  // The user no longer exists, so only the local cookies need clearing.
  await supabase.auth.signOut({ scope: 'local' })
  return new Response(null, { status: 204 })
}
