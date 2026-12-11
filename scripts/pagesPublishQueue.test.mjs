import { URL, fileURLToPath } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { deepStrictEqual } from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

const workflowsDirectory = fileURLToPath(
  new URL("../.github/workflows", import.meta.url),
);

function readJobs(fileName) {
  const [, jobs = ""] = readFileSync(
    path.join(workflowsDirectory, fileName),
    "utf8",
  )
    .replace(/^\s*#.*\n/gmu, "")
    .split(/^jobs:$/mu);
  return jobs.split(/^(?= {2}[\w-]+:$)/mu).map((body) => ({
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
});
