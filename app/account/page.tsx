'use client'

import { useState } from 'react'
import { useSignedIn } from '@/lib/useSignedIn'

export default function AccountPage() {
  const { user } = useSignedIn()
  const [confirm, setConfirm] = useState('')
  const [state, setState] = useState<'idle' | 'deleting' | 'failed'>('idle')

  async function remove() {
    setState('deleting')
    const res = await fetch('/api/account', { method: 'DELETE' }).catch(() => null)
    // A full reload, so no cached rows or session from the deleted account survive in this tab.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (res?.ok) location.assign('/')
    else setState('failed')
  }

  return (
    <main>
      <h1>Account</h1>
      {user && (
        <>
          <p>Signed in as {user.email}</p>
          <section aria-labelledby="delete-heading">
            <h2 id="delete-heading">Delete your account</h2>
            <p>This removes your email address, saved CVs and reports at once. It cannot be undone.</p>
            <label htmlFor="confirm-delete">Type DELETE to confirm</label>
            <input id="confirm-delete" type="text" autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <p>
              <button type="button" onClick={remove} disabled={confirm !== 'DELETE' || state === 'deleting'}>
                Delete my account and data
              </button>
            </p>
            {state === 'failed' && (
              <p className="field-error" role="alert">
                The account could not be deleted. Try again.
              </p>
            )}
          </section>
        </>
      )}
    </main>
  )
}
