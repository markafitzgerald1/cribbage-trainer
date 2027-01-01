import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { findStaleLocks } from "./lockRanges.mjs";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { tmpdir } from "node:os";

const lockOf = (spec, version) => ({
  "node_modules/dependency": { version },
  "node_modules/dependent": { dependencies: { dependency: spec } },
});

const staleVersions = (packages) =>
  findStaleLocks(packages).map(({ resolved, version }) => ({
    resolved,
    version,
  }));

const staleDependency = [
  { resolved: "node_modules/dependency", version: "11.0.25" },
];

test("flags a minimatch older than the glob that depends on it asks for", () => {
  deepStrictEqual(
    findStaleLocks({
      "node_modules/glob": {
        dependencies: { minimatch: "^11.0.28" },
        version: "15.0.17",
      },
      "node_modules/minimatch": { version: "11.0.25" },
    }),
    [
      {
        dependent: "node_modules/glob",
        name: "minimatch",
        resolved: "node_modules/minimatch",
        spec: "^11.0.28",
        version: "11.0.25",
      },
    ],
  );
});

for (const spec of [
  "^10.2.2",
  "^12.0.0",
  "^11.0.0",
  "^10.0.0 || ^11.0.0",
  "^11.0.0 || ^11.1.0",
  "11.0.1",
  "github:owner/repository",
]) {
  test(`allows 11.0.25 for ${spec}`, () => {
    deepStrictEqual(staleVersions(lockOf(spec, "11.0.25")), []);
  });
}

for (const spec of [
  "~11.1.0",
  "^10.0.0 || ^11.0.28",
  "npm:dependency@^11.0.28",
  "npm:@scope/dependency@^11.0.28",
]) {
  test(`flags 11.0.25 for ${spec}`, () => {
    deepStrictEqual(staleVersions(lockOf(spec, "11.0.25")), staleDependency);
  });
}

test("resolves the nearest copy upward, as Node does", () => {
  deepStrictEqual(
    staleVersions({
      "node_modules/dependency": { version: "1.0.0" },
      "node_modules/outer": {},
      "node_modules/outer/node_modules/dependency": { version: "1.2.0" },
      "node_modules/outer/node_modules/inner": {
        dependencies: { dependency: "^1.5.0" },
      },
    }),
    [
      {
        resolved: "node_modules/outer/node_modules/dependency",
        version: "1.2.0",
      },
    ],
  );
});

for (const field of [
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
]) {
  test(`checks ${field} that are present`, () => {
    deepStrictEqual(
      staleVersions({
        "": { [field]: { dependency: "^11.0.28" } },
        "node_modules/dependency": { version: "11.0.25" },
      }),
      staleDependency,
    );
  });

  test(`skips ${field} that are absent`, () => {
    deepStrictEqual(
      staleVersions({ "": { [field]: { dependency: "^11.0.28" } } }),
      [],
    );
  });
}

test("allows another major beside a range arm that nothing satisfies", () => {
  deepStrictEqual(
    staleVersions(lockOf("^11.0.28 <11.0.27 || ^12.0.0", "10.0.0")),
    [],
  );
});

const scriptDirectory = dirname(fileURLToPath(import.meta.url));

const runCommand = (packages) => {
  const directory = mkdtempSync(join(tmpdir(), "lock-ranges-"));
  try {
    const lockPath = join(directory, "package-lock.json");
    writeFileSync(lockPath, JSON.stringify({ packages }));
    const link = join(directory, "linked.mjs");
    symlinkSync(join(scriptDirectory, "lockRanges.mjs"), link);
    const { status, stderr } = spawnSync(process.execPath, [link, lockPath], {
      encoding: "utf8",
    });
    return { status, stderr };
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
};

const rootLock = (version) => ({
  "": { dependencies: { dependency: "^11.0.28" } },
  "node_modules/dependency": { version },
});

test("the command names each stale lock and exits 1", () => {
  deepStrictEqual(runCommand(rootLock("11.0.25")), {
    status: 1,
    stderr:
      "node_modules/dependency is 11.0.25, but <root> declares dependency@^11.0.28\n" +
      "See skills/dependency-maintenance/SKILL.md to move the lock.\n",
  });
});

test("the command is silent and exits 0 for a current lock", () => {
  deepStrictEqual(runCommand(rootLock("11.0.28")), { status: 0, stderr: "" });
});

// Each pair is in npm's order of precedence, lower field first.
for (const [lower, higher] of [
  ["peerDependencies", "dependencies"],
  ["dependencies", "optionalDependencies"],
  ["optionalDependencies", "devDependencies"],
]) {
  const declaring = (lowerSpec, higherSpec) => ({
    "": {
      [higher]: { dependency: higherSpec },
      [lower]: { dependency: lowerSpec },
    },
    "node_modules/dependency": { version: "11.0.25" },
  });

  test(`flags a stale ${higher} range over ${lower}`, () => {
    deepStrictEqual(
      staleVersions(declaring("^11.0.0", "^11.0.28")),
      staleDependency,
    );
  });

  test(`ignores a ${lower} range that ${higher} supersedes`, () => {
    deepStrictEqual(staleVersions(declaring("^11.0.28", "^11.0.0")), []);
  });
}

test("skips a link entry, which records no version", () => {
  deepStrictEqual(
    staleVersions({
      "": { dependencies: { dependency: "^1.0.0" } },
      "node_modules/dependency": {
        link: true,
        resolved: "packages/dependency",
      },
    }),
    [],
  );
});

test("can be imported by a process that has no script path", () => {
  const moduleUrl = pathToFileURL(join(scriptDirectory, "lockRanges.mjs")).href;
  const { status } = spawnSync(process.execPath, [
    "--input-type=module",
    "--eval",
    `await import(${JSON.stringify(moduleUrl)});`,
  ]);
  strictEqual(status, 0);
});
