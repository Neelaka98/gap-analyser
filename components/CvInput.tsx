'use client'

import { useState } from 'react'
import sample from '@/data/sample-cv.json'
import { nextBulletId, splitBullets } from '@/lib/cv'
import type { Bullet } from '@/lib/report'

type Props = { bullets: Bullet[]; onChange: (bullets: Bullet[]) => void; error?: string }

export function CvInput({ bullets, onChange, error }: Props) {
  const [pasted, setPasted] = useState('')
  return (
    <section aria-labelledby="cv-heading">
      <h2 id="cv-heading">CV</h2>
      <label htmlFor="cv-paste">Paste your CV</label>
      <textarea id="cv-paste" rows={6} value={pasted} onChange={(e) => setPasted(e.target.value)} />
      <p>
        <button type="button" onClick={() => onChange(splitBullets(pasted))}>
          Split into bullets
        </button>{' '}
        <button type="button" onClick={() => onChange(splitBullets(sample.join('\n')))}>
          Use the sample CV
        </button>
      </p>
      {error && (
        <p className="field-error" id="cv-error">
          {error}
        </p>
      )}
      <ol className="bullets" aria-describedby={error ? 'cv-error' : undefined}>
        {bullets.map((bullet) => (
          <li key={bullet.id}>
            <span>{bullet.id}</span>
            <textarea
              aria-label={`Bullet ${bullet.id}`}
              rows={2}
              value={bullet.text}
              onChange={(e) =>
                onChange(bullets.map((b) => (b.id === bullet.id ? { ...b, text: e.target.value } : b)))
              }
            />
            <button
              type="button"
              aria-label={`Delete ${bullet.id}`}
              onClick={() => onChange(bullets.filter((b) => b.id !== bullet.id))}
            >
              Delete
            </button>
          </li>
        ))}
      </ol>
      <button type="button" onClick={() => onChange([...bullets, { id: nextBulletId(bullets), text: '' }])}>
        Add a bullet
      </button>
    </section>
  )
}
