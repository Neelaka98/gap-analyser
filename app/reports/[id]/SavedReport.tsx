'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { ReportTable } from '@/components/ReportTable'
import { useSavedReport, useSetOverrides } from '@/lib/queries'
import type { Override } from '@/lib/report'
import { useSignedIn } from '@/lib/useSignedIn'

export function SavedReport() {
  const { id } = useParams<{ id: string }>()
  const { user } = useSignedIn()
  const report = useSavedReport(id, Boolean(user))
  const setOverrides = useSetOverrides()
  // Once edited, this page's copy wins: a background refetch (on window focus, say) can return before a
  // queued write lands, and would otherwise put back an older version and build the next edit on it.
  const [edited, setEdited] = useState<Record<string, Override> | null>(null)
  const overrides = edited ?? report.data?.overrides ?? {}

  function override(rowId: string, value: Override | null) {
    const next = { ...overrides }
    if (value) next[rowId] = value
    else delete next[rowId]
    setEdited(next)
    setOverrides.mutate({ id, overrides: next })
  }

  if (report.isError) {
    return (
      <main>
        <h1>Report not found</h1>
        <p>This report does not exist or is not yours.</p>
        <p>
          <Link href="/reports">Back to My reports</Link>
        </p>
      </main>
    )
  }

  const data = report.data
  return (
    <main>
      <h1>{data?.title ?? 'Report'}</h1>
      {data && (
        <>
          <p>
            <Link href={`/?from=${data.id}`}>Run again</Link>
          </p>
          <details>
            <summary>Posting</summary>
            <p className="posting">{data.posting}</p>
          </details>
          <ReportTable rows={data.rows} bullets={data.bullets} overrides={overrides} onOverride={override} />
          <p role="status">
            {setOverrides.isPending ? 'Saving your edit...' : setOverrides.isSuccess ? 'Edits saved.' : ''}
          </p>
          {setOverrides.isError && (
            <p className="field-error" role="alert">
              Your last edit could not be saved. Reload the page to see the saved report.
            </p>
          )}
        </>
      )}
    </main>
  )
}
