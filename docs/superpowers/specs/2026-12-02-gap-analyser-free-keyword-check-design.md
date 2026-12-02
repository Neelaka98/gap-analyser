# Gap analyser: free keyword check for design and front-end roles

Date: 2 December 2026
Status: approved and implemented on branch free-keyword-check
Depends on: phases 1 to 3 merged
Comes before: the interface design pass, whose spec covers how this check looks

## Goal

Anyone can check a CV against a design or front-end posting for free, without an API key. The check runs in the browser, sends nothing anywhere, and says plainly what it cannot judge. Visitors with a key still get the full report, which covers any job.

## Decisions

- Without a key, the Analyse button (relabelled "Check my CV" in the design pass) runs the keyword check on any CV and posting. With a key, the full report runs as today and the keyword check is not shown.
- On the sample CV with a sample posting and no key, the keyword check runs, and a "See an example full report" button also shows the prewritten report that exists today, so visitors can see what a key adds.
- This release covers design and front-end postings, using the 56 rules of the career gap tagger (version 1, 14 November 2026) from the private CV-builder repo. Neelaka approves the rule list before it is copied into this public repo. Other professions are a separate later release, outlined at the end.
- The check is TypeScript running in the browser. No Python, no server route, no new dependency.
- Keyword checks are never saved, even for signed-in users. They take milliseconds to recompute. Full reports are saved as today.

## What the visitor sees

A heading "Keyword check", then:

1. A role line. The role is guessed from the posting and shown as "Checked as a designer role" or "Checked as a front-end role", with a control to switch between the two. If the guess finds neither, the visitor chooses designer, front-end or "something else" before the check shows. "Something else" shows: "The free check covers design and front-end roles for now. Add your Anthropic API key for a full report on any job."
2. A limits notice, always visible above the results: "This check looks for keywords. It cannot tell whether a bullet proves a skill, and it misses skills you describe in other words. Not found means the word is not in your CV, not that you lack the skill. Add your API key for a full report."
3. The skills table. One row per rule for the chosen role that matches the posting. Columns: skill; importance (required, preferred or mentioned); in your CV (found, with the ids and text of the bullets that match, or not found); share of postings for that role that ask for it, from the dashboard data ("70% of designer postings"), or blank when the dashboard has no share for that rule. Rows whose dashboard entry over-counts carry the dashboard's existing note. Order: not found before found, then required, preferred, mentioned, then the larger share first, then the label.
4. "Other terms in this posting": up to 15 terms the rules do not cover, each found or not found in the CV, with the matching bullet ids.

If the posting matches no rule for the chosen role, the table is replaced by "None of the skills this check knows appear in this posting." and the other terms still show.

Validation is the same as for the full report: the existing input limits apply, and the same field errors show.

## How it works

`lib/keywords.ts`, pure, no React or Next import:

- `RULES`: the tagger's 56 rules as `{ id, label, pattern, tracks }`, copied without changes to any pattern, with `KEYWORD_RULES_VERSION = 1`. A comment names the source file and says that a rule changes only together with the tagger, so the free check and the dashboard keep meaning the same thing.
- `detectTrack(posting)`: applies the tagger's title rule to the first three non-empty lines of the posting, front-end first, then designer, as the tagger does. Returns `'designer'`, `'frontend'` or `null`. The tagger's drop list (junior, intern and so on) is not applied: a junior designer still gets a check.
- Importance: the tagger's heading detector splits the posting into required, preferred and role-description parts. A rule is required if any match sits in a required part, else preferred if any sits in a preferred part, else mentioned. This is the same precedence the tagger uses.
- CV matching: a rule is found when its pattern matches at least one bullet's text. The row lists every matching bullet.
- Market share: the dashboard data labels some requirements differently from the tagger (10 of them, for example "Accessibility, WCAG" is "Accessibility" on the front-end track). A `DASHBOARD_LABEL` map gives the dashboard label per rule id and track where it differs; otherwise the rule label is used. A rule with no dashboard entry for that track has no share.
- Other terms: runs of capitalised words of three or more characters, so "Core Web Vitals" stays one term, minus runs at the start of a line (after any list marker) or straight after `.`, `!`, `?` or `:`, minus runs any rule matches, minus a short fixed stop list (months, days, and common capitalised filler such as "We", "You", "Our"). Deduplicated case-insensitively, in order of first appearance, at most 15. Found when the term matches a bullet as a whole word, ignoring case. Company and product names will still appear sometimes; this is accepted and not filtered further.
- `checkKeywords(posting, bullets, track)` returns `{ rows, otherTerms }`.

`components/KeywordTable.tsx` renders the role line, notice, table and other terms. The table is a real table with row and column headers, as the report and dashboard tables are. Found and not found carry an icon and words, never colour alone.

`components/Analyser.tsx`: with no key, the button runs `checkKeywords` locally and shows `KeywordTable`; `/api/analyse` is not called. The only no-key request to it is "See an example full report", which works as the sample run does today. The existing stale-inputs notice applies to the keyword check too. The API route is unchanged, so a request without a key for anything but the sample still returns `key_required`.

`app/privacy/page.tsx` gains one sentence: the free keyword check runs in your browser, and nothing from it is sent or stored.

## Testing

Vitest, in `lib/keywords.test.ts`:

- `detectTrack` on titled lines for both tracks, a title matching both (front-end wins), and a posting matching neither.
- Importance from headings: a match under a requirements heading, under a nice-to-have heading, in the role description, and a skill under two headings (required wins).
- Bullet matching returns every matching bullet id, and a rule matching only the posting is not found.
- Other terms: drops sentence-start words, stop-list words and rule-covered words; deduplicates; caps at 15; matches bullets case-insensitively as whole words only.
- Every requirement label in both tracks of the dashboard data is reached by exactly one rule through `DASHBOARD_LABEL`, so a renamed label fails the build.
- The sample CV against both sample postings: the expected rows, importance and bullet ids are written in the test after Neelaka checks them by reading the posting and CV.
- The patterns are the tagger's: a test lists each rule id with one phrase it must match, chosen when the rules are copied, so an accidental edit to a pattern fails.

Playwright:

- No key, own posting: the keyword check appears, the limits notice is shown, and no request reaches `/api/analyse`.
- Switching the role changes the rows.
- A posting matching neither role asks for a choice, and "something else" shows the message.
- Sample CV with a sample posting, no key: the keyword check shows, and "See an example full report" shows the example report with its existing label.
- With a key (the existing fake model stream), the full report runs and the keyword check is not shown.
- Axe finds no violations on the page with a keyword check showing.

## Out of scope

Saving keyword checks; the keyword check alongside a full report; region-specific shares; changes to the tagger's rules; visual styling and new copy for the button (the design pass); changes to the phase 4 protocol and consent text, which still ask every participant for a key because the citation check needs a full report (revisit when recruiting starts).

## Later release: any profession

Outlined here so this release does not block it; it gets its own spec. Replace the fixed rules with a public skills dictionary (ESCO skills with their alternative labels, plus O*NET tools and technologies) matched in the posting and the CV, and add phrases pulled from the posting's requirement sections for what the dictionary misses. Shares stay limited to design and front-end, the only roles with data. Before any dictionary data enters the repo, its licence terms are confirmed and the app credits the sources. The dictionary is loaded only when a check runs.

## Definition of done

The rule list approved by Neelaka and copied in; a visitor with no key gets a keyword check on any design or front-end posting, with nothing sent from the browser; the sample example report still reachable; privacy page updated; `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e` pass; reviewed in a pull request.
