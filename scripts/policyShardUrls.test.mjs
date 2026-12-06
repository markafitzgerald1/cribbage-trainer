import { URL, fileURLToPath, pathToFileURL } from "node:url";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { applyProd } from "./pagesContentMerge.mjs";
import assert from "node:assert/strict";
import { build } from "vite";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { tmpdir } from "node:os";

const entry = fileURLToPath(
  new URL("../src/game/pegPolicyShardLoader.ts", import.meta.url),
);
const production = "/cribbage-trainer";
const prNumber = "1005";
const preview = `${production}/pr/${prNumber}`;
const pone = "A_2_3_4";
const dealer = "5_6_7_8";
const shardPaths = [`pone/${pone}.bin.gz`, `dealer/${dealer}.bin.gz`];

function writeFile(file, contents) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

function fixture(context, gzipLevel = 9) {
  const root = mkdtempSync(path.join(tmpdir(), "pages-policy-shards-"));
  context.after(() => rmSync(root, { force: true, recursive: true }));
  const source = path.join(root, "src");
  const pinPath = path.join(source, "policy-shards.json");
  const shard = gzipSync(Buffer.from("4350533100000000", "hex"), {
    level: gzipLevel,
  });
  const manifest = JSON.stringify({
    probability_denominator: 1000,
    schema: "pegging-policy-shards.v1",
    shards: shardPaths.map((file) => ({
      bytes: shard.length,
      file,
      sha256: digest(shard),
    })),
  });
  const pin = {
    index_sha256: digest(manifest),
    url: "https://example.com/policy.zip",
    zip_sha256: "0".repeat(64),
  };
  const shardDirectory = `/pegging-policy-shards/${pin.index_sha256}/`;
  const publicDir = path.join(source, "public");
  const files = [
    ["shards.json", manifest],
    ...shardPaths.map((file) => [file, shard]),
  ];
  for (const [file, contents] of files) {
    writeFile(path.join(publicDir, shardDirectory, file), contents);
  }
  writeFile(
    path.join(publicDir, "index.html"),
    `production ${pin.index_sha256}`,
  );
  writeFile(pinPath, JSON.stringify(pin));

  return { files, pin, pinPath, publicDir, root, shardDirectory, source };
}

function shardEnvironment(sharedUrl) {
  const env = { ...process.env };
  delete env.VITE_POLICY_SHARDS_URL;
  if (sharedUrl) {
    env.VITE_POLICY_SHARDS_URL = sharedUrl;
  }

  return env;
}

async function buildLoader({ mock }, data, { base, out, sharedUrl }) {
  const outDir = path.join(data.root, out);
  mock.property(process, "env", {
    ...shardEnvironment(sharedUrl),
    PAGES_BASE_PATH: base,
  });
  try {
    const [bundle] = await build({
      build: { lib: { entry, formats: ["es"] }, outDir },
      configFile: fileURLToPath(new URL("../vite.config.mjs", import.meta.url)),
      logLevel: "error",
      ...(sharedUrl
        ? { publicDir: path.join(data.root, "no-local-shards") }
        : {}),
      resolve: { alias: { "../policy-shards.json": data.pinPath } },
      root: data.source,
    });
    const { fileName } = bundle.output.find((asset) => asset.type === "chunk");
    const loader = await import(
      pathToFileURL(path.join(outDir, fileName)).href
    );

    return { dist: outDir, loader: loader.createPolicyShardLoader };
  } finally {
    mock.restoreAll();
  }
}

function publishPreview(data, checkout, { dist, sharedUrl }) {
  const scripts = path.join(data.root, "scripts");
  mkdirSync(scripts);
  for (const file of ["pagesContentMerge.mjs", "updatePolicyShards.py"]) {
    cpSync(new URL(file, import.meta.url), path.join(scripts, file));
  }
  const run = (...args) =>
    spawnSync(
      process.execPath,
      [path.join(scripts, "pagesContentMerge.mjs"), ...args],
      {
        cwd: data.root,
        encoding: "utf8",
        env: shardEnvironment(sharedUrl),
      },
    );
  const merged = run("pr", prNumber, dist, checkout);

  return merged.status === 0 ? run("assert-deployable", checkout) : merged;
}

function deployedFile(checkout, url) {
  assert.ok(url.startsWith(`${production}/`), url);

  return path.join(checkout, url.slice(production.length));
}

function assertAssets(data, checkout, shardUrl) {
  const { index_sha256: pin } = JSON.parse(readFileSync(data.pinPath, "utf8"));
  assert.ok(shardUrl.endsWith(`/${pin}/`));
  for (const [file, contents] of data.files) {
    assert.deepEqual(
      readFileSync(deployedFile(checkout, shardUrl + file)),
      Buffer.from(contents),
    );
  }
  assert.equal(
    digest(readFileSync(deployedFile(checkout, `${shardUrl}shards.json`))),
    pin,
  );
}

async function requestShards(
  { mock },
  loader,
  { available, checkout, shardUrl },
) {
  const statuses = [];
  const fetch = mock.method(globalThis, "fetch", (url, { cache }) => {
    const file = deployedFile(checkout, url);
    const statusWhenPresent = cache === "reload" ? 200 : 503;
    const status = existsSync(file) ? statusWhenPresent : 404;
    const bytes = status === 200 ? readFileSync(file) : null;
    statuses.push(status);

    return Promise.resolve(new globalThis.Response(bytes, { status }));
  });
  const lookup = loader()(pone, dealer);
  assert.equal(await lookup(0, pone), null);
  const reloaded = await lookup(0, pone);
  assert.deepEqual(
    fetch.mock.calls.map(({ arguments: [url, options] }) => [
      url,
      options.cache,
    ]),
    [
      [`${shardUrl}${shardPaths[0]}`, "default"],
      [`${shardUrl}${shardPaths[0]}`, "reload"],
    ],
  );
  assert.deepEqual(statuses, available ? [503, 200] : [404, 404]);
  assert.equal(reloaded?.rowCount ?? null, available ? 0 : null);
}

for (const [name, base, serveBase, shared] of [
  ["production", production, production, false],
  ["preview with local shards", preview, preview, false],
  ["preview reusing production shards", preview, production, true],
]) {
  test(`builds and serves the pinned policy files for ${name}`, async (context) => {
    const data = fixture(context);
    const checkout = path.join(data.root, "pages-content");
    const shardUrl = serveBase + data.shardDirectory;
    const sharedUrl = shared ? shardUrl : null;
    const built = await buildLoader(context, data, {
      base,
      out: "dist",
      sharedUrl,
    });
    if (base === production) {
      applyProd(built.dist, checkout);
      assertAssets(data, checkout, shardUrl);
    } else {
      if (shared) {
        const prod = await buildLoader(context, data, {
          base: production,
          out: "prod",
        });
        applyProd(prod.dist, checkout);
        assertAssets(data, checkout, shardUrl);
      } else {
        writeFile(path.join(checkout, "index.html"), "production");
        assertAssets(data, built.dist, production + data.shardDirectory);
      }
      const result = publishPreview(data, checkout, {
        dist: built.dist,
        sharedUrl,
      });
      assert.equal(result.status, 0, result.stderr);
      assertAssets(data, checkout, shardUrl);
    }
    await requestShards(context, built.loader, {
      available: true,
      checkout,
      shardUrl,
    });
  });
}

test("rejects a preview reusing live A after production cached B and failed to deploy", async (context) => {
  const versionA = fixture(context);
  const versionB = fixture(context, 1);
  const live = path.join(versionA.root, "live");
  const checkout = path.join(versionA.root, "pages-content");
  const sharedUrl = production + versionA.shardDirectory;
  const built = await buildLoader(context, versionA, {
    base: preview,
    out: "dist",
    sharedUrl,
  });
  applyProd(versionA.publicDir, live);
  applyProd(versionB.publicDir, checkout);
  assertAssets(versionA, live, sharedUrl);
  const result = publishPreview(versionA, checkout, {
    dist: built.dist,
    sharedUrl,
  });
  assertAssets(versionB, checkout, production + versionB.shardDirectory);
  assert.equal(
    readFileSync(path.join(checkout, "index.html"), "utf8"),
    `production ${versionB.pin.index_sha256}`,
  );
  await requestShards(context, built.loader, {
    available: false,
    checkout,
    shardUrl: sharedUrl,
  });
  assert.notEqual(
    result.status,
    0,
    "The candidate was admitted even though both shard requests returned 404",
  );
  assert.match(result.stderr, /Refusing to publish preview/u);
});

for (const shared of [true, false]) {
  test(`rejects a ${shared ? "shared" : "local"} preview with a missing shard despite a matching manifest`, async (context) => {
    const data = fixture(context);
    const checkout = path.join(data.root, "pages-content");
    const sharedUrl = shared ? production + data.shardDirectory : null;
    const built = await buildLoader(context, data, {
      base: preview,
      out: "dist",
      sharedUrl,
    });
    applyProd(data.publicDir, checkout);
    rmSync(
      path.join(
        shared ? checkout : built.dist,
        data.shardDirectory,
        shardPaths[1],
      ),
    );

    const result = publishPreview(data, checkout, {
      dist: built.dist,
      sharedUrl,
    });
    assert.notEqual(
      result.status,
      0,
      "The candidate was admitted with a missing dealer shard",
    );
    assert.match(
      result.stderr,
      /Refusing to publish preview:.*dealer\/5_6_7_8\.bin\.gz/u,
    );
  });
}
