'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { supabase } from '@/lib/queries'

export function LoginForm() {
  const linkFailed = useSearchParams().get('error') === 'link'
  const [email, setEmail] = useState('')
  const [state, setState] = useState<{ status: 'idle' | 'sending' | 'sent' } | { status: 'error'; message: string }>({
    status: 'idle',
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    setState({ status: 'sending' })
    const { error } = await supabase().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/confirm` },
    })
    setState(error ? { status: 'error', message: error.message } : { status: 'sent' })
  }

  if (state.status === 'sent') return <p role="status">Check your email for a sign-in link.</p>

  return (
    <>
      {linkFailed && <p className="notice">That sign-in link has expired. Ask for a new one.</p>}
      <form onSubmit={submit}>
        <label htmlFor="email">Email</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <p>
          <button type="submit" disabled={state.status === 'sending'}>
            Send sign-in link
          </button>
        </p>
        {state.status === 'error' && (
          <p className="field-error" role="alert">
            {state.message}
          </p>
        )}
      </form>
      <p>
        Signing in saves your CVs and reports. <Link href="/privacy">What is stored and how to delete it</Link>.
      </p>
    </>
  )
}
