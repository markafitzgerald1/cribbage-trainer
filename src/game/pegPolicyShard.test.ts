import {
  type PolicyRow,
  drawPolicyRank,
  parsePolicyShard,
} from "./pegPolicyShard";
import { describe, expect, it } from "@jest/globals";
import type { Rank } from "./Card";

const bytesOf =
  (size: number) =>
  (...values: number[]): number[] =>
    values.flatMap((value) =>
      Array.from(
        { length: size },
        (_, index) => Math.floor(value / 256 ** index) % 256,
      ),
    );

const uint16s = bytesOf(2);
const uint32 = bytesOf(4);
const uint64 = bytesOf(8);

const charCodes = (text: string): number[] =>
  Array.from(text, (character) => character.charCodeAt(0));

// Each event is rank plus one, oldest in the lowest four bits.
const ACE_THEN_THREE = 0x31;

// A two-row shard in the documented layout; the simulate-cribbage-games exporter's tests build these same bytes.
const COLUMNS = [
  ...uint32(2),
  // History deltas: the opening lead, then after an ace and a three.
  ...uint64(0, ACE_THEN_THREE),
  // Four zero-based rank slots per row: a three or a six, then an ace, four or ten.
  ...[2, 5, 0, 0, 0, 3, 9, 0],
  // How many of each row's slots are filled.
  ...[2, 3],
  // Only the first row is in the policy's support.
  ...[1, 0],
  // Plays per thousand: always the three, then the ace a quarter and the ten three quarters of the time.
  ...uint16s(1000, 0, 250, 0, 750),
];
const PINNED = [...charCodes("CPS1"), ...COLUMNS];
const COSTS_AT = PINNED.length;
const NO_COST = 65535;
// Version 2 adds each card's cost: the six is 0.31 worse, and 65535 marks the unsupported row.
const withCosts = (...costs: number[]): Uint8Array =>
  Uint8Array.from([...charCodes("CPS2"), ...COLUMNS, ...uint16s(...costs)]);
const PINNED_COSTS = withCosts(0, 31, NO_COST, NO_COST, NO_COST);

const payload = (bytes: number[]): Uint8Array => Uint8Array.from(bytes);

const withByte = (index: number, value: number): Uint8Array => {
  const bytes = [...PINNED];
  bytes.splice(index, 1, value);
  return payload(bytes);
};

const RANKS_AT = 24;
const WIDTHS_AT = 32;
const SUPPORT_AT = 34;
const FIRST_DELTA_AT = 8;
const SECOND_DELTA_AT = 16;

const withDeltas = (first: number, second: number): Uint8Array => {
  const bytes = [...PINNED];
  bytes.splice(FIRST_DELTA_AT, 8, ...uint64(first));
  bytes.splice(SECOND_DELTA_AT, 8, ...uint64(second));
  return payload(bytes);
};

// The largest key a history can spell: thirteen events, every one the go token (14), filling 52 bits.
// No legal hand says go thirteen times running; the key exists to check values past 32 bits read back exactly.
const THIRTEEN_GOES = Array.from(
  { length: 13 },
  (_, index) => 14 * 16 ** index,
).reduce((sum, value) => sum + value);

const WIDTH_FOUR_ROW = [
  ...charCodes("CPS1"),
  ...uint32(1),
  ...uint64(0),
  ...[0, 3, 9, 12],
  ...[4, 0],
  ...uint16s(0, 250, 750, 0),
];

const asRanks = (values: readonly number[]): readonly Rank[] =>
  values as readonly Rank[];

const pinnedRow = (): PolicyRow =>
  parsePolicyShard(payload(PINNED))?.lookup(ACE_THEN_THREE) as PolicyRow;

describe("pegging policy shard", () => {
  it.each([
    { bytes: payload(PINNED), costs: null, name: "version 1, without costs" },
    { bytes: PINNED_COSTS, costs: [0, 31], name: "version 2, with costs" },
  ])("reads the pinned rows of $name", ({ bytes, costs }) => {
    expect.hasAssertions();

    const shard = parsePolicyShard(bytes);

    expect(shard?.rowCount).toBe(2);
    expect(shard?.lookup(0)).toStrictEqual({
      costs,
      counts: [1000, 0],
      ranks: [2, 5],
      supported: true,
    });
    expect(shard?.lookup(ACE_THEN_THREE)).toStrictEqual({
      costs: null,
      counts: [250, 0, 750],
      ranks: [0, 3, 9],
      supported: false,
    });
    expect(shard?.lookup(0x30)).toBeNull();
    expect(shard?.lookup(0x32)).toBeNull();
  });

  it.each([
    {
      costs: [2060, 0, 255, 0, 65534],
      name: "each supported row, in both bytes",
      rows: [
        [2060, 0],
        [255, 0, 65534],
      ],
      support: [1, 1],
    },
    {
      costs: [NO_COST, NO_COST, 255, 0, 0],
      name: "the row after an unsupported one, with a tie",
      rows: [null, [255, 0, 0]],
      support: [0, 1],
    },
  ])("gives its own costs to $name", ({ costs, rows, support }) => {
    expect.hasAssertions();

    const bytes = withCosts(...costs);
    bytes.set(support, SUPPORT_AT);
    const shard = parsePolicyShard(bytes);

    expect(
      [0, ACE_THEN_THREE].map((key) => shard?.lookup(key)?.costs),
    ).toStrictEqual(rows);
  });

  it("reads a slice of a larger buffer at its own offset", () => {
    expect.hasAssertions();

    const buffer = new Uint8Array(PINNED.length + 8);
    buffer.set(PINNED, 3);

    expect(
      parsePolicyShard(new Uint8Array(buffer.buffer, 3, PINNED.length))?.lookup(
        ACE_THEN_THREE,
      )?.ranks,
    ).toStrictEqual([0, 3, 9]);
  });

  it("adds each delta to the previous history", () => {
    expect.hasAssertions();

    const shard = parsePolicyShard(withByte(FIRST_DELTA_AT, 1));

    expect(shard?.lookup(1)?.ranks).toStrictEqual([2, 5]);
    expect(shard?.lookup(0x32)?.ranks).toStrictEqual([0, 3, 9]);
    expect(shard?.lookup(ACE_THEN_THREE)).toBeNull();
  });

  it("reads the high word of a history delta", () => {
    expect.hasAssertions();

    const shard = parsePolicyShard(withDeltas(0, THIRTEEN_GOES));

    expect(shard?.lookup(THIRTEEN_GOES)?.ranks).toStrictEqual([0, 3, 9]);
  });

  it("reads a row of four legal ranks", () => {
    expect.hasAssertions();

    expect(parsePolicyShard(payload(WIDTH_FOUR_ROW))?.lookup(0)).toStrictEqual({
      costs: null,
      counts: [0, 250, 750, 0],
      ranks: [0, 3, 9, 12],
      supported: false,
    });
  });

  it.each([
    { name: "a history past thirteen events", second: 0x11111111111111 - 1 },
    { name: "an empty event inside a history", second: 0x100 },
  ])("refuses $name", ({ second }) => {
    expect.hasAssertions();
    expect(parsePolicyShard(withDeltas(1, second))).toBeNull();
  });

  it.each([
    { bytes: payload(PINNED.slice(0, 7)), name: "a truncated header" },
    { bytes: withByte(0, 0x44), name: "another magic" },
    { bytes: withByte(4, 3), name: "a row count the columns cannot hold" },
    { bytes: payload([...PINNED, 0]), name: "a trailing byte" },
    { bytes: payload(PINNED.slice(0, -1)), name: "truncated counts" },
    { bytes: withByte(SECOND_DELTA_AT, 0), name: "a repeated history" },
    { bytes: withByte(WIDTHS_AT, 1), name: "a width below two" },
    { bytes: withByte(WIDTHS_AT, 5), name: "a width above four" },
    { bytes: withByte(SUPPORT_AT, 2), name: "a support byte above one" },
    { bytes: withByte(RANKS_AT, 5), name: "ranks out of order" },
    { bytes: withByte(RANKS_AT + 6, 13), name: "a rank past king" },
    { bytes: withByte(RANKS_AT + 3, 4), name: "padding after the ranks" },
    {
      bytes: withByte(SUPPORT_AT + 2, 0xe9),
      name: "counts not summing to 1000",
    },
    {
      bytes: withCosts(1, 31, NO_COST, NO_COST, NO_COST),
      name: "no best card",
    },
    {
      bytes: withCosts(0, NO_COST, NO_COST, NO_COST, NO_COST),
      name: "a cost left out",
    },
    {
      bytes: withCosts(0, 31, NO_COST, 0, NO_COST),
      name: "an unsupported cost",
    },
    {
      bytes: withCosts(0, 31, NO_COST, 5, NO_COST),
      name: "an unsupported nonzero cost",
    },
    { bytes: withCosts(0, 31, NO_COST, NO_COST), name: "too few costs" },
    { bytes: withCosts(), name: "no costs at all" },
    { bytes: PINNED_COSTS.slice(0, -1), name: "half a cost" },
    {
      bytes: payload([...PINNED_COSTS, 255]),
      name: "a byte too many",
    },
    {
      bytes: payload([...charCodes("CPS2"), ...COLUMNS, 0, 31, 255, 255, 255]),
      name: "the unpublished draft's one-byte costs",
    },
    {
      bytes: payload([...PINNED, ...PINNED_COSTS.slice(COSTS_AT)]),
      name: "costs under version 1's magic",
    },
    {
      bytes: payload([...charCodes("CPS3"), ...COLUMNS]),
      name: "a later version without costs",
    },
    {
      bytes: payload([...charCodes("CPS3"), ...PINNED_COSTS.slice(4)]),
      name: "a later version with costs",
    },
  ])("refuses $name", ({ bytes }) => {
    expect.hasAssertions();
    expect(parsePolicyShard(bytes)).toBeNull();
  });

  it.each([
    { draw: 0, expected: 0 },
    { draw: 249, expected: 0 },
    { draw: 250, expected: 9 },
    { draw: 999, expected: 9 },
  ])(
    "draws rank $expected for $draw, never a zero count",
    ({ draw, expected }) => {
      expect.hasAssertions();

      expect(drawPolicyRank(pinnedRow(), asRanks([0, 3, 9]), draw)).toBe(
        expected,
      );
    },
  );

  const withHole = (values: number[], hole: number): number[] => {
    const holey = [...values];
    Reflect.deleteProperty(holey, hole);
    return holey;
  };

  it.each([
    {
      counts: [250, 0, 0, 0],
      name: "counts short of 1000",
      ranks: [0, 3, 9, 12],
    },
    {
      counts: [250, 750, 0],
      name: "fewer counts than ranks",
      ranks: [0, 3, 9, 12],
    },
    {
      counts: withHole([250, 0, 750, 0], 1),
      name: "a missing count",
      ranks: [0, 3, 9, 12],
    },
    {
      counts: [250, -250, 1000, 0],
      name: "a negative count",
      ranks: [0, 3, 9, 12],
    },
    {
      counts: [250, 0, 750, 0],
      name: "a missing rank",
      ranks: withHole([0, 3, 9, 12], 3),
    },
  ])("refuses a hand-built row with $name", ({ counts, ranks }) => {
    expect.hasAssertions();

    const row: PolicyRow = {
      costs: null,
      counts,
      ranks: asRanks(ranks),
      supported: true,
    };

    expect(() => drawPolicyRank(row, asRanks([0, 3, 9, 12]), 250)).toThrow(
      "does not fit",
    );
  });

  it("refuses a hole shared by the stored and legal menus", () => {
    expect.hasAssertions();

    const menu = asRanks(withHole([0, 3, 9, 12], 1));
    const row: PolicyRow = {
      costs: null,
      counts: [250, 750, 0, 0],
      ranks: menu,
      supported: true,
    };

    expect(() => drawPolicyRank(row, menu, 250)).toThrow("does not fit");
  });

  it.each([
    { draw: 0, legal: asRanks([0, 3]), name: "a menu narrower than stored" },
    { draw: 0, legal: asRanks([0, 3, 8]), name: "a different menu" },
    { draw: 1000, legal: asRanks([0, 3, 9]), name: "a draw of 1000" },
    { draw: -1, legal: asRanks([0, 3, 9]), name: "a negative draw" },
    { draw: 0.5, legal: asRanks([0, 3, 9]), name: "a fractional draw" },
  ])("refuses $name", ({ draw, legal }) => {
    expect.hasAssertions();

    expect(() => drawPolicyRank(pinnedRow(), legal, draw)).toThrow(
      "does not fit",
    );
  });
});
