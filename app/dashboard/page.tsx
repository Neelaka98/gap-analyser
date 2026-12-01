import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { BarTable } from '@/components/BarTable'
import { pickRegion, pickTrack, postings } from '@/lib/postings'

export const metadata: Metadata = {
  title: 'What 1,500 job postings ask for',
  description: 'Requirements named in 1,500 design and front-end job postings, by track and region.',
}

const n = (value: number) => value.toLocaleString('en-US')
const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

const europe = postings.regions.find((r) => r.region === 'Europe and UK')
const europeShare = Math.round(((europe?.total ?? 0) / postings.total) * 100)

type Props = { searchParams: Promise<{ track?: string; region?: string }> }

export default function Dashboard({ searchParams }: Props) {
  return (
    <main>
      <h1>What {n(postings.total)} job postings ask for</h1>
      <p>
        Design and front-end postings published between {day(postings.postedSince)} and {day(postings.reviewDate)}.{' '}
        <Link href="/">Check your own CV against a posting.</Link>
      </p>

      {/* The track and region come from the URL, which is only known per request. */}
      <Suspense>
        <Views searchParams={searchParams} />
      </Suspense>

      <section aria-labelledby="about">
        <h2 id="about">About the data</h2>
        <p>
          Each posting was read in full and tagged by keyword. Mid, senior and lead roles only: intern, junior,
          graduate, staff, principal, director, manager and teaching titles were removed, as were UX writer and
          researcher roles and design engineer roles with no software content.
        </p>
        <ul>
          <li>The shares are a ranking from keyword matching. They are not a census.</li>
          <li>A few tags match nearby phrases and over-count. Those rows say so.</li>
          <li>
            Europe and the UK make up {europeShare}% of the sample,
            so the overall shares lean towards what employers there ask for.
          </li>
          <li>
            &quot;Required&quot; and &quot;preferred&quot; are the share of mentions that sit under a requirements heading or a
            nice-to-have heading. The rest sit in the role description.
          </li>
        </ul>
        <table aria-label="Postings by source">
          <thead>
            <tr>
              <th scope="col">Source</th>
              <th scope="col">Postings kept</th>
            </tr>
          </thead>
          <tbody>
            {postings.sources.map((s) => (
              <tr key={s.label}>
                <th scope="row">{s.label}</th>
                <td>{n(s.kept)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table aria-label="Postings by title group">
          <thead>
            <tr>
              <th scope="col">Title group</th>
              <th scope="col">Postings</th>
            </tr>
          </thead>
          <tbody>
            {postings.titleGroups.map((g) => (
              <tr key={g.label}>
                <th scope="row">{g.label}</th>
                <td>{n(g.postings)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  )
}

async function Views({ searchParams }: Props) {
  const params = await searchParams
  const track = pickTrack(params.track)
  const region = pickRegion(track, params.region)

  return (
    <>
      <section aria-labelledby="asks">
        <h2 id="asks">What postings ask for</h2>
        <nav className="tabs" aria-label="Track">
          {postings.tracks.map((t) => (
            <Link key={t.id} href={`/dashboard?track=${t.id}`} aria-current={t.id === track.id ? 'page' : undefined}>
              {t.label}, {n(t.postings)} postings
            </Link>
          ))}
        </nav>
        <BarTable
          caption="Requirements"
          detailHeader="Where the mention sits"
          rows={track.requirements.map((r) => ({
            label: r.label,
            share: r.share,
            detail: `${r.required}% required, ${r.preferred}% preferred`,
            note: r.overCounts ? 'This tag also matches nearby phrases, so the share is too high.' : undefined,
          }))}
        />
      </section>

      <section aria-labelledby="regions">
        <h2 id="regions">By region</h2>
        <form method="get" action="/dashboard">
          <input type="hidden" name="track" value={track.id} />
          <label htmlFor="region">Region</label>{' '}
          <select id="region" name="region" defaultValue={region?.region ?? ''}>
            <option value="">All regions</option>
            {track.regions.map((r) => (
              <option key={r.region} value={r.region}>
                {r.region}
              </option>
            ))}
          </select>{' '}
          <button type="submit">Show</button>
        </form>
        {region ? (
          <>
            <p>
              {n(region.postings)} postings for {track.label.toLowerCase()} in {region.region}.
            </p>
            <BarTable caption={`Top asks in ${region.region}`} rows={region.asks} />
          </>
        ) : (
          <table aria-label="Postings by region">
            <thead>
              <tr>
                <th scope="col">Region</th>
                <th scope="col">Designer</th>
                <th scope="col">Front-end</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {postings.regions.map((r) => (
                <tr key={r.region}>
                  <th scope="row">{r.region}</th>
                  <td>{n(r.designer)}</td>
                  <td>{n(r.frontend)}</td>
                  <td>{n(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  )
}
