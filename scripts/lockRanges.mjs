import { dirname, join } from "node:path";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import semver from "semver";

const parentDirectory = (path) => {
  const nested = path.lastIndexOf("/node_modules/");
  return nested < 0 ? "" : path.slice(0, nested);
};

const resolveDependency = (packages, from, name) => {
  const prefix = from === "" ? "" : `${from}/`;
  const candidate = `${prefix}node_modules/${name}`;
  if (Object.hasOwn(packages, candidate)) {
    return candidate;
  }
  return from === ""
    ? null
    : resolveDependency(packages, parentDirectory(from), name);
};

const rangeOf = (spec) =>
  spec.startsWith("npm:") ? spec.slice(spec.lastIndexOf("@") + 1) : spec;

/*
 * Only a same-major shortfall is stale: `overrides` deliberately moves some
 * dependencies to another major, while npm can keep an old lock entry that an
 * override still allows after its dependent starts asking for a newer one.
 */
const isStale = (version, range) =>
  // A `link: true` entry records no version.
  semver.valid(version) !== null &&
  semver.validRange(range) !== null &&
  !semver.satisfies(version, range) &&
  new semver.Range(range).set.some((comparators) => {
    const floor = semver.minVersion(
      comparators.map((comparator) => comparator.value).join(" "),
    );
    // An arm no version satisfies, such as `^2.1.0 <2.0.1`, has no floor.
    return (
      floor !== null &&
      semver.major(floor) === semver.major(version) &&
      semver.lt(version, floor)
    );
  });

// The order is npm's precedence: a later field supersedes an earlier range
// for the same name, so a peer range never outranks a production one.
const declaredDependencies = (entry) =>
  Object.entries({
    ...entry.peerDependencies,
    ...entry.dependencies,
    ...entry.optionalDependencies,
    ...entry.devDependencies,
  });

export const findStaleLocks = (packages) =>
  Object.entries(packages).flatMap(([path, entry]) =>
    declaredDependencies(entry).flatMap(([name, spec]) => {
      const resolved = resolveDependency(packages, path, name);
      if (resolved === null) {
        return [];
      }
      const { version } = packages[resolved];
      return isStale(version, rangeOf(spec))
        ? [{ dependent: path || "<root>", name, resolved, spec, version }]
        : [];
    }),
  );

const main = () => {
  const lockPath =
    process.argv[2] ??
    join(dirname(fileURLToPath(import.meta.url)), "..", "package-lock.json");
  const stale = findStaleLocks(
    JSON.parse(readFileSync(lockPath, "utf8")).packages,
  );
  for (const { dependent, name, resolved, spec, version } of stale) {
    process.stderr.write(
      `${resolved} is ${version}, but ${dependent} declares ${name}@${spec}\n`,
    );
  }
  if (stale.length > 0) {
    process.stderr.write(
      "See skills/dependency-maintenance/SKILL.md to move the lock.\n",
    );
    process.exitCode = 1;
  }
};

// Node reports this module by its real path, so a symlinked invocation that
// compared spellings would skip the check and exit 0.
// `--eval` leaves no script path, and stdin names it `-`.
if (
  existsSync(process.argv[1] ?? "") &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
