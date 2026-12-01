# Gap analyser phase 2 (accounts) implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sign-in by magic link, and saved CVs and reports per account. The analyse route is unchanged.

**Architecture:** Supabase for auth and Postgres. Row-level security is the access control, and the browser talks to the database directly through TanStack Query hooks. The server only deletes accounts (service-role key).

**Tech stack:** everything from phase 1, plus `@supabase/supabase-js`, `@supabase/ssr` and the Supabase CLI run through `pnpm dlx` (no Docker).

**Spec:** `docs/superpowers/specs/2026-11-14-gap-analyser-phase-2-accounts-design.md`

## Read this before executing

Revised 1 December 2026: phase 1 now runs live reports on the visitor's own Anthropic key, so the deployment pays for no model calls. The route gate, the daily cap, the `usage` table, `claim_report()`, the `sign_in_required` and `daily_cap` codes and the draft kept across sign-in are dropped. Task 4 is gone; the other task numbers are kept. Next.js 16 calls middleware "proxy", so the session refresh lives in `proxy.ts`. The phase 1 names below were checked against the merged code and match.

This plan was written before phase 1 was built. Task 1 is a reconciliation step: compare the phase 1 names this plan uses (`handleAnalyse`, `ErrorCode`, `Analyser`, `CvInput`, `ReportTable`, `useReport`, `FailureNotice`) with the code as merged and correct the plan first.

The SQL, the database tests and the hooks are given in full. For the screens (tasks 6 to 8) the plan gives the contract and the Playwright tests that must pass; write the JSX to satisfy them in the style of the phase 1 components. The Supabase client wiring in task 3 follows the pattern in Supabase's guide "Setting up Server-Side Auth for Next.js" (`https://supabase.com/docs/guides/auth/server-side/nextjs`); read that page first and follow it where it differs from the code here, including the name of the middleware file for the installed Next.js version.

## Global constraints

- All phase 1 global constraints still apply (copy rules, comments, no new UI libraries, install at current versions, never push or change account settings without Neelaka's go-ahead).
- Caps: 20 CVs, 200 reports, 200 KB per jsonb column.
- Sign-in is magic link only.
- Environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the project's publishable or anon key), `SUPABASE_SERVICE_ROLE_KEY` (server only, never prefixed `NEXT_PUBLIC_`).
- The service-role key is imported in exactly two places: `app/api/account/route.ts` and the test helpers.
- Row-level security is enabled in the same migration that creates each table.

## File map

| File | Responsibility |
| --- | --- |
| `supabase/migrations/0001_accounts.sql` | Tables, policies, caps |
| `lib/supabase/browser.ts`, `lib/supabase/server.ts`, `lib/supabase/proxy.ts`, `proxy.ts` | Client factories and session refresh |
| `lib/queries.ts` | TanStack Query hooks for CVs and reports |
| `app/login`, `app/auth/confirm`, `app/reports`, `app/account`, `app/privacy`, `components/Header.tsx` | Screens |
| `app/api/account/route.ts` | Account deletion |
| `db/*.test.ts`, `vitest.db.config.ts` | Database tests against the dev project |
| `e2e/auth.ts`, `e2e/accounts.spec.ts` | Signed-in Playwright tests |

---

### Task 1: Reconcile with phase 1 and set up the projects

**Files:**
- Modify: this plan, `.env.example`, `README.md`

- [ ] **Step 1: Check names**

Run: `grep -n "export" lib/handler.ts lib/report.ts lib/runReport.ts lib/useReport.ts components/*.tsx`
Compare with the names used in tasks 4 to 8. Edit this plan where they differ, and commit the corrected plan.

- [ ] **Step 2: Stop for Neelaka**

Ask Neelaka to create two Supabase projects, `gap-analyser-dev` and `gap-analyser-prod`, and for each: turn off every sign-in provider except email, turn off email signups requiring a password, add `http://localhost:3000/**` and the Vercel URLs to the redirect allow-list, and change the "Magic Link" email template's link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`. Then put the dev project's URL and keys in `.env.local`, and the prod project's in Vercel (Production) and the dev project's in Vercel (Preview) and in GitHub Actions secrets.

- [ ] **Step 3: `.env.example`**

```
ANTHROPIC_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

- [ ] **Step 4: Dependencies and commit**

```bash
pnpm add @supabase/supabase-js @supabase/ssr
git add -A
git commit -m "Add Supabase dependencies and environment template"
```

---

### Task 2: Schema, policies and caps

**Files:**
- Create: `supabase/migrations/0001_accounts.sql`, `vitest.db.config.ts`, `db/helpers.ts`, `db/rls.test.ts`
- Modify: `package.json` (script `"test:db": "vitest run --config vitest.db.config.ts"`), `.github/workflows/ci.yml`

**Interfaces:**
- Produces: tables `cvs`, `reports`; test helper `makeUser(): Promise<{ client: SupabaseClient; id: string; email: string; remove: () => Promise<void> }>`.

- [ ] **Step 1: Write the failing database tests**

`vitest.db.config.ts`:

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: { include: ['db/**/*.test.ts'], testTimeout: 30_000, fileParallelism: false },
})
```

`db/helpers.ts`:

```ts
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const service = process.env.SUPABASE_SERVICE_ROLE_KEY

// Fork pull requests have no secrets; the suite skips itself there.
export const hasDb = Boolean(url && anon && service)

const options = { auth: { persistSession: false, autoRefreshToken: false } }
export const admin = () => createClient(url!, service!, options)
export const anonymous = () => createClient(url!, anon!, options)

export async function makeUser() {
  const email = `test-${randomUUID()}@example.com`
  const password = randomUUID()
  const created = await admin().auth.admin.createUser({ email, password, email_confirm: true })
  if (created.error) throw created.error
  const client: SupabaseClient = anonymous()
  const signedIn = await client.auth.signInWithPassword({ email, password })
  if (signedIn.error) throw signedIn.error
  const id = created.data.user.id
  return { client, id, email, remove: async () => void (await admin().auth.admin.deleteUser(id)) }
}

export const bullets = [
  { id: 'b1', text: 'Designed the checkout flow in Figma' },
  { id: 'b2', text: 'Built the component library in React' },
  { id: 'b3', text: 'Ran usability tests with customers' },
]
```

Password sign-in is used by the tests only, through the admin API. The app never offers it.

`db/rls.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { admin, anonymous, bullets, hasDb, makeUser } from './helpers'

describe.skipIf(!hasDb)('row-level security and caps', () => {
  let a: Awaited<ReturnType<typeof makeUser>>
  let b: Awaited<ReturnType<typeof makeUser>>
  let cvId: string
  let reportId: string

  beforeAll(async () => {
    a = await makeUser()
    b = await makeUser()
    const cv = await a.client.from('cvs').insert({ title: 'Mine', bullets }).select('id').single()
    expect(cv.error).toBeNull()
    cvId = cv.data!.id
    const report = await a.client
      .from('reports')
      .insert({ cv_id: cvId, title: 'Designer at Acme', posting: 'x'.repeat(200), bullets, rows: [] })
      .select('id')
      .single()
    expect(report.error).toBeNull()
    reportId = report.data!.id
  })
  afterAll(async () => {
    await a.remove()
    await b.remove()
  })

  test('the owner reads their own rows', async () => {
    expect((await a.client.from('cvs').select('id')).data).toHaveLength(1)
    expect((await a.client.from('reports').select('id')).data).toHaveLength(1)
  })

  test('another user and a signed-out visitor read nothing', async () => {
    expect((await b.client.from('cvs').select('id')).data).toEqual([])
    expect((await b.client.from('reports').select('id')).data).toEqual([])
    expect((await anonymous().from('cvs').select('id')).data).toEqual([])
  })

  test('another user cannot update or delete the rows', async () => {
    await b.client.from('cvs').update({ title: 'Stolen' }).eq('id', cvId)
    await b.client.from('reports').delete().eq('id', reportId)
    const cv = await a.client.from('cvs').select('title').eq('id', cvId).single()
    expect(cv.data!.title).toBe('Mine')
    expect((await a.client.from('reports').select('id')).data).toHaveLength(1)
  })

  test('a user cannot insert a row owned by someone else', async () => {
    const res = await b.client.from('cvs').insert({ title: 'Planted', bullets, user_id: a.id })
    expect(res.error).not.toBeNull()
  })

  test('the 21st CV is refused', async () => {
    for (let i = 0; i < 20; i++) {
      expect((await b.client.from('cvs').insert({ title: `CV ${i}`, bullets })).error).toBeNull()
    }
    expect((await b.client.from('cvs').insert({ title: 'One too many', bullets })).error).not.toBeNull()
  })

  test('deleting a CV keeps its reports', async () => {
    await a.client.from('cvs').delete().eq('id', cvId)
    const report = await a.client.from('reports').select('cv_id').eq('id', reportId).single()
    expect(report.data!.cv_id).toBeNull()
  })

  test('deleting the account removes every row', async () => {
    const c = await makeUser()
    await c.client.from('cvs').insert({ title: 'Going away', bullets })
    await c.remove()
    const left = await admin().from('cvs').select('id').eq('user_id', c.id)
    expect(left.data).toEqual([])
  })
})
```

- [ ] **Step 2: Run to verify failure**

Run: `pnpm test:db`
Expected: FAIL in `beforeAll`, the relation `cvs` does not exist.

- [ ] **Step 3: Write `supabase/migrations/0001_accounts.sql`**

```sql
create table public.cvs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  bullets jsonb not null check (jsonb_typeof(bullets) = 'array' and pg_column_size(bullets) < 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index cvs_user on public.cvs (user_id, updated_at desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cv_id uuid references public.cvs (id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  posting text not null check (char_length(posting) between 200 and 15000),
  bullets jsonb not null check (jsonb_typeof(bullets) = 'array' and pg_column_size(bullets) < 200000),
  rows jsonb not null check (jsonb_typeof(rows) = 'array' and pg_column_size(rows) < 200000),
  overrides jsonb not null default '{}' check (jsonb_typeof(overrides) = 'object' and pg_column_size(overrides) < 200000),
  dropped jsonb,
  created_at timestamptz not null default now()
);
create index reports_user on public.reports (user_id, created_at desc);

alter table public.cvs enable row level security;
alter table public.reports enable row level security;

create policy cvs_owner on public.cvs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reports_owner on public.reports for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create function public.enforce_row_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
declare existing int;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
    into existing using new.user_id;
  if existing >= tg_argv[0]::int then
    raise exception 'row cap reached for %', tg_table_name using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger cvs_cap before insert on public.cvs
  for each row execute function public.enforce_row_cap('20');
create trigger reports_cap before insert on public.reports
  for each row execute function public.enforce_row_cap('200');

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger cvs_touch before update on public.cvs
  for each row execute function public.touch_updated_at();
```

- [ ] **Step 4: Apply to the dev project**

```bash
pnpm dlx supabase login
pnpm dlx supabase link --project-ref <dev project ref from Neelaka>
pnpm dlx supabase db push
```

`supabase login` opens a browser for Neelaka to approve. If `db push` asks to create `supabase/config.toml`, run `pnpm dlx supabase init` first and commit the generated folder.

- [ ] **Step 5: Run to verify pass**

Run: `pnpm test:db`
Expected: 7 passed.

- [ ] **Step 6: Add the database tests to CI**

In `.github/workflows/ci.yml`, add to the `check` job, before the Playwright steps:

```yaml
      - run: pnpm test:db
        env:
          NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.DEV_SUPABASE_URL }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.DEV_SUPABASE_ANON_KEY }}
          SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.DEV_SUPABASE_SERVICE_ROLE_KEY }}
```

and put the same three `env` entries on the `pnpm e2e` step.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Add accounts schema with row-level security and caps"
```

---

### Task 3: Supabase clients and session refresh

**Files:**
- Create: `lib/supabase/browser.ts`, `lib/supabase/server.ts`, `lib/supabase/proxy.ts`, `proxy.ts`

**Interfaces:**
- Produces: `createClient()` from `@/lib/supabase/browser` (sync) and from `@/lib/supabase/server` (async, for route handlers and server components).

- [ ] **Step 1: Read the guide** named at the top of this plan and note any difference from the code below.

- [ ] **Step 2: `lib/supabase/browser.ts`**

```ts
import { createBrowserClient } from '@supabase/ssr'

export const createClient = () =>
  createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
```

- [ ] **Step 3: `lib/supabase/server.ts`**

```ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createClient() {
  const cookieStore = await cookies()
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) cookieStore.set(name, value, options)
        } catch {
          // Server components cannot set cookies; the proxy refreshes the session instead.
        }
      },
    },
  })
}
```

- [ ] **Step 4: `lib/supabase/proxy.ts` and `proxy.ts`**

```ts
// lib/supabase/proxy.ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of list) response.cookies.set(name, value, options)
      },
    },
  })
  // getUser revalidates the token with Supabase; nothing may run between client creation and this call.
  await supabase.auth.getUser()
  return response
}
```

```ts
// proxy.ts
import type { NextRequest } from 'next/server'
import { refreshSession } from '@/lib/supabase/proxy'

export const proxy = (request: NextRequest) => refreshSession(request)

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] }
```

- [ ] **Step 5: Verify and commit**

Run: `pnpm typecheck && pnpm build && pnpm e2e`
Expected: all exit 0; the phase 1 Playwright tests still pass.

```bash
git add -A
git commit -m "Add Supabase clients and session refresh"
```

---

### Task 4: dropped

The route gate and daily cap are out of scope; see the note at the top.

---

### Task 5: Query hooks

**Files:**
- Create: `lib/queries.ts`

**Interfaces:**
- Consumes: `createClient` from `@/lib/supabase/browser`, `Bullet`, `Row`, `Status`
- Produces:
  - `type SavedCv = { id: string; title: string; bullets: Bullet[]; updated_at: string }`
  - `type SavedReport = { id: string; cv_id: string | null; title: string; posting: string; bullets: Bullet[]; rows: Row[]; overrides: Record<string, { status: Status; bulletIds: string[] }>; dropped: { lines: number; citations: number } | null; created_at: string }`
  - `useUser(): { user: { id: string; email: string } | null; loading: boolean }`
  - `useCvs()`, `useSaveCv()` (insert when no `id`, update when `id`), `useDeleteCv()`
  - `useReports()`, `useReport(id)`, `useSaveReport()`, `useSetOverrides()`, `useDeleteReport()`
  - `reportTitle(posting: string): string` (first non-empty line of the posting, cut to 120 characters)

- [ ] **Step 1: Implement `lib/queries.ts`**

```ts
'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { Bullet, Row, Status } from './report'
import { createClient } from './supabase/browser'

export type Override = { status: Status; bulletIds: string[] }
export type SavedCv = { id: string; title: string; bullets: Bullet[]; updated_at: string }
export type SavedReport = {
  id: string
  cv_id: string | null
  title: string
  posting: string
  bullets: Bullet[]
  rows: Row[]
  overrides: Record<string, Override>
  dropped: { lines: number; citations: number } | null
  created_at: string
}

const supabase = createClient()

// Supabase returns { data, error } and does not throw; TanStack Query needs a throw to enter its error state.
async function unwrap<T>(query: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data as T
}

export const reportTitle = (posting: string) =>
  (posting.split('\n').find((line) => line.trim()) ?? 'Untitled posting').trim().slice(0, 120)

export function useUser() {
  const [state, setState] = useState<{ user: { id: string; email: string } | null; loading: boolean }>({
    user: null,
    loading: true,
  })
  const queryClient = useQueryClient()
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user
      setState({ user: user ? { id: user.id, email: user.email ?? '' } : null, loading: false })
      // Another account's rows must not survive a sign-out in the cache.
      if (!user) queryClient.removeQueries({ queryKey: ['saved'] })
    })
    return () => data.subscription.unsubscribe()
  }, [queryClient])
  return state
}

export const useCvs = (enabled: boolean) =>
  useQuery({
    queryKey: ['saved', 'cvs'],
    enabled,
    queryFn: () =>
      unwrap<SavedCv[]>(supabase.from('cvs').select('id,title,bullets,updated_at').order('updated_at', { ascending: false })),
  })

export function useSaveCv() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (cv: { id?: string; title: string; bullets: Bullet[] }) =>
      unwrap<SavedCv>(
        cv.id
          ? supabase.from('cvs').update({ title: cv.title, bullets: cv.bullets }).eq('id', cv.id).select().single()
          : supabase.from('cvs').insert({ title: cv.title, bullets: cv.bullets }).select().single(),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved', 'cvs'] }),
  })
}

export function useDeleteCv() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unwrap(supabase.from('cvs').delete().eq('id', id).select('id')),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved', 'cvs'] }),
  })
}

export const useReports = () =>
  useQuery({
    queryKey: ['saved', 'reports'],
    queryFn: () =>
      unwrap<Pick<SavedReport, 'id' | 'title' | 'rows' | 'overrides' | 'created_at'>[]>(
        supabase.from('reports').select('id,title,rows,overrides,created_at').order('created_at', { ascending: false }),
      ),
  })

export const useSavedReport = (id: string) =>
  useQuery({
    queryKey: ['saved', 'report', id],
    queryFn: () => unwrap<SavedReport>(supabase.from('reports').select('*').eq('id', id).single()),
  })

export function useSaveReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (report: Omit<SavedReport, 'id' | 'created_at' | 'overrides'>) =>
      unwrap<{ id: string }>(supabase.from('reports').insert(report).select('id').single()),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved', 'reports'] }),
  })
}

export function useSetOverrides() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, overrides }: { id: string; overrides: Record<string, Override> }) =>
      unwrap(supabase.from('reports').update({ overrides }).eq('id', id).select('id').single()),
    onSuccess: (_data, { id }) => queryClient.invalidateQueries({ queryKey: ['saved', 'report', id] }),
  })
}

export function useDeleteReport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => unwrap(supabase.from('reports').delete().eq('id', id).select('id')),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['saved', 'reports'] }),
  })
}

```

Phase 1 already exports a hook named `useReport` from `lib/useReport.ts` for the live report; the saved-report hook is `useSavedReport` so the two never collide. The `Override` type moves here from `components/ReportTable.tsx`; change that file to import it.

- [ ] **Step 2: Verify and commit**

Run: `pnpm typecheck && pnpm lint`
Expected: both exit 0. These hooks are exercised by the Playwright tests in task 8 and the policies under them by the database tests in task 2.

```bash
git add -A
git commit -m "Add query hooks for saved CVs and reports"
```

---

### Task 6: Sign-in, header, privacy and account screens

**Files:**
- Create: `components/Header.tsx`, `app/login/page.tsx`, `app/auth/confirm/route.ts`, `app/privacy/page.tsx`, `app/account/page.tsx`, `app/api/account/route.ts`
- Modify: `app/layout.tsx` (render `<Header />` and a footer link to `/privacy`)

**Contract (accessible names the tests in task 8 use):**
- Header: link "Gap analyser" to `/`; signed out, link "Sign in"; signed in, link "My reports", link with the account email to `/account`, button "Sign out".
- `/login`: textbox "Email", button "Send sign-in link", then the text "Check your email for a sign-in link." With `?error=link`: "That sign-in link has expired. Ask for a new one." A link to `/privacy`.
- `/account`: the email, textbox "Type DELETE to confirm", button "Delete my account and data" (disabled until the text matches).
- `/privacy`: headings "What is stored", "Where it goes", "How to delete it", "Contact".

- [ ] **Step 1: `app/auth/confirm/route.ts`**

```ts
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const TYPES = ['email', 'magiclink'] as const
type OtpType = (typeof TYPES)[number]

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get('token_hash')
  const type = request.nextUrl.searchParams.get('type')
  if (tokenHash && TYPES.includes(type as OtpType)) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as OtpType })
    // Always a fixed path: a redirect target taken from the query string would be an open redirect.
    if (!error) return NextResponse.redirect(new URL('/', request.url))
  }
  return NextResponse.redirect(new URL('/login?error=link', request.url))
}
```

- [ ] **Step 2: `app/api/account/route.ts`**

```ts
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

export async function DELETE() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return new Response(null, { status: 401 })
  // The id comes from the verified session, never from the request, so a caller can only delete themself.
  const admin = createAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await admin.auth.admin.deleteUser(data.user.id)
  if (error) return Response.json({ code: 'upstream_error' }, { status: 502 })
  await supabase.auth.signOut()
  return new Response(null, { status: 204 })
}
```

- [ ] **Step 3: Write the screens to the contract**

`/login` calls `supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: `${location.origin}/auth/confirm` } })` from the browser client and shows `error.message` as text when it fails. `Header` uses `useUser()` and calls `supabase.auth.signOut()` then `router.refresh()`. `/account` uses `useUser()`, and on delete calls `fetch('/api/account', { method: 'DELETE' })` then `location.assign('/')`. `/privacy` is a server component of plain text; ask Neelaka for the contact address before writing it, and state in it: the email address, saved CVs, postings and reports are stored in Supabase; posting and CV text are sent to Anthropic for each live run, on the visitor's own key; signed-out runs store nothing; deleting the account on `/account` removes everything at once.

- [ ] **Step 4: Verify and commit**

Run: `pnpm lint && pnpm typecheck && pnpm build`
Expected: all exit 0. Then by hand with `pnpm dev`: request a link with a real address, click it, see the email in the header, sign out.

```bash
git add -A
git commit -m "Add sign-in, header, account and privacy screens"
```

---

### Task 7: Saved CVs and saved reports in the product

**Files:**
- Create: `app/reports/page.tsx`, `app/reports/[id]/page.tsx`
- Modify: `components/Analyser.tsx`, `components/CvInput.tsx`

**Contract:**
- Analyser, signed in: combobox "Saved CVs" (options are saved titles, first option "Unsaved CV"); textbox "CV title"; button "Save CV" (creates), or "Update saved CV" when a saved CV is loaded and its bullets differ from what was loaded. Deleting the loaded CV: button "Delete saved CV".
- When the live report reaches `done` and the visitor is signed in, save it once with `useSaveReport()` (`title: reportTitle(posting)`, `cv_id` of the loaded CV or null, and the posting, bullets, rows and dropped counts) and show the link "Saved to My reports" pointing at `/reports/<id>`. After that, each override change calls `useSetOverrides()`.
- `/reports`: heading "My reports"; a list where each item has a link named by the report title, the date, the counts "n covered, n partly covered, n wording gap, n missing" computed with overrides applied, and a button "Delete report". Empty state: "No reports yet. Run one from the analyser."
- `/reports/[id]`: heading with the report title; `<details>` with summary "Posting"; the phase 1 `ReportTable` fed from the saved snapshot with overrides wired to `useSetOverrides()`; link "Run again" to `/?from=<id>`, which the analyser reads to preload the posting and bullets. A missing or foreign id shows "This report does not exist or is not yours."
- Signed-out visits to `/reports`, `/reports/[id]` and `/account` redirect to `/login`.

- [ ] **Step 1: Implement to the contract**, reusing `CvInput`, `ReportTable` and `FailureNotice` unchanged where possible.

- [ ] **Step 2: Verify and commit**

Run: `pnpm lint && pnpm typecheck && pnpm build && pnpm e2e`
Expected: all exit 0; the phase 1 Playwright tests still pass signed out.

```bash
git add -A
git commit -m "Save CVs and reports for signed-in visitors"
```

---

### Task 8: Signed-in end-to-end tests

**Files:**
- Create: `e2e/auth.ts`, `e2e/accounts.spec.ts`

**Interfaces:**
- Consumes: `mockStream`, `ROWS`, `DONE`, `POSTING`, `rowFor` from `e2e/fixtures.ts`; the contracts in tasks 6 and 7.

- [ ] **Step 1: `e2e/auth.ts`**

```ts
import { createClient } from '@supabase/supabase-js'
import { test as base, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const service = process.env.SUPABASE_SERVICE_ROLE_KEY
export const hasDb = Boolean(url && service)

const admin = () => createClient(url!, service!, { auth: { persistSession: false, autoRefreshToken: false } })

// Signs in through the app's own confirm route, so the test covers the real link handling.
export async function signIn(page: Page) {
  const email = `e2e-${randomUUID()}@example.com`
  const link = await admin().auth.admin.generateLink({ type: 'magiclink', email })
  if (link.error) throw link.error
  await page.goto(`/auth/confirm?token_hash=${link.data.properties.hashed_token}&type=magiclink`)
  return { email, id: link.data.user.id }
}

export const test = base.extend<{ account: { email: string; id: string } }>({
  account: async ({ page }, use) => {
    const account = await signIn(page)
    await use(account)
    await admin().auth.admin.deleteUser(account.id)
  },
})
```

- [ ] **Step 2: `e2e/accounts.spec.ts`**

```ts
import { expect } from '@playwright/test'
import { hasDb, signIn, test } from './auth'
import { DONE, mockStream, POSTING, rowFor, ROWS } from './fixtures'

test.skip(!hasDb, 'needs the dev Supabase project keys')

const CV = ['Designed the checkout flow in Figma', 'Built a token based component library', 'Shipped the booking redesign to production']

async function pasteCv(page: import('@playwright/test').Page) {
  await page.getByLabel('Job posting').fill(POSTING)
  await page.getByLabel('Paste your CV').fill(CV.join('\n'))
  await page.getByRole('button', { name: 'Split into bullets' }).click()
}

test('the header shows the signed-in email', async ({ page, account }) => {
  await expect(page.getByRole('link', { name: account.email })).toBeVisible()
})

test('a saved CV survives a reload and can be loaded again', async ({ page, account }) => {
  void account
  await pasteCv(page)
  await page.getByLabel('CV title').fill('Design CV')
  await page.getByRole('button', { name: 'Save CV' }).click()
  await page.reload()
  await page.getByLabel('Saved CVs').selectOption({ label: 'Design CV' })
  await expect(page.getByLabel('Bullet b1')).toHaveValue(CV[0])
})

test('a finished report is saved, keeps its overrides and can be deleted', async ({ page, account }) => {
  void account
  await mockStream(page, [...ROWS, DONE])
  await pasteCv(page)
  await page.getByRole('button', { name: 'Analyse' }).click()
  await page.getByRole('link', { name: 'Saved to My reports' }).click()

  await expect(rowFor(page, 'Figma')).toContainText(`b1: ${CV[0]}`)
  const row = rowFor(page, 'Usability testing')
  await row.getByText('Edit row').click()
  await row.getByLabel('Status').selectOption('covered')
  await row.getByLabel('Cited bullets').selectOption(['b3'])
  await expect(row).toContainText('Edited by you')
  await page.reload()
  await expect(rowFor(page, 'Usability testing')).toContainText('Edited by you')

  await page.getByRole('link', { name: 'My reports' }).click()
  await expect(page.getByText('2 covered')).toBeVisible()
  await page.getByRole('button', { name: 'Delete report' }).click()
  await expect(page.getByText('No reports yet. Run one from the analyser.')).toBeVisible()
})

test('another account cannot open the report', async ({ page, account, browser }) => {
  void account
  await mockStream(page, [...ROWS, DONE])
  await pasteCv(page)
  await page.getByRole('button', { name: 'Analyse' }).click()
  await page.getByRole('link', { name: 'Saved to My reports' }).click()
  const reportUrl = page.url()

  const other = await browser.newContext()
  const otherPage = await other.newPage()
  await signIn(otherPage)
  await otherPage.goto(reportUrl)
  await expect(otherPage.getByText('This report does not exist or is not yours.')).toBeVisible()
  await other.close()
})

test('deleting the account signs the visitor out', async ({ page, account }) => {
  void account
  await page.goto('/account')
  await page.getByLabel('Type DELETE to confirm').fill('DELETE')
  await page.getByRole('button', { name: 'Delete my account and data' }).click()
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
})
```

The "another account" test leaves one extra user behind; delete it in the test with the admin client if the leftover users bother anyone.

- [ ] **Step 3: Run**

Run: `pnpm e2e`
Expected: the phase 1 tests and these 5 pass. Fix components, not tests, unless a test names something outside the contracts.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Add signed-in end-to-end tests"
```

---

### Task 9: Production rollout

- [ ] **Step 1: Stop for Neelaka.** Ask them to confirm the prod project's keys are in Vercel (Production) and to approve applying the migration to prod.

- [ ] **Step 2: Apply the migration to prod**

```bash
pnpm dlx supabase link --project-ref <prod project ref from Neelaka>
pnpm dlx supabase db push
pnpm dlx supabase link --project-ref <dev project ref>
```

Re-link to dev afterwards so a later `db push` cannot land on prod by accident.

- [ ] **Step 3: Smoke test on production**

Signed out: the sample CV shows its example report, as in phase 1. Signed in with a real address: paste a CV, run a live report on your own key, find it under My reports, override a row, reload, delete the report, delete the account, confirm the same address can sign in again and sees nothing.

- [ ] **Step 4: Update the README**

Add the three Supabase environment variables to the "Run it" section, add `pnpm test:db` to "Checks", and add a short section on accounts: what is saved, the storage caps, and that signing in is optional.

- [ ] **Step 5: Commit**, then open the pull request when Neelaka says to.

```bash
git add -A
git commit -m "Document accounts setup"
```

## Spec coverage

| Spec section | Task |
| --- | --- |
| Decisions, data model, policies, caps | 2 |
| Header, login, confirm, account, privacy | 6 |
| Saved CVs, auto-saved reports, draft across sign-in, My reports, report page | 7 |
| Client state in TanStack Query | 5 |
| Security notes | 2 (policies, tests), 6 (service key, fixed redirect) |
| Testing | 2, 8 |
| Definition of done | 9 |
