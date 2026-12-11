---
name: pages-preview
description: Use before changing the Pages workflows, the PR preview deploy, the `pages-content` branch, or `scripts/pagesContentMerge.mjs` — covers preview eligibility, the shared deployed tree, the two Pages environments, and the guard that keeps production from being wiped.
compatibility: Requires the gh CLI for PR and workflow inspection.
---

# PR preview deploys (issue #153)

**Description:** How per-PR previews are published to GitHub Pages, why the
production site and the previews share one deployed tree, and what keeps a
bad publish from taking production down. The branch-ordering, push-timing,
and deploy-rerun rules that any PR can trip live in "CI workflow notes" in
`AGENTS.md`.

**Learnings:**

- Every eligible open PR auto-publishes to
  `https://markafitzgerald1.github.io/cribbage-trainer/pr/<number>/`, kept
  current as the PR head moves and removed when the PR closes
  (`.github/workflows/pages-preview-cleanup.yml`, triggered by
  `pull_request: closed`, kept in its own file so editing cleanup logic can
  never perturb the production-critical jobs' `on:`/`if:` conditions).
  "Eligible" means same-repository and not authored by `dependabot[bot]`.
  Feature-branch CI and preview run on `pull_request` — `opened`,
  `reopened`, and `synchronize`. `push` triggers the workflow only for
  `main` (the production deploy). Opening (or reopening) the PR publishes
  the first preview and runs the first CI directly; `synchronize` handles
  every later push to the PR head. `resolve-preview-pr` reads the PR
  straight from the event payload and rejects a cross-repository or
  Dependabot PR before any deploy step; a fork `pull_request` run also gets
  a read-only token with no secrets, so the publish path is doubly
  unreachable from a fork.
- The push-timing rules these triggers imply bind every PR, not just Pages
  work, so they live in "CI workflow notes" in `AGENTS.md`: opening the PR
  runs its first CI and publishes its first preview, and pushing a new
  commit to a PR cancels its in-flight run (concurrency, `cancel-in-progress`)
  — so don't push while waiting on a run you need.
- The `pages-content` branch is a git-based **cache**, not the Pages
  publishing source (Pages settings stay `build_type: workflow`). It is
  fetched-or-created, mutated, and force-pushed as a single amended commit
  by every publish (`.github/actions/publish-pages-content`), so its history
  never grows — don't "clean up" this branch or its lack of history; that is
  intentional, and a repository ruleset ("Protect pages-content from
  deletion") blocks deleting it. It holds the production site root plus one `pr/<number>/`
  directory per currently-open preview; the merge/replace/remove logic lives
  in `scripts/pagesContentMerge.mjs` (tested via `node --test`, not Jest, so
  it stays outside `src/**` and the 100% Jest coverage threshold).
- A publish must stop when it cannot read shared state. A failed fetch could
  fall through to an empty store, and a failed open-PR listing read as "none";
  either would have let a production deploy remove every preview.
  `scripts/pagesWorkflows.test.mjs` runs both steps' real scripts against
  stubbed `git` and `gh`.
- Every publish deploys the **whole** merged tree, so a `pages-content`
  checkout lacking a root `index.html` must never reach `deploy-pages`: the
  very first preview publish did exactly that (the branch bootstraps empty
  and production had never been seeded through this pipeline) and took the
  production site down. The composite action now runs
  `pagesContentMerge.mjs assert-deployable` before deploying, `applyProd`
  preserves the checkout's `.git` worktree pointer (deleting it breaks the
  commit-and-push step), and the cleanup workflow no-ops when the branch
  does not exist. If the guard ever fires, seed production first (deploy
  `main` through the new workflow, or apply the `prod` mutation to the
  branch manually).
- By default a GitHub Actions concurrency group holds one running job plus
  **one** waiting job; a newer arrival cancels the older waiting one ("higher
  priority waiting request"), even with `cancel-in-progress: false`. A
  cancelled job is not a failed check, so the PR looked green while
  `/pr/<n>/` returned 404 (#1070), and a close cleanup once cancelled a
  merge's production deploy (#656). Every job in `pages-deploy` therefore sets
  `queue: max`, which keeps up to 100 waiting, first in first out.
  `scripts/pagesWorkflows.test.mjs` fails if a publishing job lacks it. One
  arrival without it still cancels every waiting job (measured on #1070), so
  never rerun a run whose workflow predates the setting.
  `actionlint` does not know the key, so `lint:actionlint` ignores that one
  message; drop the ignore once a pinned release accepts `queue`.
- Cleanup still skips merged PRs, and the production publish prunes previews
  for non-open PRs (`pagesContentMerge.mjs prune`). Because that prune is
  destructive, its open-PR allowlist must use a paginated API query; a finite
  `gh pr list --limit` can omit a still-open PR and delete its preview.
- Bot logins are spelled differently per GitHub API surface: Dependabot is
  `app/dependabot` in `gh` CLI/GraphQL author fields but `dependabot[bot]`
  in REST/webhook event payloads. Never compare a single literal — the
  preview-eligibility check matched only the latter and silently published
  a preview for a Dependabot PR.
- **The preview link reaches the PR as a comment, not only as the
  environment URL.** `deploy-preview` sets the `github-pages-preview`
  environment URL, but GitHub shows that only as "View deployment" deep in
  the timeline, and its Android app shows it poorly or not at all. So
  `comment-preview-link` posts one comment with both preview links and the
  head SHA it was built from, and each later deploy normally edits it in
  place; the exceptions are the skips described below. It finds
  the comment by a hidden `<!-- pages-preview-link -->` marker **and** the
  REST author `github-actions[bot]`, because the token's write permission
  could otherwise edit a human's comment that quoted the marker. It is a job
  of its own so `pull-requests: write` is never granted to a job that runs
  `npm clean-install`. It describes what its own run deployed, so it writes
  only in the attempt that deployed: `deploy-preview` outputs
  `deployed-attempt`, and the job's `if:` compares it with
  `github.run_attempt`. A job-only rerun keeps the earlier attempt's event
  and `needs` outputs, so without that guard, rerunning an older run's
  comment job relabeled a newer deploy as the older head, with a fresh
  timestamp (found by Codex on #996). It deliberately does not compare
  against the PR's live head: a rerun of an older run that redeploys really
  does make the preview that older head, so the comment should say so. It
  re-reads the PR's state just before writing and skips a closed PR, which
  narrows the closed-PR window to one API call rather than closing it. The
  cost of the attempt guard: "Re-run failed jobs" after only the comment job
  failed reruns it alone, and it then skips. Re-run all jobs, or push.
- There are deliberately **two** GitHub Pages environments: `github-pages`
  (production) has a branch policy restricting it to `main` — reusing it for
  previews would silently hang every preview job before any step runs.
  Preview jobs target the separate, unprotected `github-pages-preview`
  environment instead, which Actions auto-creates on first use.
- `vite.config.mjs`'s `base` reads `PAGES_BASE_PATH` (falling back to
  `/cribbage-trainer`); preview builds set it to `/cribbage-trainer/pr/<n>`.
  Production installs the pinned pegging shards before building a fresh
  `dist/`. Preview builds hash the deployed `shards.json` at the versioned
  production URL. A match lets them use that same-origin path with no extra
  shard files in the shared tree. Otherwise the preview installs its pinned
  copy, adding about 33 MB to the site. The `pr` merge command checks the
  pinned index and every listed shard at the loader's chosen path in the
  merged checkout before the action pushes or uploads it. A failed production
  deploy can leave the live index matching the pin while the checkout already
  contains a new version. The preview fails in that case if it chose the shared
  path. An older preview that reused production's shards can lose access when
  production changes versions. Rebuilding the preview installs its own copy
  if the live index no longer matches.
- Build Storybook after the app because the app build clears `dist/`.
  Storybook writes to `dist/storybook/` and its Vite builder uses `./` for
  asset URLs, so the same build command works at both `storybook/` and
  `pr/<number>/storybook/`. Leave `PAGES_BASE_PATH` on the app build step.
  For a local check, serve the built tree under the full Pages path and
  load both the manager and a story iframe to exercise the lazy assets.
  Preview replacement and close cleanup operate on the entire PR directory,
  including Storybook.
- **A preview's `localStorage` is keyed by that preview's base path, so a
  console snippet in a testing plan has to pin itself to the preview being
  reviewed.** `discardTallyKey` is `DISCARD_TALLY_KEY_PREFIX` — the literal
  `discardTally` — concatenated with Vite's `BASE_URL`, and because
  `PAGES_BASE_PATH` carries no trailing slash, PR 840's preview key is
  `discardTally/cribbage-trainer/pr/840` beside production's
  `discardTally/cribbage-trainer/`. Two ways such a snippet fails, both
  measured against the live #840 preview rather than reasoned about: a
  guessed prefix matches nothing and returns `null` — that plan shipped
  `cribbage-trainer-discard-tally`, a key this app has never written — and
  `Object.keys(localStorage).find(...)` on even the correct prefix returns
  whichever key enumeration happens to yield first, which with production's
  tally also in storage was **production's**, at a different `version`,
  reported as though it were the preview's. Key order is not insertion
  order. Select the longest stored base that prefixes the current path:

  ```js
  JSON.parse(
    localStorage.getItem(
      Object.keys(localStorage)
        .filter(
          (key) =>
            key.startsWith("discardTally") &&
            location.pathname.startsWith(key.slice("discardTally".length)),
        )
        .sort((first, second) => second.length - first.length)[0],
    ),
  );
  ```

  Run any such snippet against a real preview before publishing it. Both
  failures above return a plausible answer instead of an error, so a
  reviewer following the plan cannot tell a broken feature from a broken
  instruction.

- **`actions/deploy-pages` can miss an artifact uploaded a second earlier.**
  It lists the run's artifacts once, through the Actions results service,
  and takes no artifact ID. On #986 it found every artifact in the run but
  the Pages one, finalized one second before, and failed twice (runs
  45718721667 and 45721427004). The publish action therefore waits until
  the REST API lists the exact uploaded ID, then deploys, then retries the
  deploy once if it still fails without having created a deployment. The
  REST poll alone is not enough, since the two APIs are separate listings;
  do not drop the retry as redundant.
  The poll needs `actions: read` on every job that calls the action.
