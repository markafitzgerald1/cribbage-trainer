import { parseArtifactJson } from "./artifactJson.mjs";

/*
 * The pointer `publish_release_bundle.py` in `simulate-cribbage-games` writes:
 * the body of the `<channel>-current` release is JSON naming one snapshot
 * release by `tag` and every file in it by `sha256:` digest.
 */
const CHANNEL = "expected-play-points";
const POINTER_TAG = `${CHANNEL}-current`;
const SNAPSHOT_TAG = new RegExp(`^${CHANNEL}-snapshot-[0-9a-f]{32}$`, "u");
const DIGEST = /^sha256:[0-9a-f]{64}$/u;

export const PLAY_POINTER_URL = `https://api.github.com/repos/markafitzgerald1/simulate-cribbage-games/releases/tags/${POINTER_TAG}`;

const isObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const digestOf = (assets, name) => {
  const digest = Reflect.get(assets, name);
  if (typeof digest !== "string" || !DIGEST.test(digest)) {
    throw new Error(`no SHA-256 digest for ${name}`);
  }
  return digest.substring(digest.indexOf(":") + 1);
};

const readPointer = (release, names) => {
  const { body } = parseArtifactJson(release);
  if (typeof body !== "string") {
    throw new Error("the release has no body");
  }
  const { assets, tag } = parseArtifactJson(body);
  if (typeof tag !== "string" || !SNAPSHOT_TAG.test(tag)) {
    throw new Error(`tag does not name a ${CHANNEL} snapshot`);
  }
  if (!isObject(assets)) {
    throw new Error("assets is not an object");
  }
  return {
    digests: new Map(names.map((name) => [name, digestOf(assets, name)])),
    tag,
  };
};

/*
 * Null means the channel has no pointer, which only a 404 says. Every other
 * failure throws: falling back then would vendor the legacy files, which the
 * snapshot publisher no longer updates, and nothing about them would look old.
 */
export const resolvePlaySnapshot = async (names) => {
  const response = await fetch(PLAY_POINTER_URL, {
    headers: { accept: "application/vnd.github+json" },
  });
  if (response.status === 404) {
    process.stdout.write(
      `No ${POINTER_TAG} pointer; using the legacy ${CHANNEL} release.\n`,
    );
    return null;
  }
  if (!response.ok) {
    throw new Error(
      `Failed to read ${PLAY_POINTER_URL}: ${response.status} ${response.statusText}`,
    );
  }
  const release = await response.text();
  try {
    const snapshot = readPointer(release, names);
    process.stdout.write(`Using ${snapshot.tag}.\n`);
    return snapshot;
  } catch (error) {
    throw new Error(`Malformed ${POINTER_TAG} pointer: ${error.message}`, {
      cause: error,
    });
  }
};
