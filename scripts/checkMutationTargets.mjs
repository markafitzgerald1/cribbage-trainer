import { readFileSync } from "node:fs";

// Stryker only warns when a target matches nothing, which raises the score.
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const { mutate } = readJson("stryker.config.json");
const files = new Map(
  Object.entries(readJson("reports/mutation/mutation.json").files),
);
const unmeasured = mutate.filter(
  (target) =>
    !files.get(target)?.mutants.some(({ status }) => status === "Killed"),
);

if (unmeasured.length > 0) {
  throw new Error(`No mutant was killed in: ${unmeasured.join(", ")}`);
}
