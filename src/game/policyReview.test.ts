import {
  FIRST_CHOICE,
  SECOND_CHOICE,
  firstMenu,
  leadingHand,
  playedHand,
  policyRow,
  policyShardAt,
  reviewedHand,
  secondMenu,
} from "./botHand.test.common";
import { GO, PONE } from "./pegging";
import { describe, expect, it, jest } from "@jest/globals";
import type { BotShardLookup } from "./botHand";
import type { PolicyRow } from "./pegPolicyShard";
import { Rank } from "./Card";
import { reviewPegging } from "./policyReview";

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
        card: { rank: Rank.JACK },
        count: 10,
        isNever: false,
        kind: "rated",
        options: [
          { frequency: 0, rank: Rank.ACE },
          { frequency: 100, rank: Rank.EIGHT },
          { frequency: 200, rank: Rank.NINE },
          { frequency: 700, rank: Rank.JACK },
        ],
      },
      {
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

  it("finds a choice that follows a go", async () => {
    const afterGo = [Rank.TEN, Rank.KING, Rank.FOUR, GO] as const;
    const shard = policyShardAt([
      [afterGo, policyRow([Rank.TWO, Rank.THREE], [400, 600])],
    ]);

    await expect(
      reviewPegging(leadingHand, () => shard),
    ).resolves.toMatchObject([
      { count: 0, kind: "missing" },
      { count: 20, kind: "missing" },
      { card: { rank: Rank.THREE }, count: 24, kind: "rated" },
    ]);
  });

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
