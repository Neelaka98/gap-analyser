# Gap analyser

Paste a job posting and a CV. The app streams a report of what the posting asks for and which CV bullets cover each requirement. A citation always points at a real bullet, because the page renders bullet text from the CV you pasted and never from the model.

## Run it

Node 22.12 or later (`.nvmrc` pins 24).

    pnpm install
    pnpm dev

Set `ANTHROPIC_API_KEY` in `.env.local` to run reports locally.

## Checks

    pnpm lint
    pnpm typecheck
    pnpm test
    pnpm e2e

The end-to-end tests mock the analysis route, so they need no API key.

## Design

See `docs/superpowers/specs/2026-11-14-gap-analyser-design.md`.
