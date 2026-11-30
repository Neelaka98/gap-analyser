import { toEvents } from './analyse'
import { toErrorCode } from './anthropic'
import { requestSchema, type Bullet, type ErrorCode, type ReportEvent } from './report'

export type Deltas = (posting: string, bullets: Bullet[], signal: AbortSignal) => AsyncIterable<string>

const STATUS: Record<ErrorCode, number> = {
  input_invalid: 400,
  key_required: 401,
  key_invalid: 401,
  rate_limited: 429,
  refused: 422,
  upstream_error: 502,
  timeout: 504,
}

export async function handleAnalyse(req: Request, deltas: Deltas, timeoutMs = 55_000): Promise<Response> {
  const parsed = requestSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return Response.json({ code: 'input_invalid' }, { status: 400 })
  const { posting, bullets } = parsed.data

  const abort = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    abort.abort()
  }, timeoutMs)
  req.signal.addEventListener('abort', () => abort.abort())

  const events = toEvents(deltas(posting, bullets, abort.signal), new Set(bullets.map((b) => b.id)))

  // The first event is read before responding, so a failure with nothing
  // sent yet can still use a real HTTP status.
  let first: IteratorResult<ReportEvent>
  try {
    first = await events.next()
  } catch (err) {
    clearTimeout(timer)
    const code = toErrorCode(err, timedOut)
    return Response.json({ code }, { status: STATUS[code] })
  }

  const encoder = new TextEncoder()
  const encode = (event: ReportEvent) => encoder.encode(JSON.stringify(event) + '\n')
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (let next = first; !next.done; next = await events.next()) {
          controller.enqueue(encode(next.value))
        }
      } catch (err) {
        if (!req.signal.aborted) controller.enqueue(encode({ type: 'error', code: toErrorCode(err, timedOut) }))
      } finally {
        clearTimeout(timer)
        controller.close()
      }
    },
    cancel() {
      abort.abort()
    },
  })
  return new Response(stream, {
    headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}
