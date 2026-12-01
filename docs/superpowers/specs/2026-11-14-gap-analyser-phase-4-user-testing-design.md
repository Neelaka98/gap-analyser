# Gap analyser phase 4: test with five users and publish the findings

Date: 14 November 2026
Status: draft, awaiting review
Depends on: phases 1, 2 and 3 live on production

## Goal

Five people who are applying for design or front-end jobs use the app on their own CV and a posting they would apply to. What they do and say is recorded, the serious problems are fixed, and an honest account of the round is published in the public repo.

## Who does what

Neelaka recruits, runs every session and takes the notes. Claude writes the protocol, consent text and notes form beforehand, and afterwards turns the notes into the findings document and the fixes. Claude never writes a finding, a number or a quote that is not in the session notes. If fewer than five sessions happen, the findings say how many did.

## Decisions

- Five participants plus one pilot. The pilot tests the protocol and is not counted.
- Participants are currently applying, or applied in the last six months, for design or front-end roles: at least two from each side. At most one has seen the app before. None has seen this repo's code.
- Participants bring their own Anthropic API key with credit on it, because live reports run on the visitor's key (decided 1 December 2026). Recruiting screens for this, and the findings state it as a limit, since it leaves out job seekers who would not set up a key. The key is copied before the session starts so it is never shown on a shared or recorded screen; the app's key field masks what is typed. Nobody but the participant handles the key.
- Sessions are moderated, 40 minutes, on a video call with screen sharing or in person. One participant per session.
- Participants think aloud. The moderator does not help unless the participant is stuck for a full minute, and writes down every time help was given.
- Recording is optional and needs a yes on the consent form. Notes are taken either way.
- Raw notes, recordings and consent replies are private. They live in `user-testing/` in CV-builder, which must stay a private repo, and are never copied into the public one. Participants appear in public as P1 to P5 with a role and an experience band only.
- A participant's CV and posting are never saved by Neelaka or committed anywhere. The participant signs in with their own email, and is offered account deletion at the end of the session.
- Whether participants are thanked with a gift or payment is Neelaka's call. If they are, the findings say so.

## Session outline

| Minutes | Part |
| --- | --- |
| 0 to 5 | Welcome, consent check, two background questions |
| 5 to 30 | Seven tasks, thinking aloud |
| 30 to 35 | Citation check on the participant's own report |
| 35 to 40 | Ten-item System Usability Scale, three closing questions |

Tasks, each with what counts as success:

1. Without signing in, find out what the app does and run it once on the sample CV. Success: a report is on screen.
2. Sign in and get your own CV into the app. Success: at least three of their own bullets are listed and the participant says the list looks right.
3. Fix anything the app got wrong when it split your CV. Success: the participant edits, deletes or adds a bullet, or says nothing needs fixing after looking.
4. Check your CV against the posting you brought. Success: a finished report on their CV. The task does not mention the API key: whether the participant finds where it goes is part of what is observed.
5. Find one row you disagree with and correct it. Success: an override is saved, or the participant says they agree with every row after reading them.
6. Change one bullet in your CV to close a gap, then get an updated report. Success: a regenerated report.
7. Find out what the most common requirements are for your kind of role in your region. Success: the participant reads out asks from the dashboard for their track and region.

Each task is scored as done unaided, done with help, or not done, with the time taken.

Failure states are observed when they happen and not staged, with one exception: in person, the moderator turns the network off during task 6 to see what the participant makes of the interruption notice. Remote sessions skip this, and the findings say which sessions covered it.

## Citation check

This is the one measurement that only a CV's owner can make. For the first ten rows of the participant's own report that cite a bullet, the participant answers: does this bullet support this row? Yes, partly or no. For up to five rows marked missing: is this really absent from your CV? Yes, or no with the bullet that covers it.

The findings report the counts as they are (for example "41 of 47 citations judged yes"), per participant and in total, with no percentage rounding beyond whole numbers.

## Measures

Task outcomes and times; number of times help was given; citation check counts; System Usability Scale score per participant; problems observed, each with the sessions it appeared in; quotes the participant agreed could be published.

With five people the usability score is a rough signal, and the findings say so next to the number. No averages are presented as if they were statistics; scores are listed per participant with the median.

## Severity and what gets fixed

- Blocker: a participant could not complete a task.
- Major: a participant needed help, or believed something wrong about their CV or the posting because of the app.
- Minor: friction or confusion that did not stop or mislead them.

Every blocker is fixed. Every major seen in two or more sessions is fixed. Everything else is listed in the findings as not fixed, with the reason. Each fix is its own issue and pull request, and the findings link to both.

## What is published

`docs/user-testing/` in the public repo holds the protocol, the consent text, and `findings.md`. The README and the app's footer link to the findings.

`findings.md` has these sections: summary of what was learned; method; participants (P1 to P5, role, experience band, whether they had seen the app); task results as a table; citation check results; usability scores; problems found, ordered by severity, each with sessions seen, status and links; what changed as a result; what was not tested; limits of the round. The limits section always states that the participants were recruited by the author and may be kinder than strangers, that five people cannot show how common a problem is, that each person tested one posting, and that every participant already had an Anthropic API key.

Each participant sees the passages about them before publication and can ask for changes or removal.

## Definition of done

Five sessions held (or the real number stated), every blocker and repeated major fixed and merged, `findings.md` approved by Neelaka and published, links live in the README and footer.

## Open items for Neelaka

- Recruit five participants and a pilot, each with their own Anthropic API key.
- Decide on recording, in person or remote, and any thank-you.
- Confirm CV-builder's GitHub repo is private before raw notes are committed to it.
