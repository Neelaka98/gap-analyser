# Gap analyser

Paste a job posting and a CV. The app streams a report of what the posting asks for and which CV bullets cover each requirement. A citation always points at a real bullet, because the page renders bullet text from the CV you pasted and never from the model.

Live at https://gap-analyser-sooty.vercel.app/. The sample CV with a sample posting works without a key.

## Run it

Node 22.12 or later (`.nvmrc` pins 24).

    pnpm install
    pnpm dev

Paste your own Anthropic API key into the page to run live reports locally. The sample CV with a sample posting works without one.

## Checks

    pnpm lint
    pnpm typecheck
    pnpm test
    pnpm e2e

The end-to-end tests mock the analysis route, so they need no API key.

## Design

See `docs/superpowers/specs/2026-11-14-gap-analyser-design.md`.

## Reports and keys

The deployment holds no Anthropic key and pays for nothing. Without a key, the sample CV with one of the sample postings shows an example report from `data/example-reports.json`. Those reports were written in advance by Claude following this app's prompt, and the page labels them as examples. Any other posting or CV needs the visitor's own Anthropic API key, which goes to the server in the `x-anthropic-key` header for that one request and is never stored or logged.

## Operations

Add a Vercel Firewall rate-limit rule on the path `/api/analyse`, keyed by IP address, 10 requests per hour, action "deny". It limits abuse of the function; no Anthropic spend depends on it.

Each live report logs one line starting `{"event":"analyse_usage"` with the model and token counts, never the key. Read these in the Vercel function logs.
