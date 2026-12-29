import {
  type CostlyPlay,
  areCostlyPlaysUnsaved,
  costlyPlaysKey,
  findCostlyPlays,
  readCostlyPlays,
  recordCostlyPlays,
} from "./costlyPlays";
import { Rank, parseHand } from "../game/Card";
import {
  SECOND_CHOICE,
  costedNeverShard,
  costedRow,
  costedShard,
  leadingHand,
  policyRow,
  policyShardAt,
  reviewedHand,
  secondMenu,
} from "../game/botHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { smallCost, storeCostlyPlays } from "./costlyPlays.test.common";
import type { BotHandResult } from "../game/botHand";
import type { PolicyShard } from "../game/pegPolicyShard";
import { reviewPegging } from "../game/policyReview";

const LIMIT = 500;
const origin = { at: 5, handId: "hand", policy: "files" };
const findIn = async (hand: BotHandResult, shard: PolicyShard) =>
  findCostlyPlays(hand, (await reviewPegging(hand, () => shard)) ?? [], origin);

const play: CostlyPlay = { ...smallCost, ...origin };
const playOf = (handId: string) => ({ ...play, handId });
const handsStored = () => readCostlyPlays()?.map(({ handId }) => handId);
const refuseWrites = () => {
  const refused = jest.spyOn(Storage.prototype, "setItem");
  refused.mockImplementation(() => {
    throw new DOMException("Full", "QuotaExceededError");
  });
  return refused;
};

describe("plays worth recording", () => {
  it("describes each play that cost points, with every card before it", async () => {
    await expect(findIn(reviewedHand, costedNeverShard)).resolves.toStrictEqual(
      [
        play,
        {
          ...play,
          before: "QC,JC,QH,AC,5C",
          best: ["9"],
          cost: 0.18,
          played: "8C",
        },
      ],
    );
  });

  it("finds the card itself, not an earlier one of its rank", async () => {
    const [first, ...rest] = reviewedHand.plays;
    const [jack] = parseHand("JD");
    const review = await reviewPegging(reviewedHand, () => costedNeverShard);
    const plays = findCostlyPlays(
      { ...reviewedHand, plays: [{ ...first!, card: jack! }, ...rest] },
      review!,
      origin,
    );

    expect(plays[0]).toStrictEqual({ ...play, before: "JD" });
  });

  it("leaves out a play that cost nothing", async () => {
    const plays = await findIn(
      reviewedHand,
      costedShard([0, 3, 200, 797], [20, 31, 0, 0]),
    );

    expect(plays.map(({ played }) => played)).toStrictEqual(["8C"]);
  });

  it("leaves out plays without a cost, rated or not", async () => {
    await expect(
      findIn(
        reviewedHand,
        policyShardAt([[SECOND_CHOICE, policyRow(secondMenu, [250, 750])]]),
      ),
    ).resolves.toStrictEqual([]);
  });

  it("stores and reads back a lead from pone that cost the least there is", async () => {
    const menu = [Rank.TWO, Rank.THREE, Rank.FOUR, Rank.TEN];
    const lead = costedRow(menu, [500, 500, 0, 0], [0, 0, 7, 1]);
    localStorage.clear();
    recordCostlyPlays(
      origin.handId,
      await findIn(leadingHand, policyShardAt([[[], lead]])),
    );

    expect(readCostlyPlays()).toStrictEqual([
      {
        ...origin,
        before: "",
        best: ["2", "3"],
        cost: 0.01,
        keep: "2C,3C,4C,10C",
        played: "10C",
        seat: "pone",
      },
    ]);
  });
});

describe("the list of costly plays", () => {
  it("adds a hand's plays after earlier ones", () => {
    localStorage.clear();
    recordCostlyPlays("a", [playOf("a")]);
    recordCostlyPlays("b", [playOf("b"), playOf("b")]);

    expect(readCostlyPlays()).toStrictEqual([
      playOf("a"),
      playOf("b"),
      playOf("b"),
    ]);
  });

  it("replaces only the same hand when its review is retried", () => {
    storeCostlyPlays([playOf("a"), playOf("b")]);
    recordCostlyPlays("a", [playOf("a")]);

    expect(handsStored()).toStrictEqual(["b", "a"]);

    recordCostlyPlays("a", []);

    expect(handsStored()).toStrictEqual(["b"]);
  });

  it("writes nothing for a hand that cost nothing", () => {
    storeCostlyPlays([playOf("a")]);
    using write = jest.spyOn(Storage.prototype, "setItem");
    recordCostlyPlays("b", []);

    expect(write).not.toHaveBeenCalled();
  });

  it("drops the oldest plays past the limit, and stays small", () => {
    storeCostlyPlays(
      Array.from({ length: LIMIT }, (_, index) => ({
        ...play,
        at: Number.MAX_SAFE_INTEGER,
        before: "10C,10D,10H,10S,9C,9D,9H",
        best: ["10", "9", "8"],
        handId: `${index}`.padStart(crypto.randomUUID().length, "0"),
        keep: "10C,10D,10H,JC",
        policy: "f".repeat(64),
      })),
    );
    recordCostlyPlays("latest", [playOf("latest")]);
    const stored = handsStored();

    expect(stored).toHaveLength(LIMIT);
    expect(stored?.at(-1)).toBe("latest");
    expect(Number(stored?.at(0))).toBe(1);
    // Far below the few million characters browsers allow a site.
    expect(localStorage.getItem(costlyPlaysKey)?.length).toBeLessThan(200_000);
  });

  it.each([
    { at: "5" },
    { at: -1 },
    { before: "QC,QC" },
    { before: 1 },
    { best: "A" },
    { best: [] },
    { best: ["1"] },
    { cost: null },
    { cost: -1 },
    { handId: 1 },
    { keep: "AC,8C,JC" },
    { keep: "no cards" },
    { keep: [play.keep] },
    { before: [play.before] },
    { played: "QC" },
    { policy: null },
    { seat: "crib" },
  ])("skips a stored play with %j and keeps the rest", (damage) => {
    storeCostlyPlays([{ ...play, ...damage }, null, playOf("good")]);

    expect(handsStored()).toStrictEqual(["good"]);
  });

  it("keeps details a later build adds to a play", () => {
    const later = { ...play, practiced: 3 };
    storeCostlyPlays([later]);
    recordCostlyPlays("b", [playOf("b")]);

    expect(readCostlyPlays()).toStrictEqual([later, playOf("b")]);
  });

  it("leaves a newer build's list untouched", () => {
    storeCostlyPlays([play], 2);
    const before = localStorage.getItem(costlyPlaysKey);
    recordCostlyPlays("b", [playOf("b")]);

    expect(localStorage.getItem(costlyPlaysKey)).toBe(before);
    expect(readCostlyPlays()).toBeNull();
  });

  it("keeps everything already stored when storage is full", () => {
    localStorage.clear();
    localStorage.setItem("other", "kept");
    storeCostlyPlays([playOf("a")]);
    using refused = refuseWrites();
    recordCostlyPlays("b", [playOf("b")]);

    expect(refused).toHaveBeenCalledTimes(1);
    expect(handsStored()).toStrictEqual(["a"]);
    expect(localStorage.getItem("other")).toBe("kept");
    expect(areCostlyPlaysUnsaved()).toBe(true);

    refused.mockRestore();
    recordCostlyPlays("b", [playOf("b")]);

    expect(areCostlyPlaysUnsaved()).toBe(false);
  });
});
