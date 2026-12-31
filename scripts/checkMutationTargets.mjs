import { readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";

const reportPath = "reports/mutation/mutation.json";
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

// A missing or untested target can slip past the aggregate threshold.
function checkTargets() {
  const { mutate } = readJson("stryker.config.json");
  const files = new Map(Object.entries(readJson(reportPath).files));
  const unmeasured = mutate.filter(
    (target) =>
      !files.get(target)?.mutants.some(({ status }) => status === "Killed"),
  );
  if (unmeasured.length > 0) {
    throw new Error(`No mutant was killed in: ${unmeasured.join(", ")}`);
  }
}

const args = process.argv.slice(2);
// Stryker accepts a positional config file. Skip option values so a JSON
// incremental report, for example, cannot be mistaken for that config.
function usesProjectTargets() {
  const flags = new Set([
    "--ignoreStatic",
    "--incremental",
    "--allowEmpty",
    "--force",
    "--disableBail",
    "--inPlace",
  ]);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    // The project config is not an option, so it takes no following value.
    if (/^(?:\.\/)?stryker\.config\.json$/u.test(arg)) continue;
    if (
      !arg.startsWith("-") ||
      /^(?:--(?:dryRunOnly|help|version|mutate)(?:=|$)|-m|-[hV]$)/u.test(arg)
    )
      return false;
    if (!flags.has(arg) && !arg.includes("=") && !/^-[^-].+/u.test(arg))
      index += 1;
  }
  return true;
}

const fullRun = usesProjectTargets();
if (fullRun) {
  const reporters = args.findLastIndex(
    (arg) => arg === "--reporters" || arg.startsWith("--reporters="),
  );
  if (reporters >= 0) {
    const index = args[reporters] === "--reporters" ? reporters + 1 : reporters;
    const value = args[index];
    if (
      typeof value === "string" &&
      !value
        .replace(/^--reporters=/u, "")
        .split(",")
        .includes("json")
    ) {
      args[index] = value ? `${value},json` : "json";
    }
  }
  // A failed reporter can leave Stryker's exit status at zero.
  rmSync(reportPath, { force: true });
}

const { error, status } = spawnSync("stryker", ["run", ...args], {
  stdio: "inherit",
});
if (error) throw error;
process.exitCode = status ?? 1;
if (status === 0 && fullRun) checkTargets();
