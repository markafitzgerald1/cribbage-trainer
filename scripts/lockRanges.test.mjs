import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { dirname, join } from "node:path";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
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

test("ignores a peer range that a production range supersedes", () => {
  deepStrictEqual(
    staleVersions({
      "node_modules/dependency": { version: "1.0.0" },
      "node_modules/dependent": {
        dependencies: { dependency: "^1.0.0" },
        peerDependencies: { dependency: "^1.1.0" },
      },
    }),
    [],
  );
});

test("allows another major beside a range arm that nothing satisfies", () => {
  deepStrictEqual(
    staleVersions(lockOf("^11.0.28 <11.0.27 || ^12.0.0", "10.0.0")),
    [],
  );
});

const exitStatusFor = (packages) => {
  const directory = mkdtempSync(join(tmpdir(), "lock-ranges-"));
  try {
    const lockPath = join(directory, "package-lock.json");
    writeFileSync(lockPath, JSON.stringify({ packages }));
    return spawnSync(process.execPath, [
      join(dirname(fileURLToPath(import.meta.url)), "lockRanges.mjs"),
      lockPath,
    ]).status;
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
};

for (const [version, status] of [
  ["11.0.25", 1],
  ["11.0.28", 0],
]) {
  test(`the command exits ${status} for ${version} under ^11.0.28`, () => {
    strictEqual(exitStatusFor(lockOf("^11.0.28", version)), status);
  });
}

test("takes a dev range over a production range for the same name", () => {
  deepStrictEqual(
    staleVersions({
      "": {
        dependencies: { dependency: "^11.0.0" },
        devDependencies: { dependency: "^11.0.28" },
      },
      "node_modules/dependency": { version: "11.0.25" },
    }),
    staleDependency,
  );
});
