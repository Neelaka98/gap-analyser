'use client'

import { useState } from 'react'
import postings from '@/data/sample-postings.json'
import { inputProblems } from '@/lib/limits'
import type { Bullet } from '@/lib/report'
import { fingerprint } from '@/lib/runReport'
import { useReport } from '@/lib/useReport'
import { CvInput } from './CvInput'
import { FailureNotice } from './FailureNotice'
import { ReportTable, type Override } from './ReportTable'

export function Analyser() {
  const [posting, setPosting] = useState('')
  const [bullets, setBullets] = useState<Bullet[]>([])
  const [overrides, setOverrides] = useState<Record<string, Override>>({})
  const [showProblems, setShowProblems] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [ranWithKey, setRanWithKey] = useState(false)
  const { report, run } = useReport()

  const problems = inputProblems(posting, bullets)
  const hasProblems = Boolean(problems.posting || problems.bullets)
  const input = { posting, bullets }
  const hasReport = report.status !== 'idle'
  const stale = hasReport && report.status !== 'running' && report.fingerprint !== fingerprint(input)

  function start() {
    setShowProblems(true)
    if (hasProblems) return
    if (Object.keys(overrides).length > 0 && !window.confirm('Regenerating discards your edits to the report. Continue?')) {
      return
    }
    setOverrides({})
    setRanWithKey(Boolean(apiKey.trim()))
    run({ input, apiKey: apiKey.trim() || undefined })
  }

  const announcement =
    report.status === 'running' && report.rows.length > 0
      ? `Row ${report.rows.length} of the report added`
      : report.status === 'done'
        ? `Report finished with ${report.rows.length} rows`
        : ''

  return (
    <>
      <section aria-labelledby="posting-heading">
        <h2 id="posting-heading">Posting</h2>
        <label htmlFor="posting">Job posting</label>
        <textarea
          id="posting"
          rows={10}
          value={posting}
          onChange={(e) => setPosting(e.target.value)}
          aria-describedby={showProblems && problems.posting ? 'posting-error' : undefined}
        />
        {showProblems && problems.posting && (
          <p className="field-error" id="posting-error">
            {problems.posting}
          </p>
        )}
        <p>
          {postings.map((p) => (
            <button key={p.id} type="button" onClick={() => setPosting(p.text)}>
              Use the sample posting: {p.title}
            </button>
          ))}
        </p>
      </section>

      <CvInput bullets={bullets} onChange={setBullets} error={showProblems ? problems.bullets : undefined} />

      <section aria-labelledby="key-heading">
        <h2 id="key-heading">Your API key</h2>
        <p>
          The sample CV with a sample posting shows an example report for free. To analyse your own posting or an
          edited CV, add your own Anthropic API key. Your key pays for the report.
        </p>
        <label htmlFor="api-key">Anthropic API key (optional)</label>
        <input
          id="api-key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
        />
        <p>
          With a key, the key, posting and CV text go to Anthropic to produce the report. Nothing is stored, and the key
          is kept only in this page until you close it.
        </p>
      </section>
      <p>
        <button type="button" onClick={start} disabled={report.status === 'running'}>
          {hasReport ? 'Regenerate' : 'Analyse'}
        </button>
      </p>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {stale && <p className="notice">The inputs changed since this report was made.</p>}

      {report.rows.length > 0 && !ranWithKey && (
        <p className="notice">
          Example report, written in advance by Claude following this app&apos;s prompt. It is not a live run.
        </p>
      )}

      {report.status === 'failed' && report.failure && (
        <FailureNotice
          failure={report.failure}
          rows={report.rows.length}
          retryAfterSeconds={report.retryAfterSeconds}
          onRetry={start}
        />
      )}

      {report.rows.length > 0 && (
        <ReportTable
          rows={report.rows}
          bullets={bullets}
          overrides={overrides}
          onOverride={(rowId, override) =>
            setOverrides((current) => {
              const next = { ...current }
              if (override) next[rowId] = override
              else delete next[rowId]
              return next
            })
          }
        />
      )}

      {report.status === 'running' && <p>Analysing...</p>}

      {report.status === 'done' && report.dropped && report.dropped.lines + report.dropped.citations > 0 && (
        <p>
          Removed from this report because they could not be checked: {report.dropped.lines} rows and{' '}
          {report.dropped.citations} citations.
        </p>
      )}
    </>
  )
}
