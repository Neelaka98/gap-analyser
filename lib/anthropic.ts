import Anthropic from '@anthropic-ai/sdk'
import { buildUserMessage, SYSTEM } from './prompt'
import type { Bullet, ErrorCode } from './report'

export const MODEL = 'claude-opus-5-5'

export class RefusedError extends Error {}

export async function* textDeltas(
  posting: string,
  bullets: Bullet[],
  signal: AbortSignal,
): AsyncGenerator<string> {
  // Constructed per call: the client throws without ANTHROPIC_API_KEY, and
  // `next build` imports this module where no key is set.
  const client = new Anthropic()
  const stream = client.beta.messages.stream(
    {
      model: MODEL,
      max_tokens: 16_000,
      output_config: { effort: 'medium' },
      // If a safety classifier declines the request, the API reruns it on a
      // fallback model inside the same call.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [{ role: 'user', content: buildUserMessage(posting, bullets) }],
    },
    { signal },
  )
  for await (const event of stream) {
    if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
      yield event.delta.text
    }
  }
  const final = await stream.finalMessage()
  if (final.stop_reason === 'refusal') throw new RefusedError()
  // Token counts per report, read from the Vercel logs to replace the cost estimate in the spec.
  console.log(JSON.stringify({ event: 'analyse_usage', model: final.model, usage: final.usage }))
}

export function toErrorCode(err: unknown, timedOut: boolean): ErrorCode {
  if (timedOut) return 'timeout'
  if (err instanceof RefusedError) return 'refused'
  if (err instanceof Anthropic.RateLimitError) return 'rate_limited'
  return 'upstream_error'
}
