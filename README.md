# Gap analyser

Paste a job posting and a CV. The app streams a report of what the posting asks for and which CV bullets cover each requirement. A citation always points at a real bullet, because the page renders bullet text from the CV you pasted and never from the model.

Live at https://gap-analyser-sooty.vercel.app/. The sample CV with a sample posting works without a key.

## Run it

Node 22.12 or later (`.nvmrc` pins 24).

    pnpm install
    pnpm dev

Paste your own Anthropic API key into the page to run live reports locally. The sample CV with a sample posting works without one.

Accounts need a Supabase project. Copy `.env.example` to `.env.local` and fill in the dev project's URL, publishable key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`) and secret key (`SUPABASE_SERVICE_ROLE_KEY`). Without them the app runs signed out only.

## Checks

    pnpm lint
    pnpm typecheck
    pnpm test
    pnpm test:db
    pnpm e2e

The end-to-end tests mock the analysis route, so they need no API key. `pnpm test:db` and the signed-in end-to-end tests run against the dev Supabase project and skip themselves without its keys. Each signed-in test creates and deletes its own user. Running the suite many times in a few minutes trips Supabase's sign-in rate limit, and those tests then fail at sign-in.

## Design

See `docs/superpowers/specs/2026-11-14-gap-analyser-design.md`.

## Reports and keys

The deployment holds no Anthropic key and pays for nothing. Without a key, the sample CV with one of the sample postings shows an example report from `data/example-reports.json`. Those reports were written in advance by Claude following this app's prompt, and the page labels them as examples. Any other posting or CV needs the visitor's own Anthropic API key, which goes to the server in the `x-anthropic-key` header for that one request and is never stored or logged.

## Accounts

Signing in is optional and by email link only. A signed-in visitor can save up to 20 CVs and 200 reports. A finished report is saved automatically with a copy of the bullets it was run against, so editing or deleting the CV later does not change it. Row-level security in Postgres is the access control: the browser reads and writes its own rows directly, and the server only uses the secret key to delete an account.

The schema is `supabase/migrations/0001_accounts.sql`. It was applied to both projects through the SQL editor, so Supabase's migration history does not list it; before the first `supabase db push`, mark it applied with `supabase migration repair --status applied 0001`.

Two Supabase projects: `gap-analyser-dev` for local work, previews and CI, and `gap-analyser-prod`. Each needs custom SMTP (Supabase only allows editing email templates with it) and the magic-link template set to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`, so a link works in any browser. `/auth/confirm` also accepts the default email's one-time code.

## Operations

Add a Vercel Firewall rate-limit rule on the path `/api/analyse`, keyed by IP address, 10 requests per hour, action "deny". It limits abuse of the function; no Anthropic spend depends on it.

Each live report logs one line starting `{"event":"analyse_usage"` with the model and token counts, never the key. Read these in the Vercel function logs. A failed sign-in link logs `{"event":"auth_confirm_failed"` with Supabase's error code.
