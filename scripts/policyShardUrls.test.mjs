import { URL, fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { build } from "vite";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const pin = JSON.parse(
  readFileSync(new URL("../src/policy-shards.json", import.meta.url), "utf8"),
);
const entry = fileURLToPath(
  new URL("../src/game/pegPolicyShardLoader.ts", import.meta.url),
);
const production = "/cribbage-trainer";
const preview = `${production}/pr/1005`;
const shardDirectory = `/pegging-policy-shards/${pin.index_sha256}/`;

for (const [name, base, servedBase, env] of [
  ["production", production, production, {}],
  ["preview with local shards", preview, preview, {}],
  [
    "preview reusing production shards",
    preview,
    production,
    { VITE_POLICY_SHARDS_URL: production + shardDirectory },
  ],
]) {
  test(`builds a versioned policy shard URL for ${name}`, async ({ mock }) => {
    const environment = { ...process.env, PAGES_BASE_PATH: base };
    delete environment.VITE_POLICY_SHARDS_URL;
    mock.property(process, "env", Object.assign(environment, env));
    const fetch = mock.method(globalThis, "fetch", () =>
      Promise.resolve(new globalThis.Response()),
    );
    const [bundle] = await build({
      build: { lib: { entry, formats: ["es"] }, write: false },
      logLevel: "error",
    });
    const { code } = bundle.output.find((asset) => asset.type === "chunk");
    const moduleUrl = `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`;
    const { createPolicyShardLoader } = await import(moduleUrl);
    const keep = "A_2_3_4";
    await createPolicyShardLoader()(keep, "5_6_7_8")(0, keep);

    assert.deepEqual(
      fetch.mock.calls.map(({ arguments: [url] }) => url),
      [`${servedBase}${shardDirectory}pone/${keep}.bin.gz`],
    );
  });
}
