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
  const { error } =
    tokenHash && TYPES.includes(type as OtpType)
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as OtpType })
      : code
        ? await supabase.auth.exchangeCodeForSession(code)
        : { error: { code: 'no_token', status: 400 } }
  // The code and status only, never the token or the address, so the Vercel logs show why sign-ins fail.
  if (error) console.error(JSON.stringify({ event: 'auth_confirm_failed', code: error.code, status: error.status }))
  return !error
}

export async function GET(request: NextRequest) {
  // Always a fixed path: a redirect target taken from the query string would be an open redirect.
  const target = (await verify(request.nextUrl.searchParams)) ? '/' : '/login?error=link'
  return NextResponse.redirect(new URL(target, request.url))
}
