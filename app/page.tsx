import { Analyser } from '@/components/Analyser'

export default function Page() {
  return (
    <main>
      <h1>Gap analyser</h1>
      <p>Paste a job posting and a CV to see which requirements the CV covers.</p>
      <Analyser />
    </main>
  )
}
