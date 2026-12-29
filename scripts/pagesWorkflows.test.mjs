import {
  AssertionError,
  deepStrictEqual,
  match,
  notStrictEqual,
  throws,
} from "node:assert/strict";
import { URL, fileURLToPath } from "node:url";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { parse } from "yaml";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { tmpdir } from "node:os";

const githubDirectory = fileURLToPath(new URL("../.github", import.meta.url));
const workflowsDirectory = path.join(githubDirectory, "workflows");

const parseGithubFile = (fileName) =>
  parse(readFileSync(path.join(githubDirectory, fileName), "utf8"));

const workflows = readdirSync(workflowsDirectory)
  .filter((fileName) => /\.ya?ml$/u.test(fileName))
  .map((fileName) => ({
    fileName,
    workflow: parseGithubFile(path.join("workflows", fileName)),
  }));

// A concurrency group keeps only one pending job unless every member asks for
// more, so a newer publish silently cancels an older one still waiting.
const queuedPublish = {
  "cancel-in-progress": false,
  group: "pages-deploy",
  queue: "max",
};

// A workflow name can supply github.workflow, and a matrix or input can
// have a field named "name". Only skip labels at their display paths.
const settingStrings = (value, location = "") => {
  if (typeof value === "string") {
    if (
      location === "run-name" ||
      /^jobs\/[^/]+\/name$/u.test(location) ||
      /^jobs\/[^/]+\/steps\/\d+\/name$/u.test(location) ||
      /^on\/workflow_(?:call|dispatch)\/(?:inputs|outputs|secrets)\/[^/]+\/description$/u.test(
        location,
      )
    ) {
      return [];
    }
    return [
      /^jobs\/[^/]+\/steps\/\d+\/run$/u.test(location)
        ? value.replace(/^[ \t]*#.*$/gmu, "")
        : value,
    ];
  }
  return Object.entries(value ?? {}).flatMap(([key, child]) =>
    settingStrings(child, location ? `${location}/${key}` : key),
  );
};

function assertQueue(files) {
  const publishers = files
    .toSorted((left, right) => left.fileName.localeCompare(right.fileName))
    .flatMap(({ fileName, workflow }) =>
      Object.entries(workflow.jobs ?? {}).map(([id, job]) => ({
        job,
        name: `${fileName} ${id}`,
      })),
    )
    .filter(({ job }) =>
      (job.steps ?? []).some(({ uses }) =>
        /publish-pages-content|actions\/deploy-pages/iu.test(uses ?? ""),
      ),
    );

  deepStrictEqual(
    publishers.map(({ job, name }) => [name, job.concurrency]),
    [
      "npm-build-test-upload-artifact-and-deploy.yml build-upload-and-deploy",
      "npm-build-test-upload-artifact-and-deploy.yml deploy-preview",
      "pages-preview-cleanup.yml remove-preview",
    ].map((name) => [name, queuedPublish]),
  );
  // A member outside a job, or spelled in another case, joins the same group.
  // A group can also arrive through an input's default, so all settings count.
  const members = files
    .flatMap(({ workflow }) => settingStrings(workflow))
    .filter((text) => /pages-deploy/iu.test(text));
  deepStrictEqual(members.length, publishers.length);
}

test("every job that publishes Pages waits its turn instead of being replaced", () => {
  assertQueue(workflows);
});

test("publisher order is independent of directory order", () => {
  assertQueue(workflows.toReversed());
});

const checkExtraWorkflow = (workflow) =>
  assertQueue([...workflows, { fileName: "extra.yml", workflow }]);

test("display labels and shell comments do not join the queue", () => {
  const name = "pages-deploy";
  checkExtraWorkflow({
    jobs: {
      check: {
        name,
        steps: [{ name, run: "# Separate from pages-deploy\necho done" }],
      },
    },
    "run-name": name,
  });
});

for (const [source, workflow] of Object.entries({
  action: {
    jobs: { deploy: { steps: [{ uses: "Actions/Deploy-Pages@v5" }] } },
  },
  input: {
    jobs: {
      call: {
        uses: "./.github/workflows/action.yml",
        with: { name: "pages-deploy" },
      },
    },
  },
  matrix: {
    jobs: {
      check: {
        concurrency: `\${{ matrix.name }}`,
        strategy: { matrix: { include: [{ name: "pages-deploy" }] } },
      },
    },
  },
  workflow: { concurrency: `\${{ github.workflow }}`, name: "pages-deploy" },
})) {
  test(`the queue guard detects a publisher or group supplied by ${source}`, () => {
    throws(() => checkExtraWorkflow(workflow), AssertionError);
  });
}

function namedScript(steps, stepName) {
  const script = steps.find(({ name }) => name === stepName)?.run;
  match(script, /\S/u, `Expected a run script for ${stepName}`);
  return script;
}

test("a named action cannot stand in for a shell script", () => {
  throws(
    () =>
      namedScript([{ name: "Check", uses: "actions/checkout@v6" }], "Check"),
    AssertionError,
  );
});

function stepScript(fileName, stepName) {
  const { jobs = {}, runs } = parseGithubFile(fileName);
  const steps = runs
    ? runs.steps
    : Object.values(jobs).flatMap((job) => job.steps ?? []);
  return namedScript(steps, stepName);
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
