import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function refreshSession(request: NextRequest) {
  // Without keys (fork pull requests, a fresh clone) there is no session to refresh; the signed-out app still works.
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return NextResponse.next({ request })
  let response = NextResponse.next({ request })
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value } of list) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of list) response.cookies.set(name, value, options)
        // A cached response carrying auth cookies would hand one visitor's session to the next.
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
      },
    },
  })
  // getClaims verifies the token and refreshes it when expired; getSession would trust the cookie unchecked.
  await supabase.auth.getClaims()
  return response
}
