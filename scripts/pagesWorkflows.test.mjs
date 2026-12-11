import { URL, fileURLToPath } from "node:url";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { deepStrictEqual, match, notStrictEqual } from "node:assert/strict";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { tmpdir } from "node:os";

const workflowsDirectory = fileURLToPath(
  new URL("../.github/workflows", import.meta.url),
);

const readWorkflow = (fileName) =>
  readFileSync(path.join(workflowsDirectory, fileName), "utf8").replace(
    /^\s*#.*\n/gmu,
    "",
  );

function readJobs(fileName) {
  const [, jobs = ""] = readWorkflow(fileName).split(/^jobs:$/mu);
  return jobs.split(/^(?= {2}[\w-]+:)/mu).map((body) => ({
    body,
    name: `${fileName} ${body.split(":")[0].trim()}`,
  }));
}

// A concurrency group keeps only one pending job unless every member asks for
// more, so a newer publish silently cancels an older one still waiting.
const queuedPublish = `
    concurrency:
      group: pages-deploy
      cancel-in-progress: false
      queue: max
`;

test("every job that publishes Pages waits its turn instead of being replaced", () => {
  const publishers = readdirSync(workflowsDirectory)
    .flatMap(readJobs)
    .filter(({ body }) =>
      /pages-deploy|publish-pages-content|actions\/deploy-pages/u.test(body),
    );

  deepStrictEqual(
    publishers.map(({ name }) => name),
    [
      "npm-build-test-upload-artifact-and-deploy.yml build-upload-and-deploy",
      "npm-build-test-upload-artifact-and-deploy.yml deploy-preview",
      "pages-preview-cleanup.yml remove-preview",
    ],
  );
  deepStrictEqual(
    publishers
      .filter(({ body }) => !body.includes(queuedPublish))
      .map(({ name }) => name),
    [],
  );
  // A member outside a job, or spelled in another case, joins the same group.
  const mentions = readdirSync(workflowsDirectory)
    .map(readWorkflow)
    .join("")
    .match(/pages-deploy/giu);
  deepStrictEqual(mentions.length, publishers.length);
});

function stepScript(file, stepName) {
  const [, step] = readFileSync(
    fileURLToPath(new URL(`../.github/${file}`, import.meta.url)),
    "utf8",
  ).split(`name: ${stepName}\n`);
  const lines = step.split("\n");
  const run = lines.findIndex((line) => line.trim() === "run: |");
  const margin = " ".repeat(lines[run].indexOf("run:") + 2);
  const rest = lines.slice(run + 1);
  const end = rest.findIndex((line) => line && !line.startsWith(margin));
  return rest
    .slice(0, end)
    .map((line) => line.slice(margin.length))
    .join("\n");
}

// Runs a workflow step's real script with one command replaced by a stub.
function runStep({ command, script, shellFlags, stub }) {
  const directory = mkdtempSync(path.join(tmpdir(), "pages-step-"));
  try {
    const log = path.join(directory, "log");
    const output = path.join(directory, "output");
    writeFileSync(log, "");
    writeFileSync(output, "");
    const stubPath = path.join(directory, command);
    writeFileSync(stubPath, `#!/bin/sh\necho "$@" >> "${log}"\n${stub}\n`);
    chmodSync(stubPath, 0o755);
    const { status } = spawnSync("bash", [...shellFlags, "-c", script], {
      cwd: directory,
      env: {
        ...process.env,
        GITHUB_OUTPUT: output,
        GITHUB_REPOSITORY: "owner/repository",
        PATH: `${directory}${path.delimiter}${process.env.PATH}`,
      },
    });
    return {
      calls: readFileSync(log, "utf8"),
      output: readFileSync(output, "utf8"),
      status,
    };
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
}

// A git whose lookup and fetch end with the given statuses.
const gitStub = (lookupStatus, fetchStatus) => `case "$1" in
  ls-remote) exit ${lookupStatus} ;;
  fetch) exit ${fetchStatus} ;;
esac`;

const checkOutStore = (lookupStatus, fetchStatus = lookupStatus) =>
  runStep({
    command: "git",
    script: stepScript(
      "actions/publish-pages-content/action.yml",
      "Check out persistent Pages content store",
    ),
    // What a composite step's `shell: bash` runs.
    shellFlags: ["-eo", "pipefail"],
    stub: gitStub(lookupStatus, fetchStatus),
  });

test("an unreachable content store stops the publish", () => {
  const { calls, status } = checkOutStore(128);

  notStrictEqual(status, 0);
  deepStrictEqual(calls.includes("--orphan"), false);
});

test("a failed fetch of an existing content store stops the publish", () => {
  const { calls, status } = checkOutStore(0, 128);

  notStrictEqual(status, 0);
  deepStrictEqual(calls.includes("worktree add"), false);
});

test("a content store that does not exist yet is created", () => {
  const { calls, status } = checkOutStore(2);

  deepStrictEqual(status, 0);
  // A bare branch name would also match feature/pages-content.
  match(calls, /^ls-remote --exit-code origin refs\/heads\/pages-content$/mu);
  match(calls, /checkout --orphan pages-content/u);
});

test("an existing content store is checked out", () => {
  const { calls, status } = checkOutStore(0);

  deepStrictEqual(status, 0);
  match(calls, /fetch origin pages-content\n/u);
  match(calls, /worktree add pages-content-checkout pages-content\n/u);
});

const listOpenPullRequests = (stub) =>
  runStep({
    command: "gh",
    script: stepScript(
      "workflows/npm-build-test-upload-artifact-and-deploy.yml",
      "List open pull request numbers",
    ),
    // A workflow step naming no shell gets no pipefail.
    shellFlags: ["-e"],
    stub,
  });

test("a failed pull request listing stops the pruning publish", () => {
  const { output, status } = listOpenPullRequests("exit 1");

  notStrictEqual(status, 0);
  deepStrictEqual(output, "");
});

test("open pull request numbers are listed for pruning", () => {
  deepStrictEqual(
    listOpenPullRequests("printf '7\\n12\\n'").output,
    "list=7 12\n",
  );
  deepStrictEqual(listOpenPullRequests(":").output, "list=none\n");
});
