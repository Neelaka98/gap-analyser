import { textDeltas } from '@/lib/anthropic'
import { handleAnalyse } from '@/lib/handler'

export const maxDuration = 60

export function POST(req: Request) {
  return handleAnalyse(req, textDeltas)
}
