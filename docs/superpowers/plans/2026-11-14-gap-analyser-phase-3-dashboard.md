# Gap analyser phase 3 (dashboard) implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A public `/dashboard` page showing what 1,500 postings asked for, by track and by region, from an aggregated JSON file exported out of the private review.

**Architecture:** A Python exporter in CV-builder turns the review's markdown tables into one checked JSON file. The Next.js app validates that file with zod at build time and renders it in a server component with CSS bars inside tables. Track and region are URL query parameters; the page ships no client JavaScript.

**Tech stack:** Python 3 standard library and pytest (CV-builder); Next.js server components, zod, Vitest, Playwright (gap-analyser).

**Spec:** `docs/superpowers/specs/2026-11-14-gap-analyser-phase-3-dashboard-design.md`

## Global constraints

- Task 1 runs in `/Users/neelakaganegoda/Development/CV-builder`. Tasks 2 to 4 run in `/Users/neelakaganegoda/Development/gap-analyser`.
- Nothing about Neelaka's CV leaves CV-builder: no "In cv.yaml" column, no prose from the review.
- The exported JSON is committed to the public repo only after Neelaka has read it and said yes.
- No chart library, no client components on the dashboard, no new dependencies in either repo.
- Phase 1 copy rules apply: no em dash, sentence case headings, straight quotes.
- CV-builder conventions: module docstring with Run and Exit lines, `python -m scripts.<name>`, tests in `tests/test_<name>.py`, exit code 2 for bad input.

## File map

| Repo | File | Responsibility |
| --- | --- | --- |
| CV-builder | `scripts/review_export.py` | Parse the review's tables, check totals, write JSON |
| CV-builder | `tests/test_review_export.py` | Exporter tests |
| gap-analyser | `data/postings-2026-11-06.json` | The exported data |
| gap-analyser | `lib/postings.ts` | zod schema, typed data, `pickTrack`, `pickRegion` |
| gap-analyser | `components/BarTable.tsx` | One table with a bar column |
| gap-analyser | `app/dashboard/page.tsx` | The page |
| gap-analyser | `e2e/dashboard.spec.ts` | Playwright tests |

---

### Task 1: The exporter (CV-builder)

**Files:**
- Create: `scripts/review_export.py`, `tests/test_review_export.py`

**Interfaces:**
- Produces: `build(text: str) -> dict` (raises `ValueError` when a check fails), `main(argv) -> int`, and the JSON shape in the spec.

The exporter code below was dry-run against the real review on 14 November 2026: it exits 0 and yields 1,500 postings, 31 designer and 29 front-end requirements, six regions per track, and no personal column.

- [ ] **Step 1: Write the failing tests**

`tests/test_review_export.py`:

```python
import json

import pytest

from scripts import review_export

FIXTURE = """# Career gap review

Last updated: 6 November 2026

40 unique postings published since 22 September 2026, mid level only.

| Title group | Postings |
| --- | --- |
| UI/UX Designer | 25 |
| Front-end Developer | 15 |

| Region | Designer | Front-end | Total |
| --- | --- | --- | --- |
| Europe and UK (UK, Netherlands, Germany) | 25 | 15 | 40 |

| Source | Search results scanned | Full postings read | Kept after filters and de-duplication | Notes |
| --- | --- | --- | --- | --- |
| LinkedIn | about 7,500 cards across 110 searches | 50 | 40 | Guest endpoints. |
| Indeed (au and ae) | 0 | 0 | 0 | Blocked. |

Designer roles (25 postings: UI/UX, Product)

| Requirement | Share of postings | Required / preferred | In cv.yaml |
| --- | --- | --- | --- |
| Prototyping | 75% | 60% / 3% | Covered |
| Stakeholder work (new) | 50% | 56% / 2% | Wording gap: never named |

Front-end roles (15 postings)

| Requirement | Share of postings | Required / preferred | In cv.yaml |
| --- | --- | --- | --- |
| Node.js or backend work | 67% (over-counts) | 45% / 9% | Missing: PHP only |
| Native mobile, React Native (new for this track) | 19% | 58% / 12% | Missing |

## By region

Designer roles

| Region | Postings | Top asks |
| --- | --- | --- |
| Europe and UK | 25 | Prototyping 73%, design systems 64% |

Front-end roles

| Region | Postings | Top asks |
| --- | --- | --- |
| Europe and UK | 15 | TypeScript 80%, CI/CD 60% |
"""


@pytest.fixture
def small(monkeypatch):
    monkeypatch.setattr(review_export, "MIN_REQUIREMENTS", 2)
    monkeypatch.setattr(review_export, "REGION_COUNT", 1)


def test_build_reads_dates_totals_and_tracks(small):
    data = review_export.build(FIXTURE)
    assert data["reviewDate"] == "2026-11-06"
    assert data["postedSince"] == "2026-09-22"
    assert data["total"] == 40
    assert [t["postings"] for t in data["tracks"]] == [25, 15]


def test_requirement_rows_are_cleaned(small):
    designer, frontend = review_export.build(FIXTURE)["tracks"]
    assert designer["requirements"][1] == {
        "label": "Stakeholder work", "share": 50, "required": 56, "preferred": 2, "overCounts": False,
    }
    assert frontend["requirements"][0]["overCounts"] is True
    assert frontend["requirements"][1]["label"] == "Native mobile, React Native"


def test_region_names_and_asks(small):
    data = review_export.build(FIXTURE)
    assert data["regions"] == [{"region": "Europe and UK", "designer": 25, "frontend": 15, "total": 40}]
    assert data["tracks"][0]["regions"][0]["asks"] == [
        {"label": "Prototyping", "share": 73}, {"label": "Design systems", "share": 64},
    ]


def test_sources_keep_only_the_label_and_count_and_drop_empty_ones(small):
    assert review_export.build(FIXTURE)["sources"] == [{"label": "LinkedIn", "kept": 40}]


def test_nothing_about_the_cv_is_exported(small):
    text = json.dumps(review_export.build(FIXTURE))
    for personal in ("cv.yaml", "Covered", "Wording gap", "Missing", "PHP"):
        assert personal not in text


def test_totals_that_do_not_add_up_are_refused(small):
    with pytest.raises(ValueError, match="regions add up to 41"):
        review_export.build(FIXTURE.replace("| 25 | 15 | 40 |", "| 25 | 15 | 41 |"))


def test_main_returns_2_and_writes_nothing_on_a_bad_review(tmp_path, small, capsys):
    review = tmp_path / "review.md"
    review.write_text(FIXTURE.replace("75%", "lots"))
    out = tmp_path / "out.json"
    assert review_export.main(["--review", str(review), "--out", str(out)]) == 2
    assert not out.exists()
    assert "review_export:" in capsys.readouterr().err


def test_the_real_review_exports():
    data = review_export.build(review_export.REVIEW.read_text())
    assert data["total"] == 1500
    assert {t["id"]: t["postings"] for t in data["tracks"]} == {"designer": 851, "frontend": 649}
```

- [ ] **Step 2: Run to verify failure**

Run: `.venv/bin/python -m pytest tests/test_review_export.py -q`
Expected: FAIL, `cannot import name 'review_export'`.

- [ ] **Step 3: Implement `scripts/review_export.py`**

```python
"""Export the public part of the career gap review as JSON for the
gap-analyser dashboard.

The review ("Claude outputs/career-gap-review/career-gap-review.md") mixes two
things: what 1,500 postings asked for, and how Neelaka's CV compares. Only the
first is public. This script reads the review's tables, leaves out the
"In cv.yaml" column and all prose, and refuses to write anything unless the
totals add up, so a half-edited review cannot ship a wrong dashboard.

Run:  python -m scripts.review_export [--review PATH] [--out PATH]
      (prints to stdout when --out is not given)
Exit: 0 written, 2 the review could not be read or failed a check.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
REVIEW = ROOT / "Claude outputs" / "career-gap-review" / "career-gap-review.md"
TRACKS = {"Designer roles": "designer", "Front-end roles": "frontend"}
REGION_COUNT = 6
MIN_REQUIREMENTS = 20


def _cells(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip("|").split("|")]


def tables(text: str) -> list[tuple[str, list[str], list[list[str]]]]:
    """Every markdown table as (last non-empty line before it, header, rows)."""
    out, before, lines, i = [], "", text.splitlines(), 0
    while i < len(lines):
        line = lines[i]
        if line.startswith("|") and i + 1 < len(lines) and re.fullmatch(r"\|[\s:|-]+\|", lines[i + 1].strip()):
            header, rows, i = _cells(line), [], i + 2
            while i < len(lines) and lines[i].startswith("|"):
                rows.append(_cells(lines[i]))
                i += 1
            out.append((before, header, rows))
        else:
            if line.strip():
                before = line.strip()
            i += 1
    return out


def _pct(cell: str) -> int:
    found = re.search(r"(\d+)%", cell)
    if not found:
        raise ValueError(f"no percentage in {cell!r}")
    return int(found.group(1))


def _count(cell: str) -> int:
    if not re.fullmatch(r"[\d,]+", cell):
        raise ValueError(f"not a count: {cell!r}")
    return int(cell.replace(",", ""))


def _date(text: str, pattern: str) -> str:
    found = re.search(pattern, text)
    if not found:
        raise ValueError(f"date not found for /{pattern}/")
    return datetime.strptime(found.group(1), "%d %B %Y").date().isoformat()


def _track(before: str) -> str:
    for label, track in TRACKS.items():
        if before.startswith(label):
            return track
    raise ValueError(f"table is not under a track heading: {before!r}")


def _label(cell: str) -> str:
    return re.sub(r"\s*\(new[^)]*\)", "", cell).strip()


def build(text: str) -> dict:
    tracks = {t: {"id": t, "label": label, "postings": 0, "requirements": [], "regions": []}
              for label, t in TRACKS.items()}
    regions, title_groups, sources = [], [], []
    for before, header, rows in tables(text):
        if header[0] == "Requirement":
            track = tracks[_track(before)]
            track["postings"] = _count(re.search(r"\(([\d,]+) postings", before).group(1))
            for label, share, split, *_personal in rows:
                required, preferred = (_pct(part) for part in split.split("/"))
                track["requirements"].append({
                    "label": _label(label), "share": _pct(share), "required": required,
                    "preferred": preferred, "overCounts": "over-counts" in share,
                })
        elif header == ["Region", "Postings", "Top asks"]:
            for region, postings, asks in rows:
                parsed = [re.fullmatch(r"(.+) (\d+)%", ask.strip()) for ask in asks.split(",")]
                if not all(parsed):
                    raise ValueError(f"cannot read the top asks for {region!r}")
                tracks[_track(before)]["regions"].append({
                    "region": region, "postings": _count(postings),
                    "asks": [{"label": m.group(1)[0].upper() + m.group(1)[1:], "share": int(m.group(2))}
                             for m in parsed],
                })
        elif header[:2] == ["Region", "Designer"]:
            regions = [{"region": re.sub(r"\s*\(.*\)", "", r[0]), "designer": _count(r[1]),
                        "frontend": _count(r[2]), "total": _count(r[3])} for r in rows]
        elif header[0] == "Title group":
            title_groups = [{"label": r[0], "postings": _count(r[1])} for r in rows]
        elif header[0] == "Source":
            kept = header.index("Kept after filters and de-duplication")
            sources = [{"label": r[0], "kept": _count(r[kept])} for r in rows]

    data = {
        "reviewDate": _date(text, r"Last updated: (\d+ \w+ \d{4})"),
        "postedSince": _date(text, r"published since (\d+ \w+ \d{4})"),
        "total": sum(t["postings"] for t in tracks.values()),
        "tracks": list(tracks.values()),
        "regions": regions,
        "titleGroups": title_groups,
        "sources": [s for s in sources if s["kept"]],
    }
    check(data)
    return data


def check(data: dict) -> None:
    total = data["total"]
    sums = {
        "regions": sum(r["total"] for r in data["regions"]),
        "title groups": sum(g["postings"] for g in data["titleGroups"]),
        "sources": sum(s["kept"] for s in data["sources"]),
    }
    for name, value in sums.items():
        if value != total:
            raise ValueError(f"{name} add up to {value}, the tracks to {total}")
    for track in data["tracks"]:
        if len(track["requirements"]) < MIN_REQUIREMENTS:
            raise ValueError(f"{track['id']} has only {len(track['requirements'])} requirements")
        if len(track["regions"]) != REGION_COUNT:
            raise ValueError(f"{track['id']} has {len(track['regions'])} regions, expected {REGION_COUNT}")
        if sum(r["postings"] for r in track["regions"]) != track["postings"]:
            raise ValueError(f"{track['id']} regions do not add up to its postings")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--review", type=Path, default=REVIEW)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args(argv)
    try:
        data = build(args.review.read_text())
    except (OSError, ValueError, AttributeError) as exc:
        print(f"review_export: {exc}", file=sys.stderr)
        return 2
    text = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    if args.out:
        args.out.write_text(text)
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 4: Run to verify pass**

Run: `.venv/bin/python -m pytest tests/test_review_export.py -q && .venv/bin/python -m pytest -q`
Expected: 8 passed for the new file; the whole suite still passes.

- [ ] **Step 5: Commit in CV-builder** (when Neelaka says to commit here)

```bash
git add scripts/review_export.py tests/test_review_export.py
git commit -m "Export the public part of the gap review as JSON"
```

---

### Task 2: Data file, schema and pickers (gap-analyser)

**Files:**
- Create: `data/postings-2026-11-06.json`, `lib/postings.ts`
- Test: `lib/postings.test.ts`

**Interfaces:**
- Produces:
  - `postings: Postings` (parsed at import, so a bad file fails the build)
  - `type TrackId = 'designer' | 'frontend'`
  - `pickTrack(value: string | undefined): Postings['tracks'][number]` (designer when missing or unknown)
  - `pickRegion(track: Postings['tracks'][number], value: string | undefined): Postings['tracks'][number]['regions'][number] | null`

- [ ] **Step 1: Export and get approval**

```bash
cd /Users/neelakaganegoda/Development/CV-builder
.venv/bin/python -m scripts.review_export --out ../gap-analyser/data/postings-2026-11-06.json
```

Show Neelaka the file and ask them to confirm nothing personal is in it and that the source list may be published. Do not commit it before a yes.

- [ ] **Step 2: Write the failing test**

`lib/postings.test.ts`:

```ts
import { expect, test } from 'vitest'
import { pickRegion, pickTrack, postings } from './postings'

test('the committed file parses and its totals add up', () => {
  expect(postings.total).toBe(1500)
  expect(postings.tracks.reduce((sum, t) => sum + t.postings, 0)).toBe(postings.total)
  expect(postings.regions.reduce((sum, r) => sum + r.total, 0)).toBe(postings.total)
  for (const track of postings.tracks) {
    expect(track.regions.reduce((sum, r) => sum + r.postings, 0)).toBe(track.postings)
  }
})

test('requirements are in descending order of share', () => {
  for (const track of postings.tracks) {
    const shares = track.requirements.map((r) => r.share)
    expect(shares).toEqual([...shares].sort((a, b) => b - a))
  }
})

test('pickTrack falls back to designer', () => {
  expect(pickTrack('frontend').id).toBe('frontend')
  expect(pickTrack(undefined).id).toBe('designer')
  expect(pickTrack('<script>').id).toBe('designer')
})

test('pickRegion returns null for a missing or unknown region', () => {
  const designer = pickTrack('designer')
  expect(pickRegion(designer, 'United States')?.postings).toBe(214)
  expect(pickRegion(designer, undefined)).toBeNull()
  expect(pickRegion(designer, 'Atlantis')).toBeNull()
})
```

- [ ] **Step 3: Run to verify failure**

Run: `pnpm test lib/postings.test.ts`
Expected: FAIL, cannot resolve `./postings`.

- [ ] **Step 4: Implement `lib/postings.ts`**

```ts
import { z } from 'zod'
import raw from '@/data/postings-2026-11-06.json'

const pct = z.number().int().min(0).max(100)
const count = z.number().int().min(0)

const trackSchema = z.object({
  id: z.enum(['designer', 'frontend']),
  label: z.string(),
  postings: count,
  requirements: z
    .array(z.object({ label: z.string(), share: pct, required: pct, preferred: pct, overCounts: z.boolean() }))
    .min(20),
  regions: z
    .array(
      z.object({
        region: z.string(),
        postings: count,
        asks: z.array(z.object({ label: z.string(), share: pct })).min(1),
      }),
    )
    .length(6),
})

const schema = z.object({
  reviewDate: z.string().date(),
  postedSince: z.string().date(),
  total: count,
  tracks: z.array(trackSchema).length(2),
  regions: z.array(z.object({ region: z.string(), designer: count, frontend: count, total: count })),
  titleGroups: z.array(z.object({ label: z.string(), postings: count })),
  sources: z.array(z.object({ label: z.string(), kept: count })),
})

export type Postings = z.infer<typeof schema>
export type Track = Postings['tracks'][number]
export type TrackId = Track['id']

// Parsed at import so a malformed data file fails the build, not a visitor's page load.
export const postings: Postings = schema.parse(raw)

export const pickTrack = (value: string | undefined): Track =>
  postings.tracks.find((t) => t.id === value) ?? postings.tracks[0]

export const pickRegion = (track: Track, value: string | undefined) =>
  track.regions.find((r) => r.region === value) ?? null
```

If the review's requirement rows are not already in descending order of share, the second test fails. Sort in the exporter (`track["requirements"].sort(key=lambda r: -r["share"])` before `check`), re-export, and add a matching assertion to `tests/test_review_export.py`; do not sort in the page.

- [ ] **Step 5: Run to verify pass, then commit**

Run: `pnpm test lib/postings.test.ts && pnpm typecheck`
Expected: 4 passed, typecheck exits 0.

```bash
git add -A
git commit -m "Add the exported posting data with schema and pickers"
```

---

### Task 3: The dashboard page

**Files:**
- Create: `components/BarTable.tsx`, `app/dashboard/page.tsx`
- Modify: `app/globals.css`, `app/page.tsx` (add a link to the dashboard under the intro)

**Interfaces:**
- Consumes: `postings`, `pickTrack`, `pickRegion`, `Track`
- Produces (accessible names the tests in task 4 use): heading level 1 "What 1,500 job postings ask for"; links "Designer roles, 851 postings" and "Front-end roles, 649 postings"; table "Requirements"; combobox "Region" with button "Show"; table "Top asks in <region>" or table "Postings by region"; headings level 2 "What postings ask for", "By region", "About the data".

- [ ] **Step 1: Add to `app/globals.css`**

```css
.bar-cell { display: grid; grid-template-columns: 1fr 3.5rem; gap: 0.5rem; align-items: center; min-width: 10rem; }
.bar { display: block; block-size: 0.75rem; background: currentColor; opacity: 0.55; }
.tabs { display: flex; gap: 1rem; flex-wrap: wrap; }
.tabs a[aria-current='page'] { font-weight: 700; text-decoration: none; }
```

- [ ] **Step 2: `components/BarTable.tsx`**

```tsx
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
```

- [ ] **Step 3: `app/dashboard/page.tsx`**

```tsx
import type { Metadata } from 'next'
import Link from 'next/link'
import { BarTable } from '@/components/BarTable'
import { pickRegion, pickTrack, postings } from '@/lib/postings'

export const metadata: Metadata = {
  title: 'What 1,500 job postings ask for',
  description: 'Requirements named in 1,500 design and front-end job postings, by track and region.',
}

const n = (value: number) => value.toLocaleString('en-US')
const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

type Props = { searchParams: Promise<{ track?: string; region?: string }> }

export default async function Dashboard({ searchParams }: Props) {
  const params = await searchParams
  const track = pickTrack(params.track)
  const region = pickRegion(track, params.region)

  return (
    <main>
      <h1>What {n(postings.total)} job postings ask for</h1>
      <p>
        Design and front-end postings published between {day(postings.postedSince)} and {day(postings.reviewDate)}.{' '}
        <Link href="/">Check your own CV against a posting.</Link>
      </p>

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
            Europe and the UK make up {Math.round((postings.regions[0].total / postings.total) * 100)}% of the sample,
            so the overall shares lean towards what employers there ask for.
          </li>
          <li>
            "Required" and "preferred" are the share of mentions that sit under a requirements heading or a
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
```

The Europe sentence reads the first row of `postings.regions`; if the exported order ever changes, find the row by name instead. `BarTable` receives `region.asks` directly because its `Row` type only requires `label` and `share`.

In `app/page.tsx`, add under the intro paragraph:

```tsx
      <p>
        <Link href="/dashboard">See what 1,500 postings ask for.</Link>
      </p>
```

with `import Link from 'next/link'` at the top.

- [ ] **Step 4: Verify**

Run: `pnpm lint && pnpm typecheck && pnpm build`
Expected: all exit 0, and the build output lists `/dashboard`.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add the postings dashboard"
```

---

### Task 4: Dashboard end-to-end tests

**Files:**
- Create: `e2e/dashboard.spec.ts`

- [ ] **Step 1: Write the tests**

```ts
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const firstRow = (page: import('@playwright/test').Page, table: string) =>
  page.getByRole('table', { name: table }).getByRole('row').nth(1)

test('the default view is the designer track, most common ask first', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What 1,500 job postings ask for')
  await expect(page.getByRole('link', { name: 'Designer roles, 851 postings' })).toHaveAttribute('aria-current', 'page')
  await expect(firstRow(page, 'Requirements')).toContainText('Prototyping')
  await expect(firstRow(page, 'Requirements')).toContainText('75%')
  await expect(page.getByRole('table', { name: 'Postings by region' })).toBeVisible()
})

test('switching track shows the front-end requirements', async ({ page }) => {
  await page.goto('/dashboard')
  await page.getByRole('link', { name: 'Front-end roles, 649 postings' }).click()
  await expect(page).toHaveURL(/track=frontend/)
  await expect(firstRow(page, 'Requirements')).toContainText('React')
  await expect(firstRow(page, 'Requirements')).toContainText('80%')
  await expect(page.getByText('This tag also matches nearby phrases')).toBeVisible()
})

test('choosing a region shows its top asks and keeps the track', async ({ page }) => {
  await page.goto('/dashboard?track=frontend')
  await page.getByLabel('Region').selectOption('United States')
  await page.getByRole('button', { name: 'Show' }).click()
  await expect(page).toHaveURL(/track=frontend/)
  await expect(page.getByText('134 postings for front-end roles in United States.')).toBeVisible()
  await expect(firstRow(page, 'Top asks in United States')).toContainText('React')
  await expect(firstRow(page, 'Top asks in United States')).toContainText('91%')
})

test('a junk query string shows the default view', async ({ page }) => {
  await page.goto('/dashboard?track=%3Cscript%3E&region=Atlantis')
  await expect(firstRow(page, 'Requirements')).toContainText('Prototyping')
  await expect(page.getByRole('table', { name: 'Postings by region' })).toBeVisible()
})

test('the analyser links to the dashboard', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'See what 1,500 postings ask for.' }).click()
  await expect(page).toHaveURL(/\/dashboard/)
})

test('the dashboard has no detectable accessibility violations', async ({ page }) => {
  await page.goto('/dashboard?track=designer&region=Australia')
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})
```

- [ ] **Step 2: Run**

Run: `pnpm e2e e2e/dashboard.spec.ts`
Expected: 6 passed. Fix axe violations in `app/globals.css` (bar contrast) or the markup.

- [ ] **Step 3: Run everything, then commit**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e`
Expected: all exit 0.

```bash
git add -A
git commit -m "Add dashboard end-to-end tests"
```

Open the pull request when Neelaka says to. The phase is done when it is merged, `/dashboard` is live on production, and Neelaka has confirmed the published JSON.

## Spec coverage

| Spec section | Task |
| --- | --- |
| What the data is, what is not published | 1 (exporter drops it, test proves it), 2 step 1 (approval) |
| Exporter checks | 1 |
| Data shape | 1, 2 |
| The page, three sections, fallbacks | 3 |
| Accessibility | 3, 4 |
| Testing | 1, 2, 4 |
| Definition of done | 4 |
