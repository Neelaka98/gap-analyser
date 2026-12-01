import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const TYPES = ['email', 'magiclink'] as const
type OtpType = (typeof TYPES)[number]

// Two link styles arrive here. A token_hash link works in any browser but needs a custom email template,
// which Supabase only allows with custom SMTP. Until then the default email sends a one-time code, which only
// works in the browser that asked for the link, because that browser holds the code verifier cookie.
async function verify(params: URLSearchParams) {
  const tokenHash = params.get('token_hash')
  const type = params.get('type')
  const code = params.get('code')
  const supabase = await createClient()
  if (tokenHash && TYPES.includes(type as OtpType)) {
    return !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as OtpType })).error
  }
  if (code) return !(await supabase.auth.exchangeCodeForSession(code)).error
  return false
}

export async function GET(request: NextRequest) {
  // Always a fixed path: a redirect target taken from the query string would be an open redirect.
  const target = (await verify(request.nextUrl.searchParams)) ? '/' : '/login?error=link'
  return NextResponse.redirect(new URL(target, request.url))
}
