# Gap analyser phase 4 (user testing) implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Run five moderated sessions with real job seekers, fix the serious problems they hit, and publish an honest findings document in the public repo.

**Architecture:** Mostly not code. Three documents are prepared before the sessions (protocol, consent text, notes form). Neelaka runs the sessions and fills in one private notes file per participant. Findings are written only from those files, fixes go through normal pull requests, and the findings are published after each participant has seen their part.

**Tech stack:** Markdown. Fixes use the existing app stack and tests.

**Spec:** `docs/superpowers/specs/2026-11-14-gap-analyser-phase-4-user-testing-design.md`

## Global constraints

- Public repo: `/Users/neelakaganegoda/Development/gap-analyser`. Private repo: `/Users/neelakaganegoda/Development/CV-builder`.
- Raw notes, recordings and consent replies exist only under `CV-builder/user-testing/`. Nothing from that folder is copied to the public repo except through the findings document, anonymised.
- No finding, number or quote is written unless it is in a notes file. If something is unclear in the notes, ask Neelaka; do not fill the gap.
- Participants are P1 to P5 in public, with role and experience band only: no name, employer, country, posting title or CV content.
- Sending messages to participants is Neelaka's action. Claude drafts; Neelaka sends.
- Copy rules: no em dash, sentence case headings, straight quotes, plain words.
- Tasks 3 and 4 cannot start until Neelaka says the sessions are done.

## File map

| Repo | File | Responsibility |
| --- | --- | --- |
| gap-analyser | `docs/user-testing/protocol.md` | What the moderator says and does |
| gap-analyser | `docs/user-testing/consent.md` | What participants agree to |
| gap-analyser | `docs/user-testing/findings.md` | The published result (written in task 6) |
| CV-builder | `user-testing/notes-form.md` | The form copied for each session |
| CV-builder | `user-testing/notes/pilot.md`, `P1.md` to `P5.md` | Filled-in notes, private |

---

### Task 1: Protocol, consent text and notes form

**Files:**
- Create: `docs/user-testing/protocol.md`, `docs/user-testing/consent.md` (gap-analyser); `user-testing/notes-form.md` (CV-builder)

- [ ] **Step 1: Confirm CV-builder is private**

Ask Neelaka to open the repo's page on GitHub and confirm it says Private. If it is public, stop: raw notes must not be committed there, and Neelaka decides where they live instead.

- [ ] **Step 2: Write `docs/user-testing/consent.md`**

```markdown
# Taking part in a usability session for Gap analyser

Thank you for helping. This page says what the session involves and what happens to what you share.

## What you will do

For about 40 minutes you will use a web app that compares a CV with a job posting, while saying what you are thinking. I am testing the app, not you. There are no wrong answers, and anything that confuses you is a problem with the app.

Please bring the text of your CV, one job posting you would consider applying to, and your own Anthropic API key with some credit on it. The app runs reports on your key, so each report is billed to your Anthropic account. Copy the key before the session starts, so it is not on screen while you share it.

## What is recorded

I take written notes during the session. With your permission I also record the screen and audio, only so I can check my notes. Recordings are deleted once the findings are published.

## What happens to your CV and posting

You paste them into the app yourself, signed in with your own email. The app stores them in your account and sends the text to Anthropic, with your key, to produce the report. The app never stores your key. I do not copy or keep your CV, the posting or your key. At the end I will show you how to delete your account, which removes everything at once.

## What is published

I will publish a summary of what I learned from all the sessions in the project's public repository. You will appear as a number (for example P3) with your kind of role and a broad experience band, such as "front-end developer, 3 to 5 years". Your name, employer, CV content and the posting will not appear. I may quote something you said, word for word, only if you agree below. You will see the passages about you before they are published and can ask me to change or remove them.

## Your choices

You can stop at any time, skip any task, and withdraw afterwards by telling me. If you withdraw before publication, your notes are deleted and nothing from your session is used.

Please reply with your answers:

1. I agree to take part. (yes or no)
2. I agree to the session being recorded. (yes or no)
3. I agree to short quotes of what I say being published without my name. (yes or no)
```

- [ ] **Step 3: Write `docs/user-testing/protocol.md`**

```markdown
# Usability session protocol

One participant, one moderator, 40 minutes. The participant shares their screen and thinks aloud.

## Before the session

- The participant has replied to the consent text. Check their three answers.
- They have their CV text and one posting ready to paste, and their Anthropic API key already copied. If they have no key, do not lend one: reschedule or count the session as not held.
- Open the production URL in a private window to confirm it is up.
- Copy the notes form to a new file named for the participant number.
- If recording was agreed, start it after saying so.

## Rules for the moderator

- Read each task exactly as written. Do not explain the interface.
- If the participant goes quiet, say "What are you thinking?" and nothing more.
- If they ask how to do something, say "What would you try?"
- Help only after a full minute stuck, with the smallest hint that works, and write down that you helped and what you said.
- Do not defend the app, and do not react to praise or criticism beyond "thank you".
- Write what they do and say, in their words. Leave interpretation for later.

## Welcome (5 minutes)

Say: "Thanks for doing this. I am testing a web app, not you. Please say what you are thinking as you go, including when something is unclear or annoying. I did not design it to be clever, so you will not hurt my feelings. You can stop at any time."

Ask:
1. What kind of roles are you applying for, and roughly how many years have you worked in that field?
2. When you see a posting you like, how do you decide today whether your CV fits it?

## Tasks (25 minutes)

Note the start and end time of each task.

1. "This is the app. Without signing in, find out what it does and try it once."
2. "Now sign in, and get your own CV into the app."
3. "Look at how the app has listed your CV. Fix anything it got wrong."
4. "Check your CV against the posting you brought."
5. "Read the report. Find one row you disagree with and correct it. If you agree with all of them, say so."
6. "Change one bullet in your CV to close one of the gaps, then get an updated report."
   In person only: turn the network off just after they start the new report, watch what they make of the message, then turn it back on and let them retry.
7. "Find out what the most common requirements are for your kind of role in your region."

## Citation check (5 minutes)

Go back to the report from task 4 or 6.

For each of the first ten rows that cite a CV bullet, ask: "Does this bullet support this row?" Record yes, partly or no.

For up to five rows marked missing, ask: "Is this really absent from your CV?" Record yes, or no and which bullet covers it.

## Questionnaire and close (5 minutes)

Read each statement and record a number from 1 (strongly disagree) to 5 (strongly agree).

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

Then ask:
1. What was the most useful thing the report told you, if anything?
2. What would stop you using this before your next application?
3. Was there a moment where you did not trust what it said? What happened?

Offer to delete their account now and show them where the button is. Thank them.

## After the session

Within an hour, read the notes through and fill in anything abbreviated while it is fresh. Mark each problem you saw with the task number. Do not rate severity yet.
```

The ten statements are the standard System Usability Scale (Brooke, 1986), used as published.

- [ ] **Step 4: Write `user-testing/notes-form.md` in CV-builder**

```markdown
# Session notes

Participant number:
Date:
In person or remote:
Recorded (yes or no):
Quotes may be published (yes or no):
Role they are applying for:
Years in the field (under 2, 2 to 5, 6 to 10, over 10):
Seen the app before (yes or no):
Found where the API key goes without help (yes or no):

## Background

How they judge fit today:

## Tasks

| Task | Start | End | Outcome (unaided, helped, not done) | Help given, in my words |
| --- | --- | --- | --- | --- |
| 1 Try the sample |  |  |  |  |
| 2 Sign in, own CV |  |  |  |  |
| 3 Fix the split |  |  |  |  |
| 4 Run the report |  |  |  |  |
| 5 Correct a row |  |  |  |  |
| 6 Edit and regenerate |  |  |  |  |
| 7 Dashboard |  |  |  |  |

Network turned off in task 6 (yes or no):

## What they did and said

One line per observation, with the task number first. Their words in quotation marks.

## Citation check

Cited rows asked about:
Yes:
Partly:
No:

Missing rows asked about:
Really absent:
Not absent (and the bullet that covers it, by id only):

## Questionnaire

Answers to statements 1 to 10, in order:

## Closing answers

Most useful thing:
What would stop them:
A moment they did not trust it:

## Account deleted at the end (yes, no, kept by choice):
```

This file is a form with blanks on purpose: Neelaka fills in one copy per session.

- [ ] **Step 5: Stop for Neelaka**

Ask Neelaka to read all three documents and change anything that does not sound like them, since they will be saying it. Commit only after they approve.

- [ ] **Step 6: Commit**

In gap-analyser:

```bash
git add docs/user-testing/protocol.md docs/user-testing/consent.md
git commit -m "Add the usability session protocol and consent text"
```

In CV-builder, when Neelaka says to commit there:

```bash
git add user-testing/notes-form.md
git commit -m "Add the usability session notes form"
```

---

### Task 2: Recruit and pilot (Neelaka)

- [ ] **Step 1: Draft the invitation**

Draft one short message for Neelaka to send, covering: what the app does in one sentence, 40 minutes, what to bring, that the consent page follows, and a request for two or three times that suit. Neelaka edits and sends it. Do not send anything.

- [ ] **Step 2: Check the mix**

Before sessions are booked, check with Neelaka that the five include at least two people applying for design roles and two for front-end roles, and at most one who has seen the app.

- [ ] **Step 3: Run the pilot**

Neelaka runs one full session with a sixth person and fills in `user-testing/notes/pilot.md`.

- [ ] **Step 4: Fix the protocol, not the app**

Read the pilot notes with Neelaka. Change the protocol where a task was misunderstood or the session ran over 40 minutes. If the pilot hit a blocker in the app (a task nobody could finish), fix that through a normal pull request before the real sessions, and note in the findings that it was found in the pilot. Commit the protocol changes.

---

### Task 3: Run the five sessions (Neelaka)

- [ ] **Step 1: For each participant**

Follow `docs/user-testing/protocol.md`. One notes file each: `user-testing/notes/P1.md` to `P5.md`.

- [ ] **Step 2: Do not change the app between sessions**

Unless a blocker makes the remaining sessions pointless. If the app does change mid-round, write the date and the change at the top of every later notes file, so the findings can say which sessions saw which version.

- [ ] **Step 3: Tell Claude when the sessions are done**

Say how many were completed. That number is the one the findings report.

---

### Task 4: Synthesis

**Files:**
- Read: `CV-builder/user-testing/notes/P*.md`
- Create: `CV-builder/user-testing/synthesis.md` (private working file)

- [ ] **Step 1: Check every notes file is complete**

Run: `grep -c "" user-testing/notes/P*.md` and read each file in full. List, for Neelaka, every blank field that the findings need (task outcomes, citation counts, the ten questionnaire answers, the publish-quotes answer). Wait for the answers; "not recorded" is an acceptable answer and is reported as such.

- [ ] **Step 2: Compute the usability scores without doing arithmetic by hand**

For each participant, with their ten answers in order:

```bash
python3 -c "import sys; a=[int(x) for x in sys.argv[1:]]; assert len(a)==10 and all(1<=x<=5 for x in a); print(sum((x-1) if i%2==0 else (5-x) for i,x in enumerate(a))*2.5)" 4 2 4 1 4 2 5 1 4 2
```

Expected for the example answers above: `82.5`. Check the command first with `3 3 3 3 3 3 3 3 3 3` (prints `50.0`) and `5 1 5 1 5 1 5 1 5 1` (prints `100.0`). Record each participant's score and the median in `synthesis.md`.

- [ ] **Step 3: Add up the citation check**

```bash
python3 -c "import sys; rows=[tuple(map(int,r.split(','))) for r in sys.argv[1:]]; print('asked',sum(r[0] for r in rows),'yes',sum(r[1] for r in rows),'partly',sum(r[2] for r in rows),'no',sum(r[3] for r in rows))" 10,8,1,1 9,9,0,0
```

One argument per participant in the form `asked,yes,partly,no`, taken from their notes file. The example prints `asked 19 yes 17 partly 1 no 1`. Do the same for the missing rows with `asked,absent,not_absent,0`.

- [ ] **Step 4: List the problems**

In `synthesis.md`, write one entry per distinct problem: a one-sentence description of what happened, the task, the participants who hit it (by number), the exact line from each notes file that shows it, and a proposed severity using the spec's definitions. Merge two observations into one problem only when the cause is the same.

- [ ] **Step 5: Agree severity and the fix list with Neelaka**

Show Neelaka the list. They confirm or change each severity. The fix list is then mechanical: every blocker, and every major seen in two or more sessions. Everything else gets a one-sentence reason for not fixing now.

---

### Task 5: Fix what the rule says to fix

- [ ] **Step 1: One issue per fix**

For each problem on the fix list, draft a GitHub issue for Neelaka to open (or open it when they say to): what the participant was trying to do, what happened, how many of the five hit it. No participant numbers that could be tied to a person beyond "P2, P4", and no CV content.

- [ ] **Step 2: Fix each one test-first**

For each issue: write a failing Playwright or Vitest test that reproduces what the participant met, make it pass with the smallest change, run `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e`, and commit with a message that names the issue. One pull request per issue, opened when Neelaka says to.

- [ ] **Step 3: Record what changed**

In `synthesis.md`, add the pull request link and a one-sentence description of the change beside each fixed problem.

---

### Task 6: Write, check and publish the findings

**Files:**
- Create: `docs/user-testing/findings.md` (gap-analyser)
- Modify: `README.md`, `app/layout.tsx` (footer link)

- [ ] **Step 1: Write `findings.md` from `synthesis.md` only**

Sections, in this order, each written as plain prose or a table:

1. What I learned: three to six sentences, each traceable to a problem or a measure below.
2. Method: the dates, how many sessions, in person or remote, session length, that the moderator built the app, a link to the protocol.
3. Participants: a table of number, role applied for, experience band, seen the app before.
4. Task results: a table with one row per task and one column per participant, each cell "unaided", "helped" or "not done", and a last column with the count unaided.
5. Do the citations hold up: the totals from task 4 step 3 as sentences with the raw counts, then the per-participant counts in a table.
6. Usability scores: each participant's score and the median, followed by the sentence "With five people this is a rough signal and not a measurement of the app."
7. Problems found: ordered blocker, major, minor. Each has what happened, how many of the five met it, severity, and either "Fixed in" with the issue and pull request links or "Not fixed" with the reason.
8. What changed: a short list of the merged fixes.
9. What was not tested: at least mobile screens, screen reader use, non-English CVs, the interruption notice in remote sessions if it was skipped, and anything else the round did not cover.
10. Limits: participants were recruited by the author and may be kinder than strangers; five people cannot show how common a problem is; each person tested one posting; every participant already had an Anthropic API key; the moderator built the app.

Quotes appear only from participants who answered yes to publishing quotes, word for word from the notes, attributed by number.

- [ ] **Step 2: Check every number against its source**

For each number in `findings.md`, find it in `synthesis.md` or a notes file. Run:

```bash
grep -n "[0-9]" docs/user-testing/findings.md
```

and tick each line off. Search for leaked details:

```bash
grep -n -i -f <(printf '%s\n' "<each participant's first name>" "<each employer named in the notes>") docs/user-testing/findings.md
```

Expected: no output. Build the pattern list from the notes files; do not write those names anywhere else.

- [ ] **Step 3: Participant review**

Draft, for Neelaka to send to each participant, the passages that concern them (their table rows, their problems, their quotes) with the question "Is this fair, and may I publish it?" Apply every change or removal they ask for. Wait for all replies, or for Neelaka to say a participant has not answered after a reasonable time, in which case their quotes are removed and their rows stay anonymised.

- [ ] **Step 4: Link it**

In `README.md`, add under the design link:

```markdown
## User testing

Five people tested the app on their own CVs. Read [what was found and what changed](docs/user-testing/findings.md).
```

Change "Five" to the real number if it differs. In `app/layout.tsx`, add a footer link with the text "User testing findings" pointing at the file's URL on GitHub.

- [ ] **Step 5: Stop for Neelaka**

Neelaka reads the whole of `findings.md` and approves it. Publishing is theirs to authorise.

- [ ] **Step 6: Verify, commit, pull request**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm e2e`
Expected: all exit 0.

```bash
git add docs/user-testing/findings.md README.md app/layout.tsx
git commit -m "Publish the user testing findings"
```

Open the pull request when Neelaka says to.

- [ ] **Step 7: Clean up**

Remind Neelaka to delete the recordings, and to check that each participant who asked for deletion no longer has an account. The raw notes stay in the private repo unless a participant asks for theirs to be removed.

## Spec coverage

| Spec section | Task |
| --- | --- |
| Who does what, decisions | Global constraints, 1, 2, 3 |
| Session outline, tasks, citation check, questionnaire | 1 (protocol) |
| Measures | 1 (notes form), 4 |
| Severity and what gets fixed | 4 step 5, 5 |
| What is published, participant review | 6 |
| Definition of done | 6 |
