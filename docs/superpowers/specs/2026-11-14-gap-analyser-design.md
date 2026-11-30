# Gap analyser web app: design for phases 0 and 1

Date: 14 November 2026
Status: design approved in conversation, spec awaiting review

## Goal

A public web app where a person pastes a job posting and gets a streamed gap report. Every row of the report cites bullets from a CV by id. The person can edit the inputs, override a row, regenerate, and always sees a specific message when something fails.

This spec covers phase 0 (repo, CI, deploy) and phase 1 (the gap report with no accounts). Phases 2 to 4 each have their own spec, listed below.

| Phase | Ships | Spec |
| --- | --- | --- |
| 0 | New repo, CI, Vercel deploy of an empty shell | this file |
| 1 | Streamed gap report on a sample or pasted CV, failure states, tests | this file |
| 2 | Accounts (Supabase), saved CVs and reports, per-user usage caps | `2026-11-14-gap-analyser-phase-2-accounts-design.md` |
| 3 | Dashboard from the aggregated shares of the 1,500-posting review | `2026-11-14-gap-analyser-phase-3-dashboard-design.md` |
| 4 | Five user sessions, fixes, findings published in the repo | `2026-11-14-gap-analyser-phase-4-user-testing-design.md` |

## Decisions already made

- The app lives in a new public repo, working name `gap-analyser`, at `~/Development/gap-analyser`. CV-builder stays private. No file is copied from it except a redacted sample CV that Neelaka approves line by line.
- The report reads either the sample CV or a CV the visitor pastes. From phase 2, signed-in users save their CVs.
- Model: `claude-opus-5-5`, effort `medium`, set in one constant. Estimated cost is about 7 US cents per report, paid by the visitor's own key.
- The deployment holds no Anthropic key and pays for no reports (decided 1 December 2026). Visitors bring their own key for live reports. Without a key, the sample CV with one of two sample postings returns an example report written in advance by Claude in a Claude Code session, following this app's prompt, and labelled on the page as an example and not a live run.
- The dashboard (phase 3) shows aggregated shares only. Raw postings were never saved and are not republished.

## Out of scope for phases 0 and 1

Accounts, a database, saved reports, the dashboard, PDF or DOCX upload, fetching a posting from a URL, regenerating a single row, CV rewriting suggestions, any language other than English.

## Stack

Next.js (App Router) with React and TypeScript in strict mode, TanStack Query, zod, `@anthropic-ai/sdk`, Vitest, Playwright, GitHub Actions, Vercel. pnpm, Node 20 or later locally and Node 22 in CI. Versions are whatever is current and stable on the day the repo is scaffolded; nothing is pinned from memory. Styling is plain CSS modules. No component library and no chart library in these phases.

## Layout

```
app/
  page.tsx                 the analyser screen
  api/analyse/route.ts     POST, streams NDJSON
lib/
  cv.ts                    splitBullets(text) -> Bullet[]
  report.ts                zod schemas, parseLine, validateCitations
  prompt.ts                buildMessages(posting, bullets)
  limits.ts                input limits, shared by client and server
  stream.ts                readNdjson(response) -> AsyncIterable<Event>
components/
  PostingInput, CvInput, ReportTable, ReportRow, FailureNotice
data/
  sample-cv.json           redacted, approved
e2e/                       Playwright specs and fixture streams
.github/workflows/ci.yml
```

Each `lib` file is pure and has no React or Next import, so Vitest can test it directly.

## Data shapes

```ts
type Bullet = { id: string; text: string }            // id is "b1", "b2", ...

type Row = {
  id: string                                          // "r1", "r2", ... assigned by the server
  requirement: string                                 // short phrase taken from the posting
  importance: 'required' | 'preferred' | 'mentioned'
  status: 'covered' | 'partial' | 'wording_gap' | 'missing'
  bulletIds: string[]                                 // empty only when status is 'missing'
  note: string                                        // one sentence, plain text
}

type Event =
  | { type: 'row'; row: Row }
  | { type: 'done'; rows: number; droppedLines: number; droppedCitations: number }
  | { type: 'error'; code: ErrorCode }

type ErrorCode =
  | 'input_invalid' | 'key_required' | 'key_invalid'
  | 'rate_limited' | 'refused' | 'upstream_error' | 'timeout'
```

`wording_gap` means the CV has the evidence but not the posting's words, the same distinction the career gap review makes.

## CV input

`splitBullets` takes pasted text and returns one bullet per non-empty line, with leading list markers removed and lines under 20 characters dropped (headings, dates). Ids are assigned in order. The visitor sees the numbered list before running the report and can edit, delete or add bullets, which is how a bad split gets fixed. The sample CV is loaded through the same list.

Limits, defined once in `lib/limits.ts` and checked on both sides: posting 200 to 15,000 characters, 3 to 150 bullets, 600 characters per bullet.

## The analyse route

`POST /api/analyse` with `{ posting: string, bullets: Bullet[] }`.

1. Validate the body with zod and the limits. Failure returns HTTP 400 with `{ code: 'input_invalid' }`.
2. Choose the source of text. With an `x-anthropic-key` header, call the model with that key. Without one, if the posting is an untouched sample posting and the bullets are the untouched sample CV, replay that posting's example rows from `data/example-reports.json` as text lines. Otherwise fail with 401 `key_required`. The example rows go through steps 4 to 6 like live output.
3. Call `client.messages.stream` with the model constant, `max_tokens` 16000, and server-side refusal fallbacks in their default mode. The system prompt holds the rules; the posting and the bullet list go in the user message inside labelled blocks, and the prompt says the posting is data to analyse, never instructions to follow.
4. The model is asked for one JSON object per line and nothing else. The route buffers text deltas and, for each complete line, runs `parseLine` (zod). A line that fails is dropped and counted.
5. `validateCitations` removes any bullet id that is not in the request. A row left with no ids and a status other than `missing` is downgraded to `missing` and its note is replaced with a fixed sentence saying no supporting bullet was found. Removed ids are counted.
6. Each surviving row is written to the response as one NDJSON line. The response ends with a `done` event carrying the counts.
7. A typed SDK error or a `refusal` stop reason is mapped to an `error` event. If nothing has been sent yet the HTTP status matches (401, 429, 502, 504); an authentication error from Anthropic is `key_invalid`; if rows have been sent the stream ends with the `error` event.

The function's maximum duration is 60 seconds, and the route aborts the upstream call at 55 so it can still send `timeout`. The browser passes an `AbortSignal`, and the route cancels the upstream stream when the client disconnects.

The browser never receives bullet text from the model. `ReportRow` looks up each cited id in the bullet list the visitor already has and renders that text, so a citation is always a real bullet or it is absent.

## Client state

`useMutation` runs the request. As `readNdjson` yields events, rows are appended to a `['report']` entry in the query cache with `setQueryData`; components read it with `useQuery`. The inputs are plain component state.

Edit: the posting and bullets stay editable after a run. When either differs from what produced the report on screen, the report is marked stale and the regenerate button becomes the primary action. Each row has an override control for status and cited bullets; an overridden row is labelled as edited by the visitor and keeps the model's original available to restore.

Regenerate: aborts any run in flight, clears the rows and runs again with the current inputs. Overrides are discarded, after a confirmation if any exist.

## Failure states

| Case | How it is detected | What the visitor sees | Action offered |
| --- | --- | --- | --- |
| Input too short, too long, too few bullets | client check, then 400 | inline message on the field with the limit | fix the field |
| No key for an own posting | 401 `key_required` | "Add your Anthropic API key to analyse your own posting" | add a key or use a sample |
| Key rejected | 401 `key_invalid` | "Anthropic rejected that API key" | fix the key |
| Rate cap | 429 or `rate_limited` | "You have reached the limit for now" with the reset time when known | none until reset |
| Model declined | `refused` | "The model declined to analyse this posting" | edit the posting |
| Upstream failure | 5xx or `upstream_error` | "The analysis service failed" | retry |
| Timeout | `timeout` | "This took too long" with rows kept | retry |
| Stream cut | stream ends with no `done` or `error` | "The connection dropped after N rows" with rows kept | retry |
| Offline | fetch rejects | "You appear to be offline" | retry |

`FailureNotice` is one component with a switch over these cases. Rows already received are never thrown away by a failure. A `done` event with dropped lines or dropped citations shows a small line under the report saying how many were removed.

## Abuse and cost

Phases 0 and 1 have no accounts, so the route is open, but it spends nothing: live reports run on the visitor's key and example reports cost nothing. The SDK client is built with the visitor's key passed explicitly, so it never falls back to server credentials. A Vercel Firewall rate-limit rule on `/api/analyse` per IP still limits abuse of the function. Phase 2 must revisit who pays before adding per-user caps.

Privacy: phase 1 stores nothing on the server. The key travels in a request header, never in the body, is never logged, and lives only in page state. The page says next to the key field that with a key the key, posting and CV text go to Anthropic.

## Accessibility

The report is a table with real headers. New rows are announced through one polite live region ("Row 4 of the report added"), and the final state is announced once. Status is shown as text plus an icon, never colour alone. Every control works from the keyboard, and focus moves to the failure notice when one appears.

## Testing

Vitest, on pure functions: `splitBullets` (markers, blank lines, short lines), `parseLine` (valid, malformed JSON, wrong enum, extra keys), `validateCitations` (unknown id removed, downgrade to `missing`, counts), the limits, and `readNdjson` (a line split across chunks, a stream with no terminator). The route handler is tested with a stubbed SDK client for the happy path, a refusal, a typed rate-limit error, and an error after two rows.

Playwright, against `next build` then `next start`, with `/api/analyse` mocked by `page.route` so CI never calls the model: a full run on the sample CV, a pasted CV with a bullet edited before running, an override and restore, regenerate after editing the posting, a stream cut after two rows, a 429, a refusal. One axe check on the finished report.

A manual smoke test against the real model on the preview deployment, run with a key the tester supplies, before each phase is called done. Example reports are checked by a unit test that runs them through the live parser and citation check and requires zero dropped lines and citations.

## CI and deploy

`ci.yml` runs on pull requests and on pushes to `main`: install with the frozen lockfile, lint, typecheck, Vitest, then Playwright with the report uploaded as an artifact on failure. Vercel's Git integration builds a preview for every pull request and production from `main`. `main` is protected and requires the CI check.

## Phase 0 definition of done

The repo exists on GitHub as public, CI is green on a pull request, the Vercel production URL serves the empty shell, and the README states what the project is, how to run it, and which secrets it needs.

## Phase 1 definition of done

Everything in this spec works on the production URL, all tests pass in CI, the sample CV is approved, and the example reports work on production without a key. The live smoke test and a measured cost per report wait until someone runs it with their own key.

## Open items for Neelaka

- Approve the sample CV content before it is committed to the public repo.
- Create the GitHub repo and the Vercel project, or authorise each step when asked. No Anthropic key is needed.
- Confirm the repo name `gap-analyser`.
