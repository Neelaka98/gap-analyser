'use client'

import { useEffect, useRef } from 'react'
import type { Failure } from '@/lib/runReport'

const MESSAGE: Record<Failure, (rows: number) => string> = {
  input_invalid: () => 'The posting or CV is outside the limits. Check the fields above.',
  key_required: () =>
    'Add your Anthropic API key to analyse your own posting or an edited CV. The sample CV with a sample posting works without one.',
  key_invalid: () => 'Anthropic rejected that API key. Check it and try again.',
  rate_limited: () => 'You have reached the limit for now.',
  refused: () => 'The model declined to analyse this posting. Edit the posting and try again.',
  upstream_error: () => 'The analysis service failed.',
  timeout: (rows) => `This took too long. ${rows} ${rows === 1 ? 'row was' : 'rows were'} kept.`,
  interrupted: (rows) => `The connection dropped after ${rows} ${rows === 1 ? 'row' : 'rows'}.`,
  offline: () => 'You appear to be offline.',
}
const CAN_RETRY: Failure[] = ['upstream_error', 'timeout', 'interrupted', 'offline']

type Props = { failure: Failure; rows: number; retryAfterSeconds?: number; onRetry: () => void }

export function FailureNotice({ failure, rows, retryAfterSeconds, onRetry }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => ref.current?.focus(), [failure])
  const minutes = retryAfterSeconds ? Math.ceil(retryAfterSeconds / 60) : null
  return (
    <div ref={ref} role="alert" tabIndex={-1} className="notice">
      <p>
        {MESSAGE[failure](rows)}
        {failure === 'rate_limited' && minutes
          ? ` Try again in about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`
          : ''}
      </p>
      {CAN_RETRY.includes(failure) && (
        <button type="button" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  )
}
