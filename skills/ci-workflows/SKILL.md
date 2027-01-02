---
name: ci-workflows
description: Use before editing or diagnosing a GitHub Actions workflow, the e2e shards, the CI caches or the pull request size gate.
---

# CI workflows and the size gate

Moved word for word from `AGENTS.md`. Where this text says "this file", "above"
or "below", it means `AGENTS.md` and this skill together. The rules that bind
every pull request stayed in `AGENTS.md`.

## Pull request size gate

- **Do not say review cost grows faster than size; our data does not show
  it.** Measured 2026-12-09 on 81 trainer pull requests merged since the gate,
  those over 400 lines averaged 5.3 review threads against 1.1 for 251-400,
  and stayed open a median 64 hours against 28. Across 25 pull requests in
  this repository and the simulator with logged human review time, median
  minutes rose from 10 (251-400) to 30 (over 400), but minutes per 100 lines
  were 3.0 and 4.6, below the 11.6 of pull requests up to 250 lines. The
  samples are small, the minutes mostly agents' estimates, and local review rounds
  leave no threads.
- **The number is a property of a head, not of a pull request, and it moves
  in both directions.** Validating the gate against #814 measured 373 at its
  merge head and exactly the issue's 458 at `0aa6dea`, its eighth review
  round's head — the final commit cut 96 lines of comment blocks after the
  review loop had finished. A branch can therefore spend its whole review
  budget over the cap and merge under it. When quoting a size figure, quote
  the head it was measured at, the way a coverage number is quoted with the
  run that produced it.
- Parsing `git diff --numstat` has three traps and the script's tests pin
  all three: a binary row carries `-` for both counts and turns a total into
  `NaN` if parsed as a number; the default (non-`-z`) output quotes and
  escapes paths containing spaces or non-ASCII bytes, which no splitting
  recovers reliably; and with rename detection on, a record's path field is
  empty and the old and new paths follow as separate records. Use
  `--numstat -z` and attribute a rename to its new path.
- **A workflow whose check is required must not cancel a run on the current
  head.** This one sets `cancel-in-progress: false` for that reason: its
  `labeled`/`unlabeled` triggers do not change the head SHA, so cancelling a
  superseded run would leave a `CANCELLED` check-run for this job on the
  head a merge is waiting on — the #786 failure, which needed a push to
  clear. Here that would be perverse, because the label
  escape hatch exists precisely so a size exception costs no push. The main
  workflow keeps `cancel-in-progress: true` safely only because every
  cancellation there lands on a superseded SHA. Before enabling
  cancellation in any new workflow, ask which SHA a cancelled run's check
  lands on, not whether cancelling saves runner time.
- **Keep a reporting step from failing the gate.** The comment step is
  `continue-on-error: true` and the verdict comes from the measure step's
  `outcome`, so a transient GitHub API error cannot redden a check whose
  measurement passed. A `gh api --slurp` bug did exactly that during
  development, at a moment when red was independently expected, and only the
  job log distinguished the two. `outcome` rather than `conclusion` is what
  a `continue-on-error` step's real result is read from; `conclusion` is
  always `success` there.
- The gate blocks nothing until a human adds it to the repository's required
  status checks, which is a repository setting no workflow can declare. The
  context to add is the **job** name, `measure-pull-request-size`, not the
  workflow name `pull-request-size` — GitHub's required-checks list is keyed
  on job names, and picking the workflow name there silently requires a
  check that never reports. Until someone does that the gate is advisory,
  and a red run on it is still a run that has told you something.

## CI workflow notes

- Workflow: .github/workflows/npm-build-test-upload-artifact-and-deploy.yml.
- **A trigger type belongs in whichever workflow can afford it.** The size
  gate needs `labeled` and `unlabeled` so its label escape hatch works
  without a push, and it lives in
  `.github/workflows/pull-request-size.yml` for exactly that reason: adding
  those two types to the workflow below would rebuild the Docker image and
  republish the Pages preview every time anyone touched a label. Before
  extending the `types:` list here, price what the whole workflow costs on
  that event.
- **`build-and-test` is only an aggregator, and the required check.** It
  `needs` the gate jobs and fails unless each reports `success`. It runs on
  `always()`, never `!cancelled()`: a required check that is skipped counts
  as passing, so with `!cancelled()` cancelling the current head's run
  would leave it green with e2e never run. A run cancelled by a newer push then
  fails on the superseded SHA only, which nothing merges (the #786
  reasoning). Keeping that name is what lets the gate split into jobs
  without editing branch protection; a new gate job joins its `needs` and
  its result check, or it gates nothing.
- **The e2e shards do not run in the Dockerfile's image, only in its base.**
  Each shard is a job `container:` of the image the Dockerfile names on its
  `FROM` line, read from there by `e2e-image` because Dependabot's
  `playwright-sync` group bumps the Dockerfile and not the workflow.
  Screenshot baselines depend on that base image's browsers and fonts, so
  they render as before. Locally, `npm run docker:build-and-test-all` still
  runs the whole suite in the built image, in one run.
- **More shards, not more workers, when e2e grows.** Each runner has 4
  vCPUs, yet going from 2 to 4 workers per shard raised total test time
  1.8x (834 to 1,519 test-seconds) and moved the slowest shard only from
  2.5 to 2.3 minutes (runs 41054714255 and 41057248111, four shards each).
  That is one pair of runs, not a per-test or CPU profile, so it shows the
  trade did not pay rather than why. Extra shards each get their own runner
  and cost nothing on a public repository. #748's 60-second timeout and
  2-worker cap stay.
- **Shard weights are fitted, and they drift.** Playwright cuts shards as
  contiguous blocks of a project-ordered list, and `--shuffle` reorders only
  after that cut, so `PWTEST_SHARD_WEIGHTS` on the e2e step is the lever. Its
  values are relative weights fitted to per-test durations from blob reports
  (#949); Playwright scales them to the current test count. Changing a
  weight moves the boundaries, so it changes which tests a shard runs, not
  only how many. The list needs one weight per shard, so adding shards per
  the bullet above means re-fitting it or dropping it, or every shard exits
  with an error. Re-fit from fresh blob reports when the slowest shard drifts
  well past the average; dropping the variable only restores equal blocks.
- A pull request reads only its own Actions cache and its base branch's
  (main, for every pull request here), so `warm-docker-cache` builds the
  Docker image on every push to main. Without
  it each PR's first run built every layer and spent about three minutes
  exporting them. Its result gates nothing. `warm-e2e-npm-cache` does the
  same for the e2e shards' `~/.npm` (#953), and must keep the `e2e` job's
  container, `--user 1001`, path and key, or it saves an entry the shards
  cannot restore.
- **A warmed main entry survives only while something reads it.** The
  repository's Actions cache sat at 10.78 GB against its 10 GB limit on
  2026-10-31, about 9 GB of it Docker layers, so GitHub was already
  evicting least-recently-read entries: the oldest survivor had last been
  read about 30 hours earlier, well inside the documented 7-day idle
  expiry. Check `gh api repos/<owner>/<repo>/actions/cache/usage` before
  blaming a cold PR run on a broken key.
- **On #954 a pull request's Docker build reused only layers main also
  had.** Across seven `docker-gate` attempts on two PRs, the gha import
  never hit a layer the PR itself had exported, not even on a rerun of the
  same head with an identical build context, so `docker-gate` now exports
  no cache. That is an observed result, not a guarantee of the backend:
  BuildKit does read the PR's own cache scope, and why it missed was not
  established. Recheck it before relying on a PR's own export. Until then
  the copy order pays through main's layers, so a test layer stays cached
  on a PR only if every file copied before it matches main. Keep workflow,
  Markdown, skill and lint-config files out of the copies before
  `RUN npm test`; a docs-only PR then skips Jest and Storybook.
- **Running lint, Jest and Storybook coverage at once in one build did not
  pay.** #954 tried them as parallel Dockerfile stages on two CI runs. On
  the 4-vCPU runner, against nine serial runs, Jest took 73 and 96 s
  against 22-40 s, Storybook coverage 54 and 64 s against 16-28 s, and
  lint 80 s against 32-57 s. The parallel
  critical path therefore fell inside the 75-134 s the serial sequence
  took, so the overlap bought nothing measurable. Two runs are a small
  sample, and a runner with more cores could change the answer. One local
  attempt also failed in Storybook coverage with `cannot allocate memory`
  in a Docker Desktop VM limited to 4 GB.
- On main: installs deps from `.nvmrc`, builds app and Storybook, uploads Pages
  artifact, deploys to GitHub Pages. Pinned to
  `github.event_name == 'push'`, and `push` is main-only, so only a push to
  main ever deploys production.
- A scheduled workflow's execution clock is not the time it was scheduled
  for, and the gap can exceed the whole interval. GitHub delays scheduled
  runs under load, a queued job may reach a runner much later, and a re-run
  keeps `event_name` at `schedule` while its clock reads whenever a human
  clicked. Anything that dates work by `date` at run time therefore attributes
  it to the wrong period, silently. Derive the period from the run's
  `created_at` instead, which is unambiguous on a first attempt; refuse when
  `run_attempt` is above 1, since GitHub documents neither `created_at` nor
  `run_started_at` as preserved or reset across a re-run. Refusing beats
  guessing here, because a wrong period is invisible while a refusal is loud
  and recoverable. The export canary in `.github/workflows` carries the worked
  example, and four review rounds were spent finding the variants of this one
  bug, each hiding inside the fix for the last.
