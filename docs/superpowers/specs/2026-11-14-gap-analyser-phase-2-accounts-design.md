# Gap analyser phase 2: accounts, saved CVs and reports

Date: 14 November 2026
Status: draft, awaiting review
Depends on: phase 1 merged and deployed

## Goal

A visitor can sign in, save CVs, and find past reports again. Signed-out visitors use the app exactly as in phase 1.

The analyse route is unchanged. Since phase 1 moved live runs onto the visitor's own Anthropic key, the deployment pays for no model calls, so phase 2 has no route gate and no daily cap. (An earlier draft gated the route on sign-in and capped accounts at 20 reports a day; that was dropped on 1 December 2026.)

## Decisions

- Supabase provides sign-in, Postgres and row-level security. Two hosted projects: `gap-analyser-dev` for local work, tests and CI, and `gap-analyser-prod`. Docker is not installed on Neelaka's machine, so there is no local Supabase stack.
- Sign-in is by email magic link only. No passwords, no social login.
- The browser reads and writes CVs and reports directly through the Supabase client; row-level security is the access control. The server touches the database for one thing only: deleting an account.
- Storage caps per account: 20 CVs and 200 reports, enforced by a trigger.
- A report stores a snapshot of the bullets it was run against. Editing or deleting the CV later does not change old reports.

## Out of scope

Password or social sign-in, a route gate or daily report cap, sharing a report by link, exporting data, teams, billing, email other than the magic link, admin screens, per-row regenerate.

## Data model

```
cvs      id uuid, user_id uuid, title text (1 to 80 chars), bullets jsonb, created_at, updated_at
reports  id uuid, user_id uuid, cv_id uuid null, title text, posting text (up to 15,000 chars),
         bullets jsonb, rows jsonb, overrides jsonb, dropped jsonb null, created_at
```

`user_id` defaults to `auth.uid()` and references `auth.users` with cascade delete. `cv_id` is set null when the CV is deleted. `bullets` and `rows` use the phase 1 shapes (`Bullet[]`, `Row[]`); `overrides` is `Record<rowId, { status, bulletIds }>`. Each jsonb column has a size check (200 KB).

Row-level security is on for both tables. A user can select, insert, update and delete rows where `user_id = auth.uid()`.

Only finished reports are saved. A failed run leaves nothing in the database.

## Screens

- Header on every page: the app name, links to the analyser and (signed in) "My reports", and either "Sign in" or the email with "Sign out".
- `/login`: one email field. After submit: "Check your email for a sign-in link." Errors from Supabase (rate limit, bad address) are shown as text.
- `/auth/confirm`: verifies the link, starts the session and redirects to `/`. A bad or expired link redirects to `/login?error=link`. It accepts two link styles. A token-hash link works when the email is opened in a different browser from the one that asked for it, but it needs the magic-link email template changed, and Supabase only allows that with custom SMTP. Until SMTP is set up, the default email sends a one-time code that only works in the browser that asked for the link, and the route exchanges that instead.
- Analyser, signed in: a "Saved CVs" select above the bullet list loads a saved CV; "Save CV" stores the current bullets under a title; "Update saved CV" appears when a loaded CV has been edited. When a report finishes it is saved automatically and a "Saved to My reports" line links to it. Overrides made afterwards are written to the saved report.
- Analyser, signed out: unchanged from phase 1.
- `/reports`: the visitor's reports, newest first, with title, date, counts by status, and delete.
- `/reports/[id]`: the saved report in the phase 1 table, with overrides editable and saved. The posting is shown collapsed. "Run again" opens the analyser with this posting and these bullets.
- `/account`: the email and "Delete my account and data" behind a typed confirmation. Deleting removes the auth user; the cascade removes every row.
- `/privacy`: what is stored (email, CVs, postings, reports), that posting and CV text go to Anthropic for each run, that Supabase hosts the data, how to delete it, and a contact address. Linked from the footer and from the sign-in page.

## Client state

TanStack Query owns everything that comes from Supabase: `['cvs']`, `['reports']`, `['report', id]`, with mutations that invalidate the matching key. The live report stays under `['report']` as in phase 1. The auth session is read once on the server for the first render and kept current in the browser by Supabase's `onAuthStateChange`.

## Security notes

- The service-role key exists only in server environment variables and is used only by the account-delete route, after that route has verified the caller's session.
- Both tables have row-level security on before any data is written. The test suite proves a second user cannot read, update or delete the first user's rows.
- Report rows and bullets are rendered as text by React; nothing from the database is injected as HTML.
- The magic-link redirect URL is allow-listed in Supabase to the production URL, Vercel preview URLs and `http://localhost:3000`.

## Testing

Vitest, database (`pnpm test:db`, against the dev project, skipped when its keys are absent): user B cannot select, update or delete user A's CV or report; the 21st CV insert is refused; deleting the auth user removes that user's rows. Each run creates and deletes its own users.

Playwright (against the dev project, with the model route mocked as before): sign in through a real magic link generated with the admin API; save a CV, reload, load it; run a report and find it in My reports; override a row on the saved report, reload, override still there; delete the report; another account cannot open the report; account delete signs the visitor out.

CI gets the dev project's URL and keys as GitHub secrets. Pull requests from forks have no secrets, so the database and signed-in tests are skipped there and the phase 1 tests still run.

## Definition of done

All of the above works on production against `gap-analyser-prod`, both test suites pass in CI, the phase 1 smoke test still passes signed out and signed in, and the privacy page is live.

## Open items for Neelaka

- Create the two Supabase projects and add their keys to Vercel and GitHub secrets.
- Set up custom SMTP on the prod project before launch, then change its magic-link template to the token-hash link. Supabase's built-in sender has a very low hourly limit and only sends to the organization's team members, so real visitors cannot sign in without it.
- Supply the contact address for the privacy page.
- Confirm the storage caps: 20 CVs and 200 reports.
