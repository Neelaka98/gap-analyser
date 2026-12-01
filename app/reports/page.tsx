'use client'

import Link from 'next/link'
import { useDeleteReport, useReports } from '@/lib/queries'
import { STATUS_LABEL, type Override, type Row, type Status } from '@/lib/report'
import { useSignedIn } from '@/lib/useSignedIn'

function counts(rows: Row[], overrides: Record<string, Override>) {
  const tally = Object.fromEntries(Object.keys(STATUS_LABEL).map((s) => [s, 0])) as Record<Status, number>
  for (const row of rows) tally[overrides[row.id]?.status ?? row.status]++
  return (Object.keys(tally) as Status[]).map((s) => `${tally[s]} ${STATUS_LABEL[s].text.toLowerCase()}`).join(', ')
}

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

export default function ReportsPage() {
  const { user } = useSignedIn()
  const reports = useReports(Boolean(user))
  const remove = useDeleteReport()

  return (
    <main>
      <h1>My reports</h1>
      {reports.isError && <p role="alert">Your reports could not be loaded. Reload the page to try again.</p>}
      {reports.data?.length === 0 && <p>No reports yet. Run one from the analyser.</p>}
      {reports.data && reports.data.length > 0 && (
        <ul className="report-list">
          {reports.data.map((report) => (
            <li key={report.id}>
              <Link href={`/reports/${report.id}`}>{report.title}</Link>
              <p>
                {DATE.format(new Date(report.created_at))}. {counts(report.rows, report.overrides)}.
              </p>
              <button
                type="button"
                aria-label={`Delete report ${report.title}`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(report.id)}
              >
                Delete report
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
