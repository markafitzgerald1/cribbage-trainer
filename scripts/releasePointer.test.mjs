import {
  CRIB_ASSETS,
  PLAY_ASSETS,
  downloadMeansAndUncertainty,
} from "./expectedPointsTableUpdate.mjs";
import { deepStrictEqual, rejects, strictEqual } from "node:assert/strict";
import {
  legacyRelease,
  playPointer,
  snapshotRelease,
  stubFetch,
} from "./releasePointer.test.common.mjs";
import { PLAY_POINTER_URL } from "./releasePointer.mjs";
import { test } from "node:test";

const PLAY_FILES = ["means", "uncertainty", "lines"];
const LEGACY_URLS = [
  PLAY_ASSETS.meansUrl,
  PLAY_ASSETS.uncertaintyUrl,
  PLAY_ASSETS.linesUrl,
];

const bodiesOf = (files) => files.map(({ body }) => body.toString());

const vendoredBodies = () =>
  LEGACY_URLS.map((url) => legacyRelease().get(url).toString());

const refusesWithoutFallback = async (context, routes, message) => {
  const requested = stubFetch(context, [...legacyRelease(), ...routes]);

  await rejects(downloadMeansAndUncertainty(PLAY_ASSETS), message);
  deepStrictEqual(
    requested.filter((url) => LEGACY_URLS.includes(url)),
    [],
  );
};

test("with no pointer the updater reads the legacy release", async (context) => {
  const requested = stubFetch(context, legacyRelease());
  const files = await downloadMeansAndUncertainty(PLAY_ASSETS);

  deepStrictEqual(bodiesOf(files), vendoredBodies());
  deepStrictEqual(requested, [PLAY_POINTER_URL, ...LEGACY_URLS]);
});

test("with a pointer the updater reads only the snapshot it names", async (context) => {
  const snapshot = snapshotRelease();
  const requested = stubFetch(context, [
    ...playPointer(snapshot),
    ...snapshot.routes,
  ]);
  const files = await downloadMeansAndUncertainty(PLAY_ASSETS);

  deepStrictEqual(bodiesOf(files), vendoredBodies());
  deepStrictEqual(requested, [
    PLAY_POINTER_URL,
    ...PLAY_FILES.map((file) => snapshot.urls[file]),
  ]);
});

/*
 * Each changed file still passes every content check and pairs with the
 * others, so only the pointer's digest can tell it is not the published one.
 */
const toggleFinalNewline = (body) => {
  const text = body.toString();
  return text.endsWith("\n") ? text.slice(0, -1) : `${text}\n`;
};

for (const file of PLAY_FILES) {
  test(`a snapshot ${file} file differing from the pointer is refused`, (context) => {
    const snapshot = snapshotRelease();
    const url = snapshot.urls[file];
    const published = new Map(snapshot.routes).get(url);

    return refusesWithoutFallback(
      context,
      [
        ...playPointer(snapshot),
        ...snapshot.routes,
        [url, toggleFinalNewline(published)],
      ],
      /does not match the digest the pointer names/u,
    );
  });
}

for (const status of [403, 429, 500]) {
  test(`a pointer request failing with ${status} does not fall back`, (context) =>
    refusesWithoutFallback(context, [[PLAY_POINTER_URL, { status }]], {
      message: `Failed to read ${PLAY_POINTER_URL}: ${status} `,
    }));
}

test("an unreachable pointer does not fall back", (context) =>
  refusesWithoutFallback(
    context,
    [[PLAY_POINTER_URL, new TypeError("fetch failed")]],
    /fetch failed/u,
  ));

const withBody = (change) => {
  const snapshot = snapshotRelease();
  return JSON.stringify({ body: JSON.stringify(change(snapshot.pointer)) });
};

const withAsset = (name, digest) =>
  withBody(({ assets, tag }) => ({
    assets: { ...assets, [name]: digest },
    tag,
  }));

const MALFORMED = {
  "a body missing its assets": withBody(({ tag }) => ({ tag })),
  "a body missing its tag": withBody(({ assets }) => ({ assets })),
  "a body that is an array": withBody(() => []),
  "a body that is not JSON": '{"body":"snapshot"}',
  "a digest that is not SHA-256": withAsset(
    "expected_play_points.client.json",
    "sha256:abc",
  ),
  "a missing lines digest": withBody(({ assets, tag }) => ({
    assets: Object.fromEntries(
      Object.entries(assets).filter(([name]) => !name.includes("lines")),
    ),
    tag,
  })),
  "a release without a body": "{}",
  "a response that is not JSON": "<html></html>",
  "a tag naming the legacy release": withBody(({ assets }) => ({
    assets,
    tag: "expected-play-points",
  })),
  "a tag of another channel": withBody(({ assets }) => ({
    assets,
    tag: `expected-crib-points-snapshot-${"0".repeat(32)}`,
  })),
  "a tag that leaves its release": withBody(({ assets, tag }) => ({
    assets,
    tag: `${tag}/../../expected-play-points`,
  })),
  "a twice-named tag": JSON.stringify({
    body: JSON.stringify(snapshotRelease().pointer).replace(
      '"tag":',
      '"tag":"first","tag":',
    ),
  }),
  "an empty response": "",
};

for (const [name, response] of Object.entries(MALFORMED)) {
  test(`a pointer with ${name} does not fall back`, (context) =>
    refusesWithoutFallback(
      context,
      [[PLAY_POINTER_URL, response]],
      /Malformed expected-play-points-current pointer/u,
    ));
}

test("a snapshot missing a file does not fall back", (context) => {
  const snapshot = snapshotRelease();

  return refusesWithoutFallback(
    context,
    [
      ...playPointer(snapshot),
      ...snapshot.routes,
      [snapshot.urls.lines, { status: 404 }],
    ],
    /expected_play_points\.lines\.json: 404/u,
  );
});

test("overriding every play URL leaves the pointer unread", async (context) => {
  const requested = stubFetch(context, legacyRelease());

  await downloadMeansAndUncertainty(PLAY_ASSETS, {
    linesUrl: PLAY_ASSETS.linesUrl,
    meansUrl: PLAY_ASSETS.meansUrl,
    uncertaintyUrl: PLAY_ASSETS.uncertaintyUrl,
  });

  deepStrictEqual(requested, LEGACY_URLS);
});

for (const key of ["meansUrl", "uncertaintyUrl", "linesUrl"]) {
  test(`overriding only ${key} is refused once a pointer exists`, async (context) => {
    const snapshot = snapshotRelease();
    const requested = stubFetch(context, [
      ...legacyRelease(),
      ...playPointer(snapshot),
      ...snapshot.routes,
    ]);

    await rejects(
      downloadMeansAndUncertainty(PLAY_ASSETS, {
        [key]: PLAY_ASSETS[key],
      }),
      /Override all three play URLs or none/u,
    );
    deepStrictEqual(requested, [PLAY_POINTER_URL]);
  });
}

test("an empty override is not replaced by a snapshot file", async (context) => {
  const snapshot = snapshotRelease();
  stubFetch(context, [...playPointer(snapshot), ...snapshot.routes]);

  await rejects(
    downloadMeansAndUncertainty(PLAY_ASSETS, { linesUrl: "" }),
    /Override all three play URLs or none/u,
  );
});

test("a partial override with no pointer reads the file it names", async (context) => {
  const linesUrl = "https://example.invalid/lines.json";
  const legacy = legacyRelease();
  const requested = stubFetch(context, [
    ...legacy,
    [linesUrl, legacy.get(PLAY_ASSETS.linesUrl)],
  ]);

  await downloadMeansAndUncertainty(PLAY_ASSETS, { linesUrl });

  deepStrictEqual(requested, [
    PLAY_POINTER_URL,
    PLAY_ASSETS.meansUrl,
    PLAY_ASSETS.uncertaintyUrl,
    linesUrl,
  ]);
});

test("an override given as a URL object counts as given", async (context) => {
  const requested = stubFetch(context, []);

  await rejects(
    downloadMeansAndUncertainty(PLAY_ASSETS, {
      linesUrl: PLAY_ASSETS.linesUrl,
      meansUrl: new globalThis.URL(PLAY_ASSETS.meansUrl),
      uncertaintyUrl: new globalThis.URL(PLAY_ASSETS.uncertaintyUrl),
    }),
    /404/u,
  );
  strictEqual(requested.includes(PLAY_POINTER_URL), false);
});

test("the crib refresh reads no pointer", async (context) => {
  const requested = stubFetch(context, legacyRelease(CRIB_ASSETS));

  strictEqual((await downloadMeansAndUncertainty(CRIB_ASSETS)).length, 2);
  deepStrictEqual(requested, [
    CRIB_ASSETS.meansUrl,
    CRIB_ASSETS.uncertaintyUrl,
  ]);
});
