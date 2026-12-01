import { Suspense } from 'react'
import { LoginForm } from './LoginForm'

export const metadata = { title: 'Sign in - Gap analyser' }

export default function LoginPage() {
  return (
    <main>
      <h1>Sign in</h1>
      <p>We email you a link. There is no password.</p>
      {/* The form reads ?error= from the URL, which is only known per request. */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  )
}
