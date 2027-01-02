import { PLAY_ASSETS } from "./expectedPointsTableUpdate.mjs";
import { PLAY_POINTER_URL } from "./releasePointer.mjs";
import { readFileSync } from "node:fs";
import { sha256 } from "./uncertaintySidecar.mjs";

const NOT_FOUND = { status: 404 };

const responseFor = (route) => {
  if (route instanceof Error) {
    return Promise.reject(route);
  }
  return Promise.resolve(
    typeof route.status === "number"
      ? new globalThis.Response(null, route)
      : new globalThis.Response(route),
  );
};

/* Later routes replace earlier ones; any other URL is a 404. */
export const stubFetch = (context, routes) => {
  const table = new Map(routes);
  const requested = [];
  context.mock.method(globalThis, "fetch", (url) => {
    requested.push(url);
    return responseFor(table.get(url) ?? NOT_FOUND);
  });
  return requested;
};

export const legacyRelease = (assets = PLAY_ASSETS) => {
  const routes = [
    [assets.meansUrl, readFileSync(assets.meansOutputPath)],
    [assets.uncertaintyUrl, readFileSync(assets.uncertaintyOutputPath)],
  ];
  if (assets.linesUrl) {
    routes.push([assets.linesUrl, readFileSync(assets.linesOutputPath)]);
  }
  return new Map(routes);
};

const nameOf = (url) => url.substring(url.lastIndexOf("/") + 1);

/* The vendored play files, published as `publish_release_bundle.py` does. */
export const snapshotRelease = () => {
  const tag = `expected-play-points-snapshot-${"0123456789abcdef".repeat(2)}`;
  const legacy = legacyRelease();
  const urlFor = (url) =>
    url.replace("/expected-play-points/", () => `/${tag}/`);
  const routes = [...legacy].map(([url, body]) => [urlFor(url), body]);
  const assets = Object.fromEntries(
    [...legacy].map(([url, body]) => [nameOf(url), `sha256:${sha256(body)}`]),
  );
  assets["expected_play_points.json"] = `sha256:${"0".repeat(64)}`;
  return {
    pointer: { assets, tag },
    routes,
    urls: {
      lines: urlFor(PLAY_ASSETS.linesUrl),
      means: urlFor(PLAY_ASSETS.meansUrl),
      uncertainty: urlFor(PLAY_ASSETS.uncertaintyUrl),
    },
  };
};

export const playPointer = ({ pointer }) => [
  [PLAY_POINTER_URL, JSON.stringify({ body: JSON.stringify(pointer) })],
];
