/** @jest-environment node */
/* jscpd:ignore-start */
import * as policyShard from "./pegPolicyShard";
import { DEALER, PONE } from "./pegging";
import { describe, expect, it, jest } from "@jest/globals";
import { createPolicyShardLoader } from "./pegPolicyShardLoader";
import { gzipSync } from "node:zlib";
import { index_sha256 as indexDigest } from "../policy-shards.json";
/* jscpd:ignore-end */

const PONE_KEEP = "A_2_3_4";
const DEALER_KEEP = "5_6_7_8";
const NEXT_KEEP = "9_T_J_Q";

// One opening row, zero-based ranks 0 and 1, with 1000 and 0 counts.
const OPENING_ROW = Buffer.from(
  "43505331010000000000000000000000000100000201e8030000",
  "hex",
);
const compressedBody = (data: Uint8Array = OPENING_ROW) =>
  Uint8Array.from(gzipSync(data));
const shardResponse = () => new Response(compressedBody());
const fetchShardResponse = () => Promise.resolve(shardResponse());
const requestCacheModes = (requests: jest.SpiedFunction<typeof fetch>) =>
  requests.mock.calls.map(([, options]) => options?.cache);
const readAttempts = (
  read: () => ReturnType<
    ReturnType<ReturnType<typeof createPolicyShardLoader>>
  >,
  count: number,
) =>
  Array.from({ length: count }).reduce<
    Promise<ReadonlyArray<Awaited<ReturnType<typeof read>>>>
  >(
    (previous) =>
      previous.then(async (results) => [
        ...results,
        await Promise.resolve(read()),
      ]),
    Promise.resolve([]),
  );

const mockShardFetch = () =>
  jest.spyOn(globalThis, "fetch").mockImplementation(fetchShardResponse);

// The first switch leaves an old hand's request running for its review.
const switchTwice = (forHand: ReturnType<typeof createPolicyShardLoader>) => {
  forHand(NEXT_KEEP, DEALER_KEEP);
  forHand(NEXT_KEEP, DEALER_KEEP);
};

describe("policy shard loader", () => {
  it("parses a body already decoded by fetch when the server uses Content-Encoding", async () => {
    expect.hasAssertions();

    using requests = mockShardFetch().mockResolvedValueOnce(
      new Response(Uint8Array.from(OPENING_ROW), {
        headers: { "Content-Encoding": "gzip" },
      }),
    );
    const lookup = createPolicyShardLoader()(PONE_KEEP, DEALER_KEEP);

    expect((await lookup(PONE, PONE_KEEP))?.lookup(0)?.counts).toStrictEqual([
      1000, 0,
    ]);
    expect(requests).toHaveBeenCalledTimes(1);
  });

  it("uses the build-time shard URL for a preview sharing production files", async () => {
    expect.hasAssertions();

    using requests = mockShardFetch();
    const environment = jest.replaceProperty(process, "env", {
      ...process.env,
      VITE_POLICY_SHARDS_URL:
        "/cribbage-trainer/pegging-policy-shards/version/",
    });
    try {
      const lookup = createPolicyShardLoader()(PONE_KEEP, DEALER_KEEP);
      await lookup(PONE, PONE_KEEP);
    } finally {
      environment.restore();
    }

    expect(requests.mock.lastCall?.[0]).toBe(
      "/cribbage-trainer/pegging-policy-shards/version/pone/A_2_3_4.bin.gz",
    );
  });

  it("fetches only requested seat and keep pairs and shares their cached results", async () => {
    expect.hasAssertions();

    using requests = mockShardFetch();
    const lookup = createPolicyShardLoader()(PONE_KEEP, DEALER_KEEP);

    expect([
      lookup(PONE, DEALER_KEEP),
      requests.mock.calls.length,
    ]).toStrictEqual([null, 0]);

    const first = lookup(PONE, PONE_KEEP);

    expect(lookup(PONE, PONE_KEEP)).toBe(first);

    const shard = await first;
    const second = lookup(DEALER, DEALER_KEEP);
    const dealerShard = await second;

    expect([shard?.lookup(0)?.counts, dealerShard?.rowCount]).toStrictEqual([
      [1000, 0],
      1,
    ]);
    expect(lookup(DEALER, DEALER_KEEP)).toBe(second);

    const pinnedPath = `/pegging-policy-shards/${indexDigest}`;

    expect(requests.mock.calls.map(([url]) => url)).toStrictEqual([
      `${pinnedPath}/pone/A_2_3_4.bin.gz`,
      `${pinnedPath}/dealer/5_6_7_8.bin.gz`,
    ]);
  });

  it("returns null without fetching a forced keep or an invalid asset key", () => {
    expect.hasAssertions();

    const forForcedHand = createPolicyShardLoader();
    using requests = mockShardFetch();
    const lookup = forForcedHand("A_A_A_A", "../outside");

    expect(lookup(PONE, "A_A_A_A")).toBeNull();
    expect(lookup(DEALER, "../outside")).toBeNull();
    expect(requests).not.toHaveBeenCalled();
  });

  const failedResponses = [
    [
      "HTTP status",
      () => Promise.resolve(new Response(compressedBody(), { status: 404 })),
    ],
    ["missing body", () => Promise.resolve(new Response(null))],
    [
      "invalid gzip",
      () => Promise.resolve(new Response(Uint8Array.of(0x1f, 0x8b, 0))),
    ],
    [
      "invalid payload",
      () => Promise.resolve(new Response(compressedBody(Uint8Array.of(0)))),
    ],
    [
      "network error",
      () => Promise.reject(new TypeError("network unavailable")),
    ],
  ] as const;

  it.each(failedResponses)(
    "retries after %s with cache reload",
    async (_name, fail) => {
      expect.hasAssertions();

      using requests = mockShardFetch().mockImplementationOnce(fail);
      const lookup = createPolicyShardLoader("/preview/")(
        PONE_KEEP,
        DEALER_KEEP,
      );

      await expect(
        Promise.resolve(lookup(PONE, PONE_KEEP)),
      ).resolves.toBeNull();
      await expect(
        Promise.resolve(lookup(PONE, PONE_KEEP)),
      ).resolves.toMatchObject({ rowCount: 1 });
      expect(requestCacheModes(requests)).toStrictEqual(["default", "reload"]);
    },
  );

  it("keeps retrying after repeated failures with cache reload until a shard loads", async () => {
    expect.hasAssertions();

    const unavailable = () =>
      Promise.resolve(new Response(compressedBody(), { status: 503 }));
    using requests = mockShardFetch()
      .mockImplementationOnce(unavailable)
      .mockImplementationOnce(unavailable);
    const forHand = createPolicyShardLoader();
    const lookup = forHand(PONE_KEEP, DEALER_KEEP);

    const attempts = await readAttempts(() => lookup(PONE, PONE_KEEP), 4);
    const loaded = expect.objectContaining({ rowCount: 1 });

    expect(attempts).toStrictEqual([null, null, loaded, loaded]);
    expect(requestCacheModes(requests)).toStrictEqual([
      "default",
      "reload",
      "reload",
    ]);

    const next = forHand(PONE_KEEP, NEXT_KEEP);

    await expect(Promise.resolve(next(PONE, PONE_KEEP))).resolves.toMatchObject(
      {
        rowCount: 1,
      },
    );
    expect(requests.mock.lastCall?.[1]?.cache).toBe("default");
  });

  it("ends the previous hand's lookup but delivers what it was still loading", async () => {
    expect.hasAssertions();

    const delivery: { resolve: ((response: Response) => void) | null } = {
      resolve: null,
    };
    const delayed = new Promise<Response>((resolve) => {
      delivery.resolve = resolve;
    });
    using requests = mockShardFetch()
      .mockImplementationOnce(fetchShardResponse)
      .mockReturnValueOnce(delayed);
    const forHand = createPolicyShardLoader("/preview/");
    const earlier = forHand(PONE_KEEP, DEALER_KEEP);
    const first = await earlier(PONE, PONE_KEEP);
    const unfinished = Promise.resolve(earlier(DEALER, DEALER_KEEP));
    const current = forHand(PONE_KEEP, NEXT_KEEP);
    const previousRequest = requests.mock.calls.at(1);

    expect([
      previousRequest?.[1]?.signal?.aborted,
      earlier(PONE, PONE_KEEP),
    ]).toStrictEqual([false, null]);

    delivery.resolve?.(shardResponse());
    const replacement = await current(PONE, PONE_KEEP);

    await expect(unfinished).resolves.toMatchObject({ rowCount: 1 });
    expect([first?.rowCount, replacement?.rowCount]).toStrictEqual([1, 1]);
    expect(replacement).not.toBe(first);
    expect([
      requests.mock.calls.length,
      requests.mock.lastCall?.[0],
    ]).toStrictEqual([3, "/preview/pone/A_2_3_4.bin.gz"]);
  });

  const stalledReads: ReadonlyArray<
    [
      string,
      (
        body: ReadableStream<Uint8Array<ArrayBuffer>>,
        requests: ReturnType<typeof mockShardFetch>,
        blobStream: jest.SpiedFunction<Blob["stream"]>,
      ) => void,
    ]
  > = [
    [
      "response",
      (body, requests) => requests.mockResolvedValueOnce(new Response(body)),
    ],
    [
      "decompression",
      (body, _requests, blobStream) => blobStream.mockReturnValue(body),
    ],
  ];

  it.each(stalledReads)(
    "cancels stalled %s two hands later",
    async (_stage, stall) => {
      expect.hasAssertions();

      let notifyRead: (() => void) | null = null;
      const reading = new Promise<void>((resolve) => {
        notifyRead = resolve;
      });
      const cancel = jest.fn<() => void>();
      const body = new ReadableStream<Uint8Array<ArrayBuffer>>(
        { cancel, pull: () => notifyRead?.() },
        { highWaterMark: 0 },
      );
      using requests = mockShardFetch();
      using blobStream = jest.spyOn(Blob.prototype, "stream");
      stall(body, requests, blobStream);
      const forHand = createPolicyShardLoader();
      const lookup = forHand(PONE_KEEP, DEALER_KEEP);
      const pending = Promise.resolve(lookup(PONE, PONE_KEEP));

      await reading;
      switchTwice(forHand);

      expect(requests).toHaveBeenCalledTimes(1);
      await expect(pending).resolves.toBeNull();
      expect(cancel).toHaveBeenCalledTimes(1);
    },
  );

  const switchImmediately = (switchHands: () => void) => switchHands();

  it.each([
    [
      "decoded",
      "before parsing",
      { parseCalls: 0, precedingReads: [], scheduleSwitch: switchImmediately },
    ],
    [
      "decoded",
      "before publishing",
      {
        parseCalls: 1,
        precedingReads: [],
        scheduleSwitch: (switchHands: () => void) =>
          Promise.resolve().then(switchHands),
      },
    ],
    [
      "gzip",
      "before parsing",
      {
        parseCalls: 0,
        precedingReads: [compressedBody().buffer],
        scheduleSwitch: switchImmediately,
      },
    ],
  ] as const)(
    "drops a fully read %s shard if the hand switches twice %s",
    async (
      _encoding,
      _timing,
      { precedingReads, scheduleSwitch, parseCalls },
    ) => {
      expect.hasAssertions();

      using reading = jest.spyOn(Response.prototype, "arrayBuffer");
      for (const bytes of precedingReads) {
        reading.mockResolvedValueOnce(bytes);
      }
      const started = new Promise<(bytes: ArrayBuffer) => void>((notify) => {
        reading.mockImplementationOnce(() => {
          const payload = new Promise<ArrayBuffer>((resolve) => {
            notify(resolve);
          });
          return payload;
        });
      });
      using requests = mockShardFetch();
      using parse = jest.spyOn(policyShard, "parsePolicyShard");
      const forHand = createPolicyShardLoader();
      const pending = forHand(PONE_KEEP, DEALER_KEEP)(PONE, PONE_KEEP);

      const finishRead = await started;
      finishRead(Uint8Array.from(OPENING_ROW).buffer);
      await scheduleSwitch(() => switchTwice(forHand));

      await expect(Promise.resolve(pending)).resolves.toBeNull();
      expect(parse).toHaveBeenCalledTimes(parseCalls);
      expect(requests).toHaveBeenCalledTimes(1);
    },
  );
});
