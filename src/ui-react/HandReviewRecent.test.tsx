/* jscpd:ignore-start */
import "@testing-library/jest-dom/jest-globals";
import {
  FIRST_CHOICE,
  SECOND_CHOICE,
  costedNeverShard,
  costedRow,
  emptyBotShard,
  firstMenu,
  playedHand,
  policyRow,
  policyShardAt,
  reviewedHand,
  secondMenu,
} from "../game/botHand.test.common";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { costlyPlaysKey, readCostlyPlays } from "../ui/costlyPlays";
import { describe, expect, it, jest } from "@jest/globals";
import { playLossesKey, readHandLosses } from "../ui/playLosses";
import type { BotShardLookup } from "../game/botHand";
import { DEALER } from "../game/pegging";
import { mountLatestReview } from "./HandReview.test.common";
import { policyFilesId } from "../game/pegPolicyShardLoader";
/* jscpd:ignore-end */

type Losses = readonly [discard: number, pegging: number | null];

const mountAfter = async (
  earlier: readonly Losses[],
  lookup: BotShardLookup = () => costedNeverShard,
  { hand = reviewedHand, version = 1 } = {},
) => {
  localStorage.setItem(
    playLossesKey,
    JSON.stringify({
      items: earlier.map(([discard, pegging], index) => ({
        discard,
        id: `${index}`,
        pegging,
      })),
      version,
    }),
  );
  await mountLatestReview(lookup, hand);
};
const storedLatest = () => readHandLosses()?.at(-1);
const recentHands = () =>
  screen.queryByRole("region", {
    hidden: true,
    name: "Recent hands against the bot",
  });

const reviewLine = () => screen.getByText(/^Analysis: /u);

// Its discard trails the best by less than 0.01, and its two costs are 0.62 and 0.18.
const expectStored = (
  pegging: number | null,
  discard: unknown = expect.closeTo(0.0001, 4),
) =>
  waitFor(
    () => {
      expect(storedLatest()).toStrictEqual({
        at: expect.any(Number),
        discard,
        id: "latest",
        pegging,
      });
    },
    { timeout: 10_000 },
  );

const mountUnrated = async (earlier: readonly Losses[]) => {
  const lookup = jest
    .fn<BotShardLookup>(() => costedNeverShard)
    .mockReturnValueOnce(null);
  await mountAfter(earlier, lookup);
  await screen.findByText("Try again");
  await expectStored(null);
  return async () => {
    await act(() =>
      Promise.resolve(fireEvent.click(screen.getByText("Try again"))),
    );
    await expectStored(0.8);
  };
};

describe("average losses over recent hands", () => {
  it("shows only the one figure when 20 hands exist", async () => {
    await mountAfter([[50, 50], ...Array<Losses>(18).fill([0, 0.8])]);
    await expectStored(0.8);

    expect(recentHands()).toHaveTextContent(/All 20.*2\.50.*3\.26/u);
    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(2);
  });

  it.each([
    {
      earlier: [[1, 0.4]],
      lookup: costedNeverShard,
      pegging: 0.8,
      shown: /All 2.*0\.50.*0\.60/u,
      what: "both averages over every hand",
    },
    {
      earlier: [
        [1, 0.4],
        [0.5, null],
      ],
      lookup: costedNeverShard,
      pegging: 0.8,
      shown: /All 3.*0\.50.*0\.60.*\(2 rated\)/u,
      what: "pegging only over the hands where every play was rated",
    },
    {
      earlier: [[1, null]],
      lookup: costedNeverShard,
      pegging: 0.8,
      shown: /All 2.*0\.50.*0\.80.*\(1 rated\)/u,
      what: "that pegging covers this hand alone",
    },
    {
      earlier: [[0, 0]],
      lookup: costedNeverShard,
      pegging: 0.8,
      shown: /All 2.*< 0\.01less than 0\.01 points.*0\.40/u,
      what: "a tiny average in words a screen reader can say",
    },
    {
      earlier: [[50, 50], ...Array<Losses>(19).fill([0, 0.8])],
      lookup: costedNeverShard,
      pegging: 0.8,
      shown: /Last 20.*< 0\.01.*0\.80.*All 21.*2\.38.*3\.14/u,
      what: "the newest 20 beside all recorded hands once more than 20 exist",
    },
    {
      earlier: [
        ...Array<Losses>(4).fill([3.25, 0.2]),
        [8.25, null],
        ...Array<Losses>(15).fill([0, 0.8]),
        ...Array<Losses>(4).fill([1, null]),
      ],
      lookup: costedNeverShard,
      pegging: 0.8,
      shown:
        /Last 20.*0\.20.*0\.80.*\(16 rated\)All 25.*1\.01.*0\.68.*\(20 rated\)/u,
      what: "unrated pegging counted separately in last 20 and all stored hands",
    },
    {
      earlier: [
        ...Array<Losses>(4).fill([1, 0.5]),
        ...Array<Losses>(19).fill([0, null]),
      ],
      lookup: policyShardAt([]),
      pegging: null,
      shown: /Last 20.*< 0\.01.*not ratedAll 24.*0\.17.*0\.50.*\(4 rated\)/u,
      what: "rated older hands in all stored even when the last 20 have no rated pegging",
    },
  ] as const)("shows $what", async ({ earlier, lookup, pegging, shown }) => {
    await mountAfter(earlier, () => lookup);
    await expectStored(pegging);

    expect(recentHands()).toHaveTextContent(shown);
    expect(reviewLine()).not.toHaveTextContent(/Per hand/u);
  });

  it.each([
    {
      hand: playedHand({
        discard: "AC,AD",
        keeps: ["5C,5D,QC,QH", "8C,9C,9S,JC"],
        playerSeat: DEALER,
        plays: "QC,JC,QH,5C,8C,5D,9C,9S",
      }),
      pegging: null,
      what: "no discard loss for the best discard",
    },
    {
      hand: playedHand({
        discard: "AD,2D",
        keeps: ["9C,9D,9H,9S", "KC,KD,KH,KS"],
        playerSeat: DEALER,
        plays: "9C,KC,9D,KD,9H,KH,9S,KS",
      }),
      pegging: 0,
      what: "no pegging loss when every play was forced",
    },
  ])("stores $what", async ({ hand, pegging }) => {
    await mountAfter([], () => emptyBotShard, { hand });
    await expectStored(pegging, 0);

    expect(readHandLosses()).toHaveLength(1);
  });

  it("includes the first hand in the averages", async () => {
    await mountAfter([]);
    await expectStored(0.8);

    expect(recentHands()).toHaveTextContent(/All 1.*< 0\.01.*0\.80/u);
    expect(screen.getAllByRole("table", { hidden: true })).toHaveLength(1);
  });

  it.each([
    {
      rows: [[SECOND_CHOICE, costedRow(secondMenu, [250, 750], [18, 0])]],
      what: "one play was not rated",
    },
    {
      rows: [
        [SECOND_CHOICE, policyRow(secondMenu, [250, 750])],
        [FIRST_CHOICE, policyRow(firstMenu, [0, 0, 0, 1000])],
      ],
      what: "the policy file has no costs",
    },
  ] as const)(
    "keeps pegging unknown, not zero, when $what",
    async ({ rows }) => {
      await mountAfter([[1, null]], () => policyShardAt(rows));
      await screen.findByText("Points lost per hand (a guide)");
      await expectStored(null);

      expect(recentHands()).toHaveTextContent(/All 2.*not rated/u);
    },
  );

  it("replaces a hand rated only after Try again", async () => {
    const retry = await mountUnrated([[1, 0.4]]);

    expect(recentHands()).toHaveTextContent(/All 2.*0\.40 points \(1 rated\)/u);

    await retry();

    expect(recentHands()).toHaveTextContent(/All 2.*0\.60/u);
    expect(recentHands()).not.toHaveTextContent(/rated/u);
  });

  it("records the plays that cost points once the policy can be read", async () => {
    localStorage.removeItem(costlyPlaysKey);
    const retry = await mountUnrated([]);

    expect(readCostlyPlays()).toStrictEqual([]);

    const retriedAt = Date.now();
    await retry();
    const storedAt = readCostlyPlays()!.map(({ at }) => at);

    expect(Math.min(...storedAt)).toBeGreaterThanOrEqual(retriedAt);
    expect(Math.max(...storedAt)).toBeLessThanOrEqual(Date.now());
    expect(readCostlyPlays()).toMatchObject([
      { cost: 0.62, handId: "latest", played: "JC", policy: policyFilesId },
      { cost: 0.18, handId: "latest", played: "8C", policy: policyFilesId },
    ]);
  });

  it("closes a list of costly plays opened before this hand was rated", async () => {
    const list = () =>
      screen
        .getByText("Your costliest pegging plays")
        .closest<HTMLDetailsElement>("details")!;
    const openList = () => {
      list().open = true;
      fireEvent(list(), new Event("toggle"));
    };
    localStorage.removeItem(costlyPlaysKey);
    const retry = await mountUnrated([]);
    openList();

    expect(list()).toHaveTextContent(/None yet\./u);

    await retry();

    expect(list().open).toBe(false);

    openList();

    expect(list()).toHaveTextContent(/0\.62 points lost.*0\.18 points lost/u);
  });

  it("stores only the discard, and keeps the earlier averages, while the policy is loading", async () => {
    const earlier = Array<Losses>(2).fill([1, 0.4]);
    await mountAfter(earlier, () => new Promise<null>(jest.fn()));
    await screen.findByText(/^Loading the bot/u);

    expect(reviewLine()).not.toHaveTextContent(/Per hand/u);
    expect(recentHands()).toHaveTextContent(/All 2.*1\.00.*0\.40/u);
    expect(
      screen.queryByText("Your costliest pegging plays"),
    ).not.toBeInTheDocument();
    expect(readHandLosses()?.map(({ pegging }) => pegging)).toStrictEqual([
      0.4,
      0.4,
      null,
    ]);
  });

  it("shows no average beside figures a newer build stored", async () => {
    await mountAfter([[1, 0.4]], () => costedNeverShard, { version: 3 });
    await screen.findByText("The bot never makes this play.");

    expect(recentHands()).not.toBeInTheDocument();
  });
});
