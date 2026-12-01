# Gap analyser phase 3: dashboard of the 1,500-posting review

Date: 14 November 2026
Status: draft, awaiting review
Depends on: phase 1 merged. Independent of phase 2.

## Goal

A public page that shows what 1,500 design and front-end job postings asked for in autumn 2026: how often each requirement appears, how often it sits under a required or a preferred heading, and how the top asks differ by region.

## What the data is

The only record of the review is the set of tables in `Claude outputs/career-gap-review/career-gap-review.md` in the private CV-builder repo, dated 6 November 2026. The postings themselves were never saved, and the per-source count files that `scripts/gap_shares.py` can write do not exist for that run. So the dashboard shows aggregated shares and cannot filter or list individual postings.

Published: requirement labels and shares per track, the required and preferred split, posting counts by region, title group and source, and the top asks per region.

Not published: the "In cv.yaml" column, the ranked gaps, the suggested order and every other sentence about Neelaka's own CV; any posting text, company name or URL.

## Decisions

- A script in CV-builder, `scripts/review_export.py`, parses the review's tables into one JSON file and checks that the totals add up. The JSON is committed to the public repo as `data/postings-2026-11-06.json`. A later review is a second file and one changed import.
- The page is a server component with no client JavaScript. The track and the region are URL query parameters, so a view can be linked to. TanStack Query is not used here: the data is a static file read at build time, and fetching it from the browser would add a request and a loading state for nothing.
- Bars are CSS inside real tables. No chart library.
- The analyser page links to the dashboard and the dashboard links back.

## Out of scope

Showing a visitor's own coverage on the dashboard, tagging a pasted posting with the review's rules to show "asked by n% of postings" on report rows, trends across reviews, filters by seniority or source, downloads.

## Data shape

```ts
type Postings = {
  reviewDate: string            // "2026-11-06"
  postedSince: string           // "2026-09-22"
  total: number                 // 1500
  tracks: {
    id: 'designer' | 'frontend'
    label: string
    postings: number
    requirements: { label: string; share: number; required: number; preferred: number; overCounts: boolean }[]
    regions: { region: string; postings: number; asks: { label: string; share: number }[] }[]
  }[]
  regions: { region: string; designer: number; frontend: number; total: number }[]
  titleGroups: { label: string; postings: number }[]
  sources: { label: string; kept: number }[]
}
```

`share` is the percentage of that track's postings that mention the requirement. `required` and `preferred` are percentages of those mentions that sit under a requirements heading or a nice-to-have heading; the rest sit in the role description. All percentages are whole numbers from 0 to 100.

The exporter fails, and writes nothing, unless: the two track totals sum to the overall total, the region totals sum to it, the title groups sum to it, the sources sum to it, each track has at least 20 requirements, and each track has all six regions.

## The page

`/dashboard`, three sections under one heading.

1. What postings ask for. Two links switch the track ("Designer roles, 851 postings" and "Front-end roles, 649 postings"). A table lists every requirement for the track, most common first: the label, a bar with the share as text, and the required and preferred percentages. Rows the review marked as over-counting carry a visible note.
2. By region. A form with a select of the six regions and a "Show" button. It shows that region's posting count and top asks for the chosen track as the same kind of bar table. With no region chosen it shows the table of posting counts by region for both tracks.
3. About the data. When and where the postings came from (the source and title group tables), what was left out (junior, staff and above, manager and teaching titles; UX writer and researcher roles; non-software design engineer roles), and four caveats in plain words: the shares are a ranking from keyword matching and not a census; a few tags over-count; Europe and the UK are 40% of the sample; and "required" and "preferred" describe where a mention sits in the posting.

An unknown `track` or `region` value in the URL falls back to the default view; it never errors.

## Accessibility

Each chart is a table with headers, and the number is in the cell as text, so the bar is decoration and is hidden from assistive technology. The current track link has `aria-current="page"`. The page passes the same axe check as the analyser.

## Testing

pytest in CV-builder: the exporter on a small fixture review (labels cleaned, percentages parsed, the personal column absent from the output), the totals check failing on a doctored fixture, and one test on the real review file.

Vitest: the committed JSON parses against the zod schema; the totals add up; `pickTrack` and `pickRegion` fall back on junk input.

Playwright: the default view shows the designer table with "Prototyping" first at 75%; switching track shows "React" at 80%; choosing "United States" shows that region's asks; a junk query string shows the default view; the axe check.

## Definition of done

The page is live at `/dashboard` on production, linked from the analyser, all tests pass in CI, and Neelaka has read the published JSON and confirmed nothing personal is in it.

## Open items for Neelaka

- Approve the exported JSON before it is committed to the public repo.
- Confirm the review may be described publicly as "1,500 postings from LinkedIn, SEEK, Naukrigulf, Bayt, GulfTalent and Himalayas, published between 22 September and 6 November 2026".
