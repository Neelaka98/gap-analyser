import { chooseDeltas } from '@/lib/demo'
import { handleAnalyse } from '@/lib/handler'

export const maxDuration = 60

export function POST(req: Request) {
  const apiKey = req.headers.get('x-anthropic-key')?.trim() || undefined
  return handleAnalyse(req, chooseDeltas(apiKey))
}
