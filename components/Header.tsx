'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase, useUser } from '@/lib/queries'

export function Header() {
  const { user, loading } = useUser()
  const router = useRouter()

  async function signOut() {
    await supabase().auth.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <header className="site-header">
      <nav aria-label="Site">
        <Link href="/">Gap analyser</Link>
        {/* Nothing until the session is known, so a signed-in visitor never sees "Sign in" flash. */}
        {!loading &&
          (user ? (
            <>
              <Link href="/reports">My reports</Link>
              <Link href="/account">{user.email}</Link>
              <button type="button" onClick={signOut}>
                Sign out
              </button>
            </>
          ) : (
            <Link href="/login">Sign in</Link>
          ))}
      </nav>
    </header>
  )
}
