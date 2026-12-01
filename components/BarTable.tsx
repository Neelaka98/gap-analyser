type Row = { label: string; share: number; detail?: string; note?: string }

export function BarTable({ caption, rows, detailHeader }: { caption: string; rows: Row[]; detailHeader?: string }) {
  return (
    <table aria-label={caption}>
      <thead>
        <tr>
          <th scope="col">Requirement</th>
          <th scope="col">Share of postings</th>
          {detailHeader && <th scope="col">{detailHeader}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">
              {row.label}
              {row.note && <div>{row.note}</div>}
            </th>
            <td>
              <div className="bar-cell">
                {/* The number beside it carries the value; the bar is decoration. */}
                <span className="bar" aria-hidden="true" style={{ inlineSize: `${row.share}%` }} />
                <span>{row.share}%</span>
              </div>
            </td>
            {detailHeader && <td>{row.detail}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
