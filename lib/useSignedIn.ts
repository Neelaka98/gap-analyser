'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useUser } from './queries'

// Pages that only make sense with an account send signed-out visitors to the sign-in page.
export function useSignedIn() {
  const state = useUser()
  const router = useRouter()
  useEffect(() => {
    if (!state.loading && !state.user) router.replace('/login')
  }, [state, router])
  return state
}
