import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { match, strictEqual } from "node:assert/strict";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { tmpdir } from "node:os";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const jestConfig = readJson("jest.config.json");
const packageJson = readJson("package.json");

const killed = { mutants: [{ status: "Killed" }] };
const passing = { files: { first: killed, second: killed } };

function run(context, args, report) {
  const cwd = mkdtempSync(join(tmpdir(), "mutation-"));
  context.after(() => rmSync(cwd, { force: true, recursive: true }));
  const write = (path, data) =>
    writeFileSync(join(cwd, path), JSON.stringify(data));
  mkdirSync(join(cwd, "scripts"));
  const script = "scripts/checkMutationTargets.mjs";
  copyFileSync(script, join(cwd, script));
  write("package.json", { scripts: packageJson.scripts });
  write("stryker.config.json", { mutate: ["first", "second"] });
  mkdirSync(join(cwd, "reports/mutation"), { recursive: true });
  write("reports/mutation/mutation.json", passing);
  mkdirSync(join(cwd, "node_modules/.bin"), { recursive: true });
  writeFileSync(
    join(cwd, "node_modules/.bin/stryker"),
    `#!/usr/bin/env node
console.log(JSON.stringify(process.argv.slice(2)));
const report = ${JSON.stringify(report)};
if (report) require("node:fs").writeFileSync("reports/mutation/mutation.json",JSON.stringify(report));
if (report === false) process.exitCode = 7;
`,
    { mode: 0o755 },
  );
  return spawnSync("npm", ["run", "--silent", "test:mutation", "--", ...args], {
    cwd,
    encoding: "utf8",
  });
}

test("a stale passing report cannot satisfy a full run", (context) => {
  strictEqual(run(context, [], null).status, 1);
  const result = run(context, ["--reporters", "clear-text"], null);
  strictEqual(result.status, 1);
  match(result.stderr, /mutation\.json/u);
  match(result.stdout, /clear-text,json/u);
});

test("every configured target needs a kill", (context) => {
  const result = run(
    context,
    ["--concurrency", "2", "--incrementalFile", "previous.json"],
    {
      files: {
        first: { mutants: [{ status: "Survived" }, { status: "NoCoverage" }] },
      },
    },
  );
  strictEqual(result.status, 1);
  match(result.stderr, /No mutant was killed in: first, second/u);
  strictEqual(run(context, [], passing).status, 0);
});

test("one unmeasured target fails beside a measured one", (context) => {
  const mixed = { mutants: [{ status: "Survived" }, { status: "Killed" }] };
  const result = run(context, [], { files: { first: mixed } });
  strictEqual(result.status, 1);
  match(result.stderr, /No mutant was killed in: second\n/u);
  strictEqual(
    run(context, [], { files: { first: mixed, second: mixed } }).status,
    0,
  );
});

test("naming the project config or no reporter keeps the check", (context) => {
  for (const args of [
    ["stryker.config.json"],
    ["./stryker.config.json"],
    ["--reporters", ""],
  ]) {
    const result = run(context, args, null);
    strictEqual(result.status, 1, args.join(" "));
    match(result.stderr, /mutation\.json/u);
  }
  match(run(context, ["--reporters", ""], passing).stdout, /"json"/u);
});

test("an argument after the config filename is still read", (context) => {
  const config = "stryker.config.json";
  strictEqual(run(context, [config, "--concurrency", "2"], null).status, 1);
  for (const args of [
    [config, "--mutate=first"],
    [config, "--dryRunOnly"],
  ]) {
    strictEqual(run(context, args, { files: { first: killed } }).status, 0);
  }
});

test("scoped runs and informational commands do not require the full target list", (context) => {
  for (const args of [
    ["-m", "first"],
    ["--mutate=first"],
    ["--dryRunOnly"],
    ["--help"],
    ["--version"],
    ["other.json"],
  ]) {
    const result = run(context, args, { files: { first: killed } });
    strictEqual(result.status, 0, result.stderr);
    strictEqual(result.stdout.trim(), JSON.stringify(["run", ...args]));
  }
  strictEqual(run(context, [], false).status, 7);
});

test("Jest ignores only the literal Stryker sandbox name", () => {
  const ignored = (name) =>
    jestConfig.testPathIgnorePatterns.some(
      (pattern) => `<rootDir>/${name}/sample.test.ts`.search(pattern) !== -1,
    );
  strictEqual(ignored(".stryker-tmp"), true);
  strictEqual(ignored("_stryker-tmp"), false);
});

test("clean includes mutation output", () => {
  match(packageJson.scripts.clean, /reports\/mutation\//u);
  match(packageJson.scripts.clean, /\.stryker-tmp\//u);
});
