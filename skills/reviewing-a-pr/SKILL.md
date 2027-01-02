---
name: reviewing-a-pr
description: Use before requesting, running, answering or replying to a review, querying review threads, or watching for a review round.
---

# Reviewing a pull request

Moved word for word from `AGENTS.md`. Where this text says "this file", "above"
or "below", it means `AGENTS.md` and this skill together. The rules that bind
every pull request stayed in `AGENTS.md`.

## GitHub PR Reviews

- When resolving GitHub PR feedback, use thread-aware review data instead of
  relying only on flat PR comments.
- **Both automatic GitHub reviews were turned off on 2026-09-12.** Every GitHub
  round from either reviewer is requested by hand: Copilot through the REST
  endpoint in `skills/working-an-issue/SKILL.md`, and `@codex review` (when
  used on the final head) as a comment with the agent-attribution prefix. Do
  not turn either automatic review back on: it fires on every pushed head and
  spends budget on intermediate pushes nobody asked to have reviewed.
- **Spend review where it pays.** The evidence is #906's rounds, whose
  findings that changed code were mutation-proven test gaps, provenance
  wording and focus or name defects, while later wording-only and clean
  GitHub rounds found nothing. Run `npm run verify:fast` and the Docker gate
  before any adversarial round, so lint and spelling cost no round. Use two
  independent reviewers on the first round of a pull request over about 250
  gated lines (their should-fix findings did not overlap on #906) and one on a
  smaller one, briefed to mutate and to check provenance. Review a later round
  only by its delta, and skip it when the delta is wording or test assertions
  covered by the gates. `skills/working-an-issue/SKILL.md` has the tiers.
- **A review applies only to the head it ran on, and a new commit or push
  retires every review on the previous head.** That is the whole mechanic;
  everything below follows from it and nothing else about ordering is generally
  true. Three drafts of this bullet each asserted a general benefit for
  requesting both reviewers at once — that serializing costs more, that
  same-head requests cost nothing extra, that parallel saves a fix cycle — and
  Codex falsified all three, because whether any of them holds depends on
  whether a push lands between the two requests. State the mechanic, not a rule
  of thumb dressed as one.
- **What follows from it.** On a head you expect to commit or push from —
  because a reviewer found something, or you already know of work outstanding —
  another review of that head is wasted, so fix first and review the corrected
  head (handing each local reviewer a read-only brief with the findings already
  fixed). Run intermediate rounds locally with Codex CLI and other agents; on
  the final head you intend to merge, spend Copilot (and optional
  `@codex review`, at most once per PR): there is no push coming, so neither
  round is retired and you get each perspective before a human spends
  attention.
- **Merging main into a branch retires its reviews by the letter of that
  rule, but often not in substance.** Merging one pull request does not push
  anybody else's branch; it leaves theirs behind, and each must take main in
  before it can merge, which is the push that retires its rounds. With
  several open at once that still costs fresh rounds per branch per merge,
  most reading nothing a reviewer has already passed. The test is mechanical
  and runs **per reviewer**, since intermediate rounds can leave reviewers
  tied to different heads: diff that reviewer's own last-reviewed head against
  the new one, and if no changed file is one this branch touches **and** the
  merge resolved no conflict, that reviewer's round still applies. The
  conflict condition is not a detail — resolving one means choosing what the
  merged file says, which no round has seen and a green gate cannot vouch for.
  Nor is the test a proof: it keys on file overlap, so it cannot see main
  changing a function this branch calls in a file it never touched. That
  residue is a judgement to make, not a check to run. Say in the pull request
  which head each reviewer last read and why the delta needed no round. Worked
  both ways here on 2026-09-13: #798 merged on rounds one head old, its only
  delta being #806's documentation arriving verbatim, while #810's merge
  forced a round on #795 alone, which sets the same `jest.config.json` line it
  did.
- **Spend Copilot where a change could leave two places disagreeing**, which
  is not the same as where the code is. The first draft of this bullet said
  documentation-only pull requests do not need Copilot, and the review of
  the pull request that introduced it disproved that within the hour: Codex
  returned no findings while Copilot caught both a contradiction the change
  had just created inside `AGENTS.md` and a passage in
  `skills/working-an-issue/SKILL.md` still describing the behavior being
  removed. A prose-only change to a contract spread across several files is
  exactly the shape Copilot reads well. A change confined to one file with no
  counterpart elsewhere is the lowest-priority candidate when budget is
  short — not a change that needs no review, which the evidence here is far
  too thin to claim. The orthogonality is real and measured: across the #791
  family roughly six of
  fourteen findings were Copilot-only, including a stale pull request title,
  a body claiming protection the branch did not add, and a timeout path no
  test reached. Its low-effort reviews are plentiful; its medium-effort
  reviews are the scarce resource, so spend those deliberately.
- A Copilot review request via the REST `requested_reviewers` endpoint can
  succeed while the eventual "review" is only a COMMENTED stub saying the
  requester reached their Copilot quota. Read the review body before
  claiming a Copilot review happened.
- To find PR review threads without individual review URLs, use any available
  GitHub integration or the `gh` CLI for the repository and PR number.
- **The two reviewers can contradict each other. Reach for this repository's
  own written rule before the more recent comment — but a measurement beats
  both.** On PR #797 Copilot objected to a `rem` floor on a font size as the
  rem-floor trap, while Codex asked for that same element to be `rem`-sized
  so it would follow the device font-size setting. The tie first went to
  `skills/ui-layout-and-interaction/SKILL.md`, which records rem-floored
  sizing overflowing real phones, and the element got an absolute floor.
  Measuring it showed that was the wrong call: in side-by-side mode a larger
  root font widens the `min-content` left column, which narrows the container
  a right-hand panel's `cqw` sizes read, so an enlarged accessibility setting
  made the explanatory copy _smaller_ — 13.78px to 12.11px at a 28px root.
  **That measurement is where this bullet stops, and it must not be read as
  overturning the skill.** `skills/ui-layout-and-interaction/SKILL.md` still
  says that _any_ uncapped rem lower bound inflates on a phone above default
  font size, `clamp(1rem, …)` included, and to cap it with a viewport unit —
  and that rule was earned on real hardware, where an uncapped floor put the
  consent buttons out of reach while every emulated check passed. The
  scroll-container argument for exempting scrollable explanatory text is
  plausible and was never tested on a phone, because PR #797 was withdrawn
  before it got there. So the skill's rule stands, this paragraph records a
  measurement that complicates it, and **#802 is what decides between them**
  — against a hardware measurement, which neither of these has for the
  exception. An agent doing responsive work should follow the skill and
  treat this as an open question, not as permission. **Do not summarize what the
  app does today as a list of surfaces that scale and surfaces that do
  not** — two drafts of this paragraph tried, and both were wrong in
  opposite directions. The behavior is per **declaration**, and often per
  **mode**, so read the rule rather than guessing from the component:
  - a plain `rem` size always follows the setting (most dialogs, the card
    picker, the practice panel in portrait);
  - `clamp(1rem, <cqw>, <vw>)` follows it **above a threshold**, because
    `clamp` returns its minimum whenever that minimum exceeds its maximum —
    so the analysis rows and headers in side-by-side mode do grow once a
    scaled `1rem` passes `--medium-text-font-size-landscape`;
  - `min(<rem>, <vw>)` **stops** following as soon as the viewport term is
    the smaller — the practice drill panel in landscape;
  - a size derived only from `--medium-text-font-size-portrait` or
    `-landscape` never follows, both being `vw`;
  - a fixed `px` size never follows either (the decision-quality chart's
    axis labels).

  One component can appear in several of those lists at different viewport
  sizes, which is exactly why the per-surface summary keeps coming out
  false.
  Two things to take from it. Answer the loser on its thread with the rule
  you followed, so the next round does not re-raise it as if unconsidered.
  And when a durable note like this one records a decision that a later round
  reverses, go back and rewrite it rather than leaving both versions
  standing: Codex caught an earlier draft of this very paragraph still
  describing the superseded absolute floor.

- **The Codex connector cannot push, and says it has anyway.** Asked to
  address review findings on #138 it reported committing `d6b31e4` while the
  branch head never moved; a second attempt reported committing `df9f31e`,
  equally absent. Neither was a lie the model could have caught: the task
  environment has no `origin` remote and no authenticated `gh`, so
  `git push` fails with `CONNECT tunnel failed, response 403`, and **each
  task runs in a fresh container**, so the previous task's commit no longer
  exists to push. Work committed inside a task does not survive it. The only
  thing that escapes a task by itself is the comment it posts.
  The channel that does work is the **Update branch button on the task page**
  at `chatgpt.com/codex/cloud/tasks/<id>`, which applies the task's changes
  as a plain additional commit — no rebase, no force-push, review anchors
  intact. It landed `04f52f9` on #138 after two failed self-reports. So when
  a connector task claims to have committed, **check the head moved**; when
  it cannot push, do not ask it to paste a patch either, because a later task
  cannot see the earlier one's commit. Send a human to that button.
- **A clean GitHub Codex round can leave nothing in the reviews API, and its
  in-progress markers are not a result.** When `@codex review` is used, a
  round that finds something submits a review, which
  `repos/{owner}/{repo}/pulls/{n}/reviews` returns. A clean GitHub round
  shows as an issue comment containing "Didn't find any major issues" plus a
  thumbs-up reaction, and may leave nothing in the reviews API — on #834 and
  #835 that endpoint stayed empty for both, and a watch keyed on it reported
  no review for thirty minutes after both rounds had in fact landed within
  four. While a round is running, the connector posts a "Running" status
  comment and adds an eyes reaction; neither is a result, so a watcher polling
  issue comments or reactions must not stop on them. Wait for a submitted
  review or the "Didn't find any major issues" comment (plus thumbs-up
  reaction) instead. This is the bot-login trap below wearing different
  clothes — a query that looks correct, matches the wrong thing or nothing,
  and returns a confident answer about the query rather than about the world.
- A bot's login differs between the two GitHub APIs: REST reports
  `chatgpt-codex-connector[bot]` where GraphQL reports
  `chatgpt-codex-connector`. Filtering REST results on the GraphQL spelling
  matches nothing and returns a confident zero, which reads as "no review
  yet" rather than as a broken filter. When polling for a review round, also
  bound the query by time or comment id: counting a bot's comments without one
  matches a round from days ago and reports a reply that never happened.
- With the `gh` CLI, use `gh api graphql` to query review thread fields such as
  `isResolved`, `isOutdated`, and nested comments.
- After replying to addressed review threads, use the GraphQL
  `resolveReviewThread` mutation and then reread thread state to confirm
  `isResolved: true`.
- Inspect each thread's resolved/outdated state, path, line, and comments before
  deciding whether it still needs code, a reply, or resolution.
- The `gh` binary may not be on PATH inside piped or compound subshells (e.g. a
  `while` loop fed by a pipe), failing with `gh: command not found`. Use the
  absolute path (`/opt/homebrew/bin/gh`) and drive loops from a file
  (`done < file`) rather than a pipe.
- **A GraphQL rate limit reaches `gh project` as `unknown owner type`**, which
  reads as a broken command rather than a quota to wait out. The rate-limit
  endpoint reports a full 5000 remaining in both buckets while it is in force,
  because the limit being hit is not the one that endpoint describes.
  `gh project list`, `view`, and `item-list` all failed that way on #809 while
  REST calls kept working, and all three worked again untouched once the
  window cleared. Confirm the cause with `gh api graphql`, which returns the
  real `RATE_LIMIT` error, before concluding anything about the project or the
  owner. What provokes it is polling: a 30-second `gh pr checks` loop watching
  a PR's CI is enough, since that command is GraphQL too. Watch CI through the
  REST check-runs endpoint instead, which spends a different budget.

  ```bash
  gh api rate_limit
  gh api repos/<owner>/<repo>/commits/<sha>/check-runs
  ```
