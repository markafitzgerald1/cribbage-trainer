import { DEALER, GO, PONE } from "./pegging";
import {
  FIRST_CHOICE,
  SECOND_CHOICE,
  blockedHand,
  costedNeverShard,
  costedRow,
  costedShard,
  firstMenu,
  leadingHand,
  playedHand,
  policyRow,
  policyShardAt,
  reviewedHand,
  secondMenu,
} from "./botHand.test.common";
import { Rank, parseHand } from "./Card";
import { describe, expect, it, jest } from "@jest/globals";
import type { BotShardLookup } from "./botHand";
import type { PolicyRow } from "./pegPolicyShard";
import { reviewPegging } from "./policyReview";

const afterGo = [Rank.TEN, Rank.KING, Rank.FOUR, GO] as const;
const reviewLeading = (...rows: Parameters<typeof policyShardAt>[0]) =>
  reviewPegging(leadingHand, () => policyShardAt(rows));
const missingShard = () => jest.fn<BotShardLookup>(() => null);
const secondRow = policyRow(secondMenu, [250, 750]);
const reviewRows = (first: PolicyRow | null) =>
  reviewPegging(reviewedHand, () =>
    policyShardAt([
      ...(first === null ? [] : [[FIRST_CHOICE, first] as const]),
      [SECOND_CHOICE, secondRow],
    ]),
  );
const kinds = async (first: PolicyRow | null) =>
  (await reviewRows(first))?.map(({ kind }) => kind);

describe("post-hand pegging review", () => {
  it("shows only the player's real choices with the count and every frequency", async () => {
    await expect(
      reviewRows(policyRow(firstMenu, [0, 100, 200, 700])),
    ).resolves.toMatchObject([
      {
        before: parseHand("QC"),
        card: { rank: Rank.JACK },
        cost: null,
        count: 10,
        isNever: false,
        kind: "rated",
        options: [
          { cost: null, frequency: 0, rank: Rank.ACE },
          { frequency: 100, rank: Rank.EIGHT },
          { frequency: 200, rank: Rank.NINE },
          { frequency: 700, rank: Rank.JACK },
        ],
      },
      {
        before: parseHand("QC,JC,QH,AC,5C"),
        card: { rank: Rank.EIGHT },
        count: 5,
        isNever: false,
        kind: "rated",
        options: [
          { frequency: 250, rank: Rank.EIGHT },
          { frequency: 750, rank: Rank.NINE },
        ],
      },
    ]);
  });

  it("rates no play after one the policy never makes", async () => {
    await expect(
      reviewRows(policyRow(firstMenu, [1000, 0, 0, 0])),
    ).resolves.toMatchObject([
      { isNever: true, kind: "rated" },
      { kind: "after-never" },
    ]);
  });

  it("gives the cost of the card played and of every other", async () => {
    await expect(
      reviewPegging(reviewedHand, () =>
        costedShard([0, 100, 200, 700], [2060, 31, 4, 0]),
      ),
    ).resolves.toMatchObject([
      {
        cost: 0,
        options: [
          { cost: 2060, frequency: 0, rank: Rank.ACE },
          { cost: 31, frequency: 100, rank: Rank.EIGHT },
          { cost: 4, frequency: 200, rank: Rank.NINE },
          { cost: 0, frequency: 700, rank: Rank.JACK },
        ],
      },
      { cost: 18, isNever: false },
    ]);
  });

  it("keeps the costs but not the frequencies after a play the policy never makes", async () => {
    await expect(
      reviewPegging(reviewedHand, () => costedNeverShard),
    ).resolves.toMatchObject([
      { cost: 62, isNever: true, options: { 0: { frequency: 1000 } } },
      {
        cost: 18,
        isNever: false,
        kind: "rated",
        options: [
          { cost: 18, frequency: null, rank: Rank.EIGHT },
          { cost: 0, frequency: null, rank: Rank.NINE },
        ],
      },
    ]);
  });

  it.each([
    { first: null, name: "an absent row" },
    {
      first: policyRow([Rank.ACE, Rank.JACK], [1000, 0]),
      name: "a row for another menu",
    },
  ])("calls $name missing and still rates the next play", async ({ first }) => {
    await expect(kinds(first)).resolves.toStrictEqual(["missing", "rated"]);
  });

  it("takes nothing from a row the opponent's own play cannot reach", async () => {
    await expect(
      kinds(policyRow(firstMenu, [1000, 0, 0, 0], false)),
    ).resolves.toStrictEqual(["unexpected", "rated"]);
  });

  it("stays off the policy for the rest of the hand after one such play", async () => {
    const lead = [Rank.TWO, Rank.THREE, Rank.FOUR, Rank.TEN];
    const shown = await reviewLeading(
      [[], costedRow(lead, [1000, 0, 0, 0], [0, 1, 2, 3])],
      [
        [Rank.TEN, Rank.KING],
        costedRow(lead.slice(0, -1), [1000, 0, 0], [0, 5, 6]),
      ],
      [afterGo, costedRow(lead.slice(0, 2), [400, 600], [0, 7])],
    );
    const unknown = { frequency: null };

    expect(shown).toMatchObject([
      { cost: 3, isNever: true },
      { cost: 6, isNever: false, options: [unknown, unknown, unknown] },
      { cost: 7, isNever: false, options: [unknown, unknown] },
    ]);
  });

  it("finds a choice that follows a go, on every card since the reset", async () => {
    const [ten, king, four] = afterGo.map((rank) => ({ rank }));

    await expect(
      reviewLeading([afterGo, policyRow([Rank.TWO, Rank.THREE], [400, 600])]),
    ).resolves.toMatchObject([
      { before: [], count: 0, kind: "missing" },
      { before: [ten, king], count: 20, kind: "missing" },
      {
        before: [ten, king, four],
        card: { rank: Rank.THREE },
        count: 24,
        kind: "rated",
      },
    ]);
  });

  it("lists what the player still held, with any card over 31 not playable", async () => {
    await expect(
      reviewPegging(blockedHand, () => policyShardAt([])),
    ).resolves.toMatchObject([
      {
        held: parseHand("AC,2C,9C,KC"),
        legal: [Rank.ACE, Rank.TWO, Rank.NINE, Rank.KING],
      },
      {
        count: 25,
        held: parseHand("AC,2C,9C"),
        legal: [Rank.ACE, Rank.TWO],
      },
    ]);
  });

  it.each([
    {
      hand: {
        discard: "AC,AD",
        keeps: ["5C,5D,QC,QH", "8C,9C,9S,JC"],
        playerSeat: DEALER,
        plays: "QC,9C,QH,9S,5C,JC,5D,8C",
      },
      plays: [
        { held: parseHand("8C,9C,9S,JC") },
        { held: parseHand("8C,9S,JC") },
        { held: parseHand("8C,JC") },
      ],
      what: "keeps in hand",
    },
    {
      hand: {
        discard: "AD,2D",
        keeps: ["2C,3C,4C,10D", "8C,9C,10C,JC"],
        playerSeat: PONE,
        plays: "10D,10C,2C,8C,3C,9C,4C,JC",
      },
      plays: [
        { before: [] },
        { before: parseHand("10D,10C"), count: 20 },
        { before: parseHand("10D,10C,2C,8C") },
      ],
      what: "names on the table",
    },
  ] as const)(
    "$what the very cards, not others of their rank",
    async ({ hand, plays }) => {
      await expect(
        reviewPegging(playedHand(hand), () => policyShardAt([])),
      ).resolves.toMatchObject(plays);
    },
  );

  it("asks for the player's own seat and keep, and reports a failed read as null", async () => {
    const lookup = missingShard();

    await expect(reviewPegging(reviewedHand, lookup)).resolves.toBeNull();
    expect(lookup.mock.calls).toStrictEqual([
      [reviewedHand.playerSeat, "A_8_9_J"],
    ]);
  });

  it("asks for nothing when every play was forced", async () => {
    const lookup = missingShard();
    const hand = playedHand({
      discard: "AD,2D",
      keeps: ["9C,9D,9H,9S", "8C,10C,QC,KC"],
      playerSeat: PONE,
      plays: "9C,10C,9D,KC,9H,QC,9S,8C",
    });

    await expect(reviewPegging(hand, lookup)).resolves.toStrictEqual([]);
    expect(lookup).not.toHaveBeenCalled();
  });
});
