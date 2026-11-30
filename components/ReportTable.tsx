'use client'

import { STATUS_LABEL, type Bullet, type Row, type Status } from '@/lib/report'

export type Override = { status: Status; bulletIds: string[] }

type Props = {
  rows: Row[]
  bullets: Bullet[]
  overrides: Record<string, Override>
  onOverride: (rowId: string, override: Override | null) => void
}

const IMPORTANCE = { required: 'Required', preferred: 'Preferred', mentioned: 'Mentioned' } as const

export function ReportTable({ rows, bullets, overrides, onOverride }: Props) {
  const textOf = new Map(bullets.map((b) => [b.id, b.text]))
  return (
    <table aria-label="Gap report">
      <thead>
        <tr>
          <th scope="col">Requirement</th>
          <th scope="col">Importance</th>
          <th scope="col">Status</th>
          <th scope="col">Evidence in the CV</th>
          <th scope="col">Edit</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const override = overrides[row.id]
          const status = override?.status ?? row.status
          const bulletIds = override?.bulletIds ?? row.bulletIds
          const label = STATUS_LABEL[status]
          return (
            <tr key={row.id}>
              <th scope="row">{row.requirement}</th>
              <td>{IMPORTANCE[row.importance]}</td>
              <td>
                <span aria-hidden="true">{label.icon}</span> {label.text}
                {override && <div>Edited by you</div>}
              </td>
              <td>
                {!override && <div>{row.note}</div>}
                {bulletIds.map((id) => (
                  // A bullet deleted after the run has no text left to show.
                  <p key={id} className="cited">
                    {id}: {textOf.get(id) ?? 'This bullet was deleted.'}
                  </p>
                ))}
              </td>
              <td>
                <details>
                  <summary>Edit row</summary>
                  <label>
                    Status
                    <select
                      value={status}
                      onChange={(e) => onOverride(row.id, { status: e.target.value as Status, bulletIds })}
                    >
                      {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s].text}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Cited bullets
                    <select
                      multiple
                      size={Math.min(6, Math.max(2, bullets.length))}
                      value={bulletIds}
                      onChange={(e) =>
                        onOverride(row.id, {
                          status,
                          bulletIds: Array.from(e.target.selectedOptions, (o) => o.value),
                        })
                      }
                    >
                      {bullets.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.id}: {b.text.slice(0, 60)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {override && (
                    <button type="button" onClick={() => onOverride(row.id, null)}>
                      Restore
                    </button>
                  )}
                </details>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
