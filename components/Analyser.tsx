'use client'

import { useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import postings from '@/data/sample-postings.json'
import { checkKeywords, detectTrack } from '@/lib/keywords'
import { inputProblems } from '@/lib/limits'
import { reportTitle, savedReportQuery, useSaveReport, useSetOverrides, useUser, type SavedCv } from '@/lib/queries'
import type { AnalyseInput, Bullet, Override } from '@/lib/report'
import { fingerprint } from '@/lib/runReport'
import { sampleFor } from '@/lib/samples'
import { useReport } from '@/lib/useReport'
import { CvInput } from './CvInput'
import { FailureNotice } from './FailureNotice'
import { KeywordTable, TRACK_NAME, type TrackChoice } from './KeywordTable'
import { ReportTable } from './ReportTable'
import { SavedCvs } from './SavedCvs'

export function Analyser() {
  const [posting, setPosting] = useState('')
  const [bullets, setBullets] = useState<Bullet[]>([])
  const [overrides, setOverrides] = useState<Record<string, Override>>({})
  const [showProblems, setShowProblems] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [ranWithKey, setRanWithKey] = useState(false)
  // Set while the free keyword check is showing; the full report is hidden until the next run with a key.
  const [checked, setChecked] = useState<{ input: AnalyseInput; track: TrackChoice | null } | null>(null)
  const { report, run } = useReport()
  const { user } = useUser()
  const queryClient = useQueryClient()
  const [loadedCv, setLoadedCv] = useState<SavedCv | null>(null)
  const [cvTitle, setCvTitle] = useState('')
  // The input as sent, so the saved report matches the run even if the fields were edited while it streamed.
  const [runInput, setRunInput] = useState<AnalyseInput | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)
  const savedFor = useRef<string | null>(null)
  const overridesRef = useRef(overrides)
  const saveReport = useSaveReport()
  const saveOverrides = useSetOverrides()
  // "Run again" on a saved report links here with ?from=<id>. Read once on the client; the server render has no window.
  const [fromId] = useState(() =>
    typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('from'),
  )

  useEffect(() => {
    if (!user || !fromId) return
    queryClient.fetchQuery(savedReportQuery(fromId)).then(
      (saved) => {
        setPosting(saved.posting)
        setBullets(saved.bullets)
      },
      () => {},
    )
  }, [user, fromId, queryClient])

  useEffect(() => {
    if (!user || report.status !== 'done' || !runInput || !report.fingerprint) return
    if (report.fingerprint !== fingerprint(runInput) || savedFor.current === report.fingerprint) return
    savedFor.current = report.fingerprint
    saveReport.mutate(
      {
        title: reportTitle(runInput.posting),
        cv_id: loadedCv?.id ?? null,
        posting: runInput.posting,
        bullets: runInput.bullets,
        rows: report.rows,
        dropped: report.dropped ?? null,
      },
      {
        onSuccess: ({ id }) => {
          setSavedId(id)
          // Edits made while the save was in flight would otherwise be lost.
          if (Object.keys(overridesRef.current).length > 0) saveOverrides.mutate({ id, overrides: overridesRef.current })
        },
      },
    )
  }, [user, report, runInput, loadedCv, saveReport, saveOverrides])

  function loadCv(cv: SavedCv | null) {
    setLoadedCv(cv)
    if (!cv) return
    setCvTitle(cv.title)
    setBullets(cv.bullets)
  }

  function changeOverride(rowId: string, override: Override | null) {
    const next = { ...overrides }
    if (override) next[rowId] = override
    else delete next[rowId]
    overridesRef.current = next
    setOverrides(next)
    if (savedId) saveOverrides.mutate({ id: savedId, overrides: next })
  }

  const problems = inputProblems(posting, bullets)
  const hasProblems = Boolean(problems.posting || problems.bullets)
  const input = { posting, bullets }
  const hasReport = report.status !== 'idle'
  const stale = checked
    ? fingerprint(checked.input) !== fingerprint(input)
    : hasReport && report.status !== 'running' && report.fingerprint !== fingerprint(input)

  function start() {
    setShowProblems(true)
    if (hasProblems) return
    if (!apiKey.trim()) {
      if (!confirmDiscardEdits()) return
      setOverrides({})
      overridesRef.current = {}
      setChecked({ input, track: detectTrack(posting) })
      return
    }
    runReport(apiKey.trim())
  }

  // The keyword check hides the full report, so it discards edits to it just as a new run does.
  function confirmDiscardEdits() {
    return Object.keys(overrides).length === 0 || window.confirm('Regenerating discards your edits to the report. Continue?')
  }

  // Without a key the route only answers the sample CV with a sample posting, with its prewritten report.
  function runReport(key: string | undefined) {
    if (!confirmDiscardEdits()) return
    setChecked(null)
    setOverrides({})
    overridesRef.current = {}
    setSavedId(null)
    setRunInput(input)
    setRanWithKey(Boolean(key))
    run({ input, apiKey: key })
  }

  // Names the role and row count so a rerun or role switch is announced again.
  const checkedTrack = checked?.track && checked.track !== 'other' ? checked.track : null
  const announcement = checked
    ? checkedTrack
      ? `Keyword check finished as a ${TRACK_NAME[checkedTrack]} role, ${checkKeywords(checked.input.posting, checked.input.bullets, checkedTrack).rows.length} skills`
      : 'Keyword check finished'
    : report.status === 'running' && report.rows.length > 0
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

      {user && (
        <SavedCvs bullets={bullets} title={cvTitle} onTitleChange={setCvTitle} loaded={loadedCv} onLoad={loadCv} />
      )}

      <CvInput bullets={bullets} onChange={setBullets} error={showProblems ? problems.bullets : undefined} />

      <section aria-labelledby="key-heading">
        <h2 id="key-heading">Your API key</h2>
        <p>
          Without a key you get a free keyword check, which runs in this page. With your own Anthropic API key you get a
          full report that judges each requirement against your CV. Your key pays for the report.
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
          {hasReport && !checked ? 'Regenerate' : 'Analyse'}
        </button>
      </p>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {stale && <p className="notice">The inputs changed since this report was made.</p>}

      {checked && (
        <KeywordTable
          posting={checked.input.posting}
          bullets={checked.input.bullets}
          track={checked.track}
          onTrackChange={(track) => setChecked({ ...checked, track })}
          onExample={!stale && sampleFor(checked.input.posting, checked.input.bullets) ? () => runReport(undefined) : undefined}
        />
      )}

      {!checked && report.rows.length > 0 && !ranWithKey && (
        <p className="notice">
          Example report, written in advance by Claude following this app&apos;s prompt. It is not a live run.
        </p>
      )}

      {!checked && report.status === 'failed' && report.failure && (
        <FailureNotice
          failure={report.failure}
          rows={report.rows.length}
          retryAfterSeconds={report.retryAfterSeconds}
          // Only the untouched sample may go to the route without a key; anything else gets the local check.
          onRetry={() => (apiKey.trim() || sampleFor(posting, bullets) ? runReport(apiKey.trim() || undefined) : start())}
        />
      )}

      {!checked && report.rows.length > 0 && (
        <ReportTable
          rows={report.rows}
          bullets={bullets}
          overrides={overrides}
          onOverride={changeOverride}
        />
      )}

      {!checked && savedId && (
        <p className="notice">
          <Link href={`/reports/${savedId}`}>Saved to My reports</Link>
        </p>
      )}
      {!checked && saveReport.isError && (
        <p className="notice" role="alert">
          {saveReport.error.message.includes('row cap')
            ? 'This report was not saved: you have 200 saved reports. Delete some in My reports to save more.'
            : 'This report could not be saved to My reports.'}
        </p>
      )}

      {!checked && report.status === 'running' && <p>Analysing...</p>}

      {!checked && report.status === 'done' && report.dropped && report.dropped.lines + report.dropped.citations > 0 && (
        <p>
          Removed from this report because they could not be checked: {report.dropped.lines} rows and{' '}
          {report.dropped.citations} citations.
        </p>
      )}
    </>
  )
}
