import { isErrorCode, type AnalyseInput, type ErrorCode, type Row } from './report'
import { readNdjson } from './stream'

export type Failure = ErrorCode | 'interrupted' | 'offline'

export type ReportState = {
  status: 'idle' | 'running' | 'done' | 'failed'
  rows: Row[]
  failure?: Failure
  retryAfterSeconds?: number
  dropped?: { lines: number; citations: number }
  fingerprint?: string
}

export const EMPTY_REPORT: ReportState = { status: 'idle', rows: [] }

export const fingerprint = (input: AnalyseInput) => JSON.stringify([input.posting.trim(), input.bullets])

export async function runReport(
  input: AnalyseInput,
  signal: AbortSignal,
  update: (patch: (state: ReportState) => ReportState) => void,
  { apiKey, fetchImpl = fetch }: { apiKey?: string; fetchImpl?: typeof fetch } = {},
): Promise<void> {
  // A run that was superseded by regenerate must not write into the new run's state.
  const apply = (patch: (state: ReportState) => ReportState) => {
    if (!signal.aborted) update(patch)
  }
  const fail = (failure: Failure, retryAfterSeconds?: number) =>
    apply((state) => ({ ...state, status: 'failed', failure, retryAfterSeconds }))

  let res: Response
  try {
    res = await fetchImpl('/api/analyse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(apiKey ? { 'x-anthropic-key': apiKey } : {}) },
      body: JSON.stringify(input),
      signal,
    })
  } catch {
    return fail('offline')
  }

  if (!res.ok || !res.body) {
    const code: unknown = await res.json().then((json) => json?.code, () => undefined)
    const retryAfter = Number(res.headers.get('retry-after'))
    const failure = isErrorCode(code) ? code : res.status === 429 ? 'rate_limited' : 'upstream_error'
    return fail(failure, retryAfter > 0 ? retryAfter : undefined)
  }

  try {
    for await (const event of readNdjson(res.body)) {
      if (event.type === 'row') {
        apply((state) => ({ ...state, rows: [...state.rows, event.row] }))
      } else if (event.type === 'done') {
        return apply((state) => ({
          ...state,
          status: 'done',
          dropped: { lines: event.droppedLines, citations: event.droppedCitations },
        }))
      } else {
        return fail(event.code)
      }
    }
  } catch {
    // A network drop mid-body and an unparseable line are both a cut stream.
  }
  fail('interrupted')
}
