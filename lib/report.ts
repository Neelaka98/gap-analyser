import { z } from 'zod'
import { LIMITS } from './limits'

export const bulletSchema = z.object({
  id: z.string().regex(/^b\d+$/),
  text: z.string().trim().min(1).max(LIMITS.bulletMax),
})
export type Bullet = z.infer<typeof bulletSchema>

export const requestSchema = z.object({
  posting: z.string().trim().min(LIMITS.postingMin).max(LIMITS.postingMax),
  bullets: z.array(bulletSchema).min(LIMITS.bulletsMin).max(LIMITS.bulletsMax),
})
export type AnalyseInput = z.infer<typeof requestSchema>

const STATUSES = ['covered', 'partial', 'wording_gap', 'missing'] as const
export type Status = (typeof STATUSES)[number]
export type Override = { status: Status; bulletIds: string[] }

// Strict so a model that adds a field (a quoted bullet, say) loses the whole
// line: the page must never show CV text that came from the model.
const modelRowSchema = z.strictObject({
  requirement: z.string().min(1).max(200),
  importance: z.enum(['required', 'preferred', 'mentioned']),
  status: z.enum(STATUSES),
  bulletIds: z.array(z.string()).max(10),
  note: z.string().max(400),
})
export type ModelRow = z.infer<typeof modelRowSchema>
export type Row = ModelRow & { id: string }

const ERROR_CODES = [
  'input_invalid',
  'key_required',
  'key_invalid',
  'rate_limited',
  'refused',
  'upstream_error',
  'timeout',
] as const
export type ErrorCode = (typeof ERROR_CODES)[number]
export const isErrorCode = (x: unknown): x is ErrorCode =>
  typeof x === 'string' && (ERROR_CODES as readonly string[]).includes(x)

export type ReportEvent =
  | { type: 'row'; row: Row }
  | { type: 'done'; rows: number; droppedLines: number; droppedCitations: number }
  | { type: 'error'; code: ErrorCode }

export const STATUS_LABEL: Record<Status, { text: string; icon: string }> = {
  covered: { text: 'Covered', icon: '✓' },
  partial: { text: 'Partly covered', icon: '◐' },
  wording_gap: { text: 'Wording gap', icon: '✎' },
  missing: { text: 'Missing', icon: '✕' },
}

export const NO_EVIDENCE_NOTE = 'No supporting bullet was found in the CV.'

export function parseLine(line: string): ModelRow | null {
  let json: unknown
  try {
    json = JSON.parse(line)
  } catch {
    return null
  }
  const result = modelRowSchema.safeParse(json)
  return result.success ? result.data : null
}

export function validateCitations(
  row: ModelRow,
  knownIds: ReadonlySet<string>,
): { row: ModelRow; dropped: number } {
  if (row.status === 'missing') return { row: { ...row, bulletIds: [] }, dropped: 0 }
  const dropped = row.bulletIds.filter((id) => !knownIds.has(id)).length
  const bulletIds = [...new Set(row.bulletIds)].filter((id) => knownIds.has(id))
  if (bulletIds.length === 0) {
    return { row: { ...row, status: 'missing', bulletIds, note: NO_EVIDENCE_NOTE }, dropped }
  }
  return { row: { ...row, bulletIds }, dropped }
}
