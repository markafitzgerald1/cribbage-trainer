/* jscpd:ignore-start */
import "@testing-library/jest-dom/jest-globals";
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { costedNeverShard, reviewedHand } from "../game/botHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { largeCost, storeCostlyPlays } from "../ui/costlyPlays.test.common";
import { playLossesKey, readHandLosses } from "../ui/playLosses";
import type { BotShardLookup } from "../game/botHand";
import { mountLatestReview } from "./HandReview.test.common";
import { readCostlyPlays } from "../ui/costlyPlays";
/* jscpd:ignore-end */

const mountAlone = async (lookup: BotShardLookup) => {
  localStorage.removeItem(playLossesKey);
  await mountLatestReview(lookup, reviewedHand);
};
const savedHand = (pegging: number | null) => ({
  at: expect.any(Number),
  discard: expect.closeTo(0.0001, 4),
  id: "latest",
  pegging,
});

describe("what a finished hand saves", () => {
  it("keeps a hand left before its pegging was rated, and rates it later", async () => {
    const deliver: (() => void)[] = [];
    await mountAlone(
      () =>
        new Promise((resolve) => {
          deliver.push(() => resolve(costedNeverShard));
        }),
    );
    cleanup();

    expect(readHandLosses()).toStrictEqual([savedHand(null)]);

    await act(() => Promise.resolve(deliver.at(0)?.()));

    expect(readHandLosses()).toStrictEqual([savedHand(0.8)]);
    expect(readCostlyPlays()).toMatchObject([
      { cost: 0.62, handId: "latest" },
      { cost: 0.18, handId: "latest" },
    ]);
  });

  it("keeps its place among newer hands when it is rated on a retry", async () => {
    const lookup = jest.fn<BotShardLookup>(() => costedNeverShard);
    await mountAlone(lookup.mockReturnValueOnce(null));
    const retry = await screen.findByText("Try again");
    const newer = { discard: 1, id: "from another tab", pegging: 0.4 };
    const items = [...readHandLosses()!, newer];
    localStorage.setItem(playLossesKey, JSON.stringify({ items, version: 1 }));
    await act(() => Promise.resolve(fireEvent.click(retry)));
    await screen.findByText(/pegging lost 0\.80/u);

    expect(readHandLosses()).toStrictEqual([savedHand(0.8), newer]);
    expect(
      screen.getByRole("region", {
        hidden: true,
        name: "Recent hands against the bot",
      }),
    ).toHaveTextContent(/All 2.*0\.50.*0\.60/u);
  });

  it.each([
    { rows: [], what: "an empty list" },
    { rows: [largeCost], what: "earlier plays" },
  ])(
    "says above $what when pegging losses could not be saved",
    async ({ rows }) => {
      storeCostlyPlays(rows);
      using refused = jest.spyOn(Storage.prototype, "setItem");
      refused.mockImplementation(() => {
        throw new DOMException("Full", "QuotaExceededError");
      });
      await mountAlone(() => costedNeverShard);
      const title = await screen.findByText("Your costliest pegging plays");
      const list = title.parentElement as HTMLDetailsElement;
      list.open = true;
      fireEvent(list, new Event("toggle"));

      expect(readCostlyPlays()).toStrictEqual(rows);
      expect(
        within(list).queryAllByRole("listitem", { hidden: true }),
      ).toHaveLength(rows.length);
      expect(list).toHaveTextContent(
        "Your latest pegging losses could not be saved in this browser.",
      );
      expect(list).not.toHaveTextContent(/None yet/u);
    },
  );
});
