import { dirname, join } from "node:path";
import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import semver from "semver";

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];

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
  semver.validRange(range) !== null &&
  !semver.satisfies(version, range) &&
  new semver.Range(range).set.some((comparators) => {
    const floor = semver.minVersion(
      comparators.map((comparator) => comparator.value).join(" "),
    );
    return (
      semver.major(floor) === semver.major(version) && semver.lt(version, floor)
    );
  });

const declaredDependencies = (entry) =>
  DEPENDENCY_FIELDS.flatMap((field) => Object.entries(entry[field] ?? {}));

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
  const lockPath = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "package-lock.json",
  );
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
if (realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
