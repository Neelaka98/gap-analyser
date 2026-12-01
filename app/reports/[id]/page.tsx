import { Suspense } from 'react'
import { SavedReport } from './SavedReport'

export default function SavedReportPage() {
  // The report id is only known per request.
  return (
    <Suspense>
      <SavedReport />
    </Suspense>
  )
}
