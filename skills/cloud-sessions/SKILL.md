---
name: cloud-sessions
description: Use in a Claude Code cloud session (Claude Code on the web), which is when the environment variable `CLAUDE_CODE_REMOTE` is `true`. Read it before any other work there, including committing, using `gh`, reading CI logs, or running a gate. Not for local sessions.
---

# Cloud sessions (Claude Code on the web)

A cloud session is a fresh container, not this machine, and much of what the
local setup takes for granted is absent there. Bootstrap it before running
any gate, or a working tree looks broken. To tell whether this is one, run
`echo "$CLAUDE_CODE_REMOTE"`: Anthropic's [cloud environment docs][docs] say
it is `true` in a cloud session and never `true` locally. For how to run e2e
once the image exists, read `skills/testing-e2e/SKILL.md` — the pixel
comparison needs its own handling and that is where it lives.

**The observations below date from 2026-08-25 (#733)** and have not been
repeated in a container since. Where the docs, read on 2026-12-24, now say
otherwise, the bullet says so. Check such a point in your own session before
relying on either side, then correct the bullet.

[docs]: https://code.claude.com/docs/en/cloud-environments.md

- This host's own rendering mismatch is what makes that workaround necessary
  here specifically, not just "being in a cloud session": glyph antialiasing
  on this host needs roughly 47,000px of slack against the configured
  `maxDiffPixels` of 5, while a real 1%-card-width regression (`1.212em`
  to `1.2em`) peaked at 23,514px and a card-border thickening (`0.022em`,
  the border width then, to `0.03em`) at 4,171px. The border has been
  `0.028em` since #793, so the 4,171px figure is for the old width. Both would
  sit under a threshold raised to absorb this host's noise and stop being
  caught. Playwright's per-pixel
  `threshold` does not rescue it either: at 0.7 the noise is still 23,116px
  across 13 of 16 shots, because the differing pixels are full
  text-versus-background swings at glyph edges rather than soft gradients.
  Baselines regenerated on this host encode its own rendering rather than
  CI's, so CI would reject them. A different harness's cloud host may
  render closer to CI's and not need any of this — verify before assuming
  it applies.
- The Docker daemon is not running, though the CLI, `dockerd`, and root are
  all present; there is simply no init system to start it. Launch it directly
  (`setsid nohup dockerd > /tmp/dockerd.log 2>&1 < /dev/null &`), then poll
  `docker info` until it answers. It does not reliably survive a turn
  boundary, so re-check before each build; images live in `/var/lib/docker`
  and do survive, so a restart costs seconds rather than a rebuild.
- Containers reach the network but do not trust the session's egress proxy,
  so the build dies at the `actionlint` download with "SSL certificate
  problem: self-signed certificate in certificate chain". **Fix this from
  the session, never in the repository.** Generate a throwaway Dockerfile
  outside the working tree that prepends the CA install to the repo's, and
  build from that:

  ```bash
  SCRATCH=$(mktemp --directory)
  CA=/usr/local/share/ca-certificates/ccr.crt
  { head --lines=1 Dockerfile
    echo "COPY --from=certs ca-bundle.crt $CA"
    echo "RUN update-ca-certificates"
    tail --lines=+2 Dockerfile
  } > "$SCRATCH/Dockerfile.ca"
  docker build --build-context certs=/root/.ccr \
    --file "$SCRATCH/Dockerfile.ca" \
    --tag cribbage-trainer-integration-tests .
  ```

  The committed `Dockerfile` is correct as written and must stay
  byte-identical: the two added lines copy a CA bundle from the `certs` build
  context, which only the command above supplies, so committing them breaks
  CI and the repository's standard local builds. With them applied out of tree
  the image builds in about three minutes with every lint, unit, and Storybook
  step green.

- Docker Hub was blocked by egress policy on 2026-08-25 (`hello-world` failed
  on `production.cloudfront.docker.com`), but `mcr.microsoft.com` was allowed,
  so the repo's own base image pulled normally. The [docs][docs] now list both
  that Docker Hub host and `mcr.microsoft.com` among the default allowed
  domains, so Docker Hub may work, depending on the environment's network
  access level. Also blocked then: `cdn.playwright.dev`, and the deployed site
  itself, so a cloud session could not check
  <https://markafitzgerald1.github.io/cribbage-trainer/>.
- Node was 22 there with no `nvm` on 2026-08-25, so `CLAUDE.md`'s `nvm use`
  line did not apply and `.nvmrc`'s pinned 24 was unreachable on the host. The
  [docs][docs] now list Node 22 as the default and 24 as also installed, used
  by putting `/opt/node24/bin` first on `PATH` in the same command as `node`.
  Try that, and confirm with `node --version`. A green `npm test` on Node 22
  is useful for fast iteration but says nothing about Node 24.
- CI does not run everything on one Node. Jobs that set
  `node-version-file: .nvmrc` run their host steps on the pinned version. The
  Docker gate and the `e2e` shards instead use the Node inside the Playwright
  image on `Dockerfile`'s `FROM` line, which is whatever that third-party tag
  ships and can differ from what `.nvmrc`'s major version resolves to. The
  shards run in that base image, not in the built one. Treat both as
  validating the app, not the exact runtime.
- Because `cdn.playwright.dev` is blocked and the preinstalled browsers in
  `/opt/pw-browsers` are the wrong build, `npm run storybook:test:coverage`
  fails on the host until the right ones are lifted out of the built image:

  ```bash
  CONTAINER=$(docker create cribbage-trainer-integration-tests)
  docker cp "$CONTAINER:/ms-playwright/." /opt/pw-browsers/
  docker rm "$CONTAINER"
  ```

  Its reported totals matched the Docker run exactly when checked here, but
  `AGENTS.md` already documents that the two **can** disagree by a branch or
  so and that a threshold set from the local number then fails the build
  during `storybook:test:coverage` — a build step, before any test runs.
  Treat a host/Docker match as a useful sanity check, not a license to skip
  Docker: re-pin thresholds from Docker's reported totals only, a margin
  under them as `AGENTS.md` describes.

- Raw Actions job logs are unreachable: `gh api` on a job's `logs` endpoint
  redirects to an Azure `*.blob.core.windows.net` host that egress policy
  refuses, so the fetch 403s rather than returning the log. The
  GitHub MCP `get_job_logs` tool serves the same content through the API and
  works, so read a CI failure that way instead of concluding the run is
  opaque. Playwright runs in the `e2e` shard jobs, so read the failing
  shard's log, and raise `tail_lines` above its default of 500 if the summary
  is cut off.
- `gh` was not installed on 2026-08-25; its release tarball downloaded and ran
  fine. The [docs][docs] now say it is pre-installed, so run `gh --version`
  before downloading anything. `gh auth status` reported "The token in
  GH_TOKEN is invalid" while REST calls succeeded — the tool's own status output
  lied about its capability, the same trap as Copilot's `reviewRequests` stub,
  so test a real read before believing it. Arbitrary `gh api graphql` was
  refused ("only the pinned set of PR-review operations is served"), which takes
  out the review-thread queries and `resolveReviewThread` in `AGENTS.md`; use
  the GitHub MCP tools instead, whose `get_review_comments` returns the same
  `is_resolved`/`is_outdated` metadata. The project board has no substitute
  there — `gh project item-list` fails outright. The [docs][docs] now say the
  proxy rejects every GraphQL request, `gh pr` and `gh issue` included, and
  point to `gh api repos/{owner}/{repo}/...` instead.
- Commit signing worked in the 2026-08-25 session (`gpg.format=ssh`, with the
  key supplied through an agent). `git log` still reported `signed: N` because
  `gpg.ssh.allowedSignersFile` was unset; that is a local verification gap,
  not an unsigned commit, so confirm with
  `git cat-file commit HEAD | grep gpgsig` rather than trusting `%G?`. In that
  session, on the branch for #733, a stop-hook check rejected an unsigned
  commit outright. `AGENTS.md`'s Husky/hooks rule says autonomous agents
  **MUST** bypass signing with `--no-gpg-sign` on intermediate commits, so the
  two could not both be followed in one push there. Follow the `AGENTS.md`
  rule unless your own session rejects an unsigned commit. If it does, neither
  instruction wins by default: surface the conflict to a human rather than
  silently picking a side or inventing an exception to the `AGENTS.md` rule.
- Foreground commands are capped at 600s, which the ~3 minute Docker build
  fits but not by much; commands started in the background survive across
  turns, so run the gate that way and poll its log.
