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
import { costlyPlaysKey, readCostlyPlays } from "../ui/costlyPlays";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { playLossesKey, readHandLosses } from "../ui/playLosses";
import type { BotShardLookup } from "../game/botHand";
import { DEALER } from "../game/pegging";
import { HandReview } from "./HandReview";
import { SortOrder } from "../ui/SortOrder";
import { loadTable as loadCribTable } from "../game/expectedCribPointsTableLoader";
import { loadTable as loadPlayTable } from "../game/expectedPlayPointsTableLoader";
import { policyFilesId } from "../game/pegPolicyShardLoader";
/* jscpd:ignore-end */

type Losses = readonly [discard: number, pegging: number | null];

const GUIDE = "Pegging is measured against this bot and the discard by the app";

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
  await Promise.all([loadCribTable(), loadPlayTable()]);
  render(
    <HandReview
      hand={hand}
      lookup={lookup}
      sortOrder={SortOrder.Descending}
      tryId="latest"
    />,
  );
};
const storedLatest = () => readHandLosses()?.at(-1);
const recentHands = () =>
  screen.queryByRole("region", { hidden: true, name: "Recent hands" });

const reviewLine = () => screen.getByText(/^Review: /u);

// Its discard trails the best by less than 0.01, and its two costs are 0.62 and 0.18.
const expectStored = (
  pegging: number | null,
  discard: unknown = expect.closeTo(0.0001, 4),
) =>
  waitFor(
    () => {
      expect(storedLatest()).toStrictEqual({ discard, id: "latest", pegging });
    },
    { timeout: 10_000 },
  );

const mountUnrated = async (earlier: readonly Losses[]) => {
  const lookup = jest
    .fn<BotShardLookup>(() => costedNeverShard)
    .mockReturnValueOnce(null);
  await mountAfter(earlier, lookup);
  await expectStored(null);
  return async () => {
    fireEvent.click(screen.getByText("Try again"));
    await expectStored(0.8);
  };
};

describe("average losses over recent hands", () => {
  it.each([
    {
      earlier: [[1, 0.4]],
      folded: "2: discard 0.500.50 points, pegging 0.600.60 points",
      shown:
        "Over your last 2 hands, lost per hand: discard 0.500.50 points, pegging 0.600.60 points.",
      what: "both averages over every hand",
    },
    {
      earlier: [
        [1, 0.4],
        [0.5, null],
      ],
      folded:
        "3: discard 0.500.50 points, pegging 0.600.60 points (2\u00a0rated)",
      shown:
        "Over your last 3 hands, lost per hand: discard 0.500.50 points, pegging 0.600.60 points. Pegging counts only hands with every play rated: 2.",
      what: "pegging only over the hands where every play was rated",
    },
    {
      earlier: [[1, null]],
      folded:
        "2: discard 0.500.50 points, pegging 0.800.80 points (1\u00a0rated)",
      shown:
        "Over your last 2 hands, lost per hand: discard 0.500.50 points, pegging 0.800.80 points. Pegging counts only hands with every play rated: 1.",
      what: "that pegging covers this hand alone",
    },
    {
      earlier: [[0, 0]],
      folded: "2: discard < 0.01less than 0.01 points, pegging 0.400.40 points",
      shown:
        "Over your last 2 hands, lost per hand: discard < 0.01less than 0.01 points, pegging 0.400.40 points.",
      what: "a tiny average in words a screen reader can say",
    },
  ] as const)("shows $what", async ({ earlier, folded, shown }) => {
    await mountAfter(earlier);
    await expectStored(0.8);

    expect(recentHands()).toHaveTextContent(`Recent hands${shown}${GUIDE}`);
    expect(reviewLine().textContent.split(" Per hand, last ").at(-1)).toBe(
      folded,
    );
  });

  it("counts no more than the 20 newest hands", async () => {
    await mountAfter([[50, 50], ...Array<Losses>(19).fill([0, 0.8])]);
    await expectStored(0.8);

    expect(recentHands()).toHaveTextContent(
      /last 20 hands, .*discard < 0\.01.*pegging 0\.80/u,
    );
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

  it("waits for a second hand, and keeps the first", async () => {
    await mountAfter([]);
    await expectStored(0.8);

    expect(recentHands()).not.toBeInTheDocument();
    expect(reviewLine()).not.toHaveTextContent(/Per hand/u);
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
      await expectStored(null);

      expect(recentHands()).toHaveTextContent(/pegging not rated\.Pegging is/u);
      expect(reviewLine()).toHaveTextContent(
        /Per hand, last 2: .*, pegging not rated$/u,
      );
    },
  );

  it("replaces a hand rated only after Try again", async () => {
    const retry = await mountUnrated([[1, 0.4]]);

    expect(reviewLine()).toHaveTextContent(
      /last 2: .*0\.40 points \(1 rated\)$/u,
    );

    await retry();

    expect(recentHands()).toHaveTextContent(/last 2 hands.*pegging 0\.60/u);
    expect(reviewLine()).toHaveTextContent(/last 2: .*0\.60 points$/u);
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

  it("stores nothing while the policy is still loading", async () => {
    const earlier = Array<Losses>(2).fill([1, 0.4]);
    await mountAfter(earlier, () => new Promise<null>(jest.fn()));
    await screen.findByText(/^Loading the bot/u);

    expect(reviewLine()).not.toHaveTextContent(/Per hand/u);
    expect(recentHands()).not.toBeInTheDocument();
    expect(
      screen.queryByText("Your costliest pegging plays"),
    ).not.toBeInTheDocument();
    expect(readHandLosses()).toHaveLength(2);
  });

  it("shows no average beside figures a newer build stored", async () => {
    await mountAfter([[1, 0.4]], () => costedNeverShard, { version: 2 });
    await screen.findByText("The bot never makes this play.");

    expect(recentHands()).not.toBeInTheDocument();
  });
});
