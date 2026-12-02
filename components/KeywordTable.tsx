'use client'

import { checkKeywords } from '@/lib/keywords'
import type { TrackId } from '@/lib/postings'
import type { Bullet } from '@/lib/report'
import { IMPORTANCE } from './ReportTable'

export type TrackChoice = TrackId | 'other'

type Props = {
  posting: string
  bullets: Bullet[]
  // null when the posting's first lines name neither track: the visitor chooses.
  track: TrackChoice | null
  onTrackChange: (track: TrackChoice) => void
  // Only passed for the sample CV with a sample posting, which has a prewritten report.
  onExample?: () => void
}

export const TRACK_NAME: Record<TrackId, string> = { designer: 'designer', frontend: 'front-end' }
const CHOICES: { value: TrackChoice; label: string }[] = [
  { value: 'designer', label: 'Designer role' },
  { value: 'frontend', label: 'Front-end role' },
  { value: 'other', label: 'Something else' },
]

export function KeywordTable({ posting, bullets, track, onTrackChange, onExample }: Props) {
  const textOf = new Map(bullets.map((b) => [b.id, b.text]))
  const known = track && track !== 'other' ? track : null
  const result = known ? checkKeywords(posting, bullets, known) : null

  return (
    <section aria-labelledby="keyword-heading">
      <h2 id="keyword-heading">Keyword check</h2>
      <fieldset>
        <legend>{known ? `Checked as a ${TRACK_NAME[known]} role` : 'What kind of role is this?'}</legend>
        {CHOICES.map((choice) => (
          <label key={choice.value}>
            <input
              type="radio"
              name="keyword-track"
              value={choice.value}
              checked={track === choice.value}
              onChange={() => onTrackChange(choice.value)}
            />{' '}
            {choice.label}
          </label>
        ))}
      </fieldset>

      {track === 'other' && (
        <p className="notice">
          The free check covers design and front-end roles for now. Add your Anthropic API key for a full report on any
          job.
        </p>
      )}

      {known && result && (
        <>
          <p className="notice">
            This check looks for keywords. It cannot tell whether a bullet proves a skill, and it misses skills you
            describe in other words. Not found means the word is not in your CV, not that you lack the skill. Add your
            API key for a full report.
          </p>
          {onExample && (
            <p>
              <button type="button" onClick={onExample}>
                See an example full report
              </button>
            </p>
          )}
          {result.rows.length === 0 ? (
            <p>None of the skills this check knows appear in this posting.</p>
          ) : (
            <table aria-label="Keyword check">
              <thead>
                <tr>
                  <th scope="col">Skill</th>
                  <th scope="col">Importance</th>
                  <th scope="col">In your CV</th>
                  <th scope="col">Asked for by</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.label}</th>
                    <td>{IMPORTANCE[row.importance]}</td>
                    <td>
                      {row.bulletIds.length > 0 ? (
                        <>
                          <span aria-hidden="true">✓</span> Found
                          {row.bulletIds.map((id) => (
                            <p key={id} className="cited">
                              {id}: {textOf.get(id)}
                            </p>
                          ))}
                        </>
                      ) : (
                        <>
                          <span aria-hidden="true">✕</span> Not found
                        </>
                      )}
                    </td>
                    <td>
                      {row.share !== null && `${row.share}% of ${TRACK_NAME[known]} postings`}
                      {row.overCounts && <div>This tag also matches nearby phrases, so the share is too high.</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {result.otherTerms.length > 0 && (
            <section aria-labelledby="other-terms-heading">
              <h3 id="other-terms-heading">Other terms in this posting</h3>
              <ul>
                {result.otherTerms.map((t) => (
                  <li key={t.term}>
                    {t.term}: {t.bulletIds.length > 0 ? `found in ${t.bulletIds.join(', ')}` : 'not found'}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  )
}
