/* jscpd:ignore-start */
import "@testing-library/jest-dom/jest-globals";
import {
  FIRST_CHOICE,
  SECOND_CHOICE,
  costedNeverShard,
  costedRow,
  firstMenu,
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
  version = 1,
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
      hand={reviewedHand}
      lookup={lookup}
      sortOrder={SortOrder.Descending}
      tryId="latest"
    />,
  );
};
const storedLatest = () => readHandLosses()?.at(-1);
const recentHands = () =>
  screen.queryByRole("region", { hidden: true, name: "Recent hands" });

// Its discard trails the best by less than 0.01, and its two costs are 0.62 and 0.18.
const expectStored = (pegging: number | null) =>
  waitFor(
    () => {
      expect(storedLatest()).toStrictEqual({
        discard: expect.closeTo(0.0006, 4),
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
      shown:
        "Over your last 2 hands, lost per hand: discard 0.500.50 points, pegging 0.600.60 points.",
      what: "both averages over every hand",
    },
    {
      earlier: [
        [1, 0.4],
        [0.5, null],
      ],
      shown:
        "Over your last 3 hands, lost per hand: discard 0.500.50 points, pegging 0.600.60 points. Pegging counts only hands with every play rated: 2.",
      what: "pegging only over the hands where every play was rated",
    },
    {
      earlier: [[0, 0]],
      shown:
        "Over your last 2 hands, lost per hand: discard < 0.01less than 0.01 points, pegging 0.400.40 points.",
      what: "a tiny average in words a screen reader can say",
    },
  ] as const)("shows $what", async ({ earlier, shown }) => {
    await mountAfter(earlier);
    await expectStored(0.8);

    expect(recentHands()).toHaveTextContent(`Recent hands${shown}${GUIDE}`);
  });

  it("waits for a second hand, and keeps the first", async () => {
    await mountAfter([]);
    await expectStored(0.8);

    expect(recentHands()).not.toBeInTheDocument();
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
    },
  );

  it("replaces a hand rated only after Try again", async () => {
    const retry = await mountUnrated([[1, 0.4]]);
    await retry();

    expect(recentHands()).toHaveTextContent(/last 2 hands.*pegging 0\.60/u);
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

    expect(list()).toHaveTextContent(/Cost 0\.62.*Cost 0\.18/u);
  });

  it("stores nothing while the policy is still loading", async () => {
    await mountAfter([[1, 0.4]], () => new Promise<null>(jest.fn()));
    await screen.findByText(/^Loading the bot/u);

    expect(recentHands()).not.toBeInTheDocument();
    expect(
      screen.queryByText("Your costliest pegging plays"),
    ).not.toBeInTheDocument();
    expect(readHandLosses()).toHaveLength(1);
  });

  it("shows no average beside figures a newer build stored", async () => {
    await mountAfter([[1, 0.4]], () => costedNeverShard, 2);
    await screen.findByText("Costs 0.62");

    expect(recentHands()).not.toBeInTheDocument();
  });
});
