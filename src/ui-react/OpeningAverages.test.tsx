import "@testing-library/jest-dom/jest-globals";
import { DEALER, RESET } from "../game/pegging";
import { act, fireEvent, screen } from "@testing-library/react";
import {
  botShard,
  costedRow,
  policyShardAt,
} from "../game/botHand.test.common";

import {
  button,
  click,
  cut,
  finishDealerPegging,
  mountPlayBotHand,
  openDeal,
  openDealerPegging,
} from "./PlayBotHand.test.common";
import { describe, expect, it } from "@jest/globals";
import { Rank } from "../game/Card";
import { loadTable as loadCribTable } from "../game/expectedCribPointsTableLoader";
import { loadTable as loadPlayTable } from "../game/expectedPlayPointsTableLoader";

import { playLossesKey } from "../ui/playLosses";

const dealerRatings = policyShardAt([
  [
    [Rank.QUEEN],
    costedRow([Rank.SIX, Rank.JACK, Rank.KING], [500, 250, 250], [0, 20, 60]),
  ],
  [
    [Rank.QUEEN, Rank.KING, Rank.FIVE, Rank.SIX, RESET, Rank.NINE],
    costedRow([Rank.JACK, Rank.KING], [750, 250], [0, 20]),
  ],
]);

const mountWith = (stored: string | null) => {
  localStorage.clear();
  if (stored !== null) {
    localStorage.setItem(playLossesKey, stored);
  }
  mountPlayBotHand(() => botShard);
  return screen.queryByRole("table", {
    name: "Points lost per hand (a guide)",
  });
};

const hands = (...losses: readonly (number | null)[]) =>
  JSON.stringify({
    items: losses.map((pegging, index) => ({
      discard: index + 1,
      id: `${index}`,
      pegging,
    })),
    version: 2,
  });

const explicitHands = (
  items: readonly {
    readonly discard: number;
    readonly pegging: number | null;
  }[],
) =>
  JSON.stringify({
    items: items.map((entry, index) => ({ ...entry, id: `${index}` })),
    version: 2,
  });

describe("the averages before a deal", () => {
  it.each([
    {
      name: "one hand",
      stored: hands(0.5),
      text: /All 1.*1\.00.*0\.50/u,
    },
    {
      name: "the newest twenty beside all 25 stored",
      stored: hands(...Array<number>(25).fill(0.5)),
      text: /Last 20.*15\.50.*0\.50.*All 25.*13\.00.*0\.50/u,
    },
    {
      name: "different pegging averages and rated counts across last 20 and stored",
      stored: explicitHands([
        ...Array.from({ length: 4 }, () => ({ discard: 0, pegging: 0.4 })),
        { discard: 5, pegging: null },
        ...Array.from({ length: 16 }, () => ({ discard: 1, pegging: 0.9 })),
        ...Array.from({ length: 4 }, () => ({ discard: 6, pegging: null })),
      ]),
      text: /Last 20.*2\.00.*0\.90.*\(16 rated\)All 25.*1\.80.*0\.80.*\(20 rated\)/u,
    },
    {
      name: "1,000 stored hands",
      stored: explicitHands([
        ...Array.from({ length: 980 }, () => ({ discard: 0, pegging: 0 })),
        ...Array.from({ length: 20 }, () => ({ discard: 1, pegging: 1 })),
      ]),
      text: /Last 20.*1\.00.*1\.00.*Last 1,000.*0\.02.*0\.02/u,
    },
    {
      name: "several, some not rated",
      stored: hands(0.5, null, 1.5),
      text: /All 3.*2\.00.*1\.00.*\(2 rated\)/u,
    },
  ])("averages $name", ({ stored, text }) => {
    expect(mountWith(stored)).toHaveTextContent(text);
  });

  it("shows only the one figure with exactly 20 hands", () => {
    const region = mountWith(hands(...Array<number>(20).fill(0.5)));

    expect(region).toHaveTextContent(/All 20.*10\.50.*0\.50/u);
    expect(screen.getAllByRole("row")).toHaveLength(2);
  });

  it.each([
    { name: "none is stored", stored: null },
    { name: "the list is empty", stored: hands() },
    { name: "the stored text is not a record", stored: "not JSON" },
    {
      name: "a newer version wrote the record",
      stored: JSON.stringify({
        items: [{ discard: 1, id: "0", pegging: 0 }],
        version: 3,
      }),
    },
  ])("shows nothing when $name", ({ stored }) => {
    expect(mountWith(stored)).not.toBeInTheDocument();
  });

  it("holds the pre-deal averages through discard and pegging", async () => {
    expect(mountWith(null)).not.toBeInTheDocument();

    localStorage.setItem(playLossesKey, hands(0.5, null));
    await openDeal();
    const table = () =>
      screen.getByRole("table", { name: "Points lost per hand (a guide)" });

    expect(table()).toHaveTextContent(/All 2.*1\.50.*0\.50.*\(1 rated\)/u);

    localStorage.setItem(playLossesKey, hands(3));
    cut();
    await screen.findByText(/^Your play\. Count 10/u);

    expect(table()).toHaveTextContent(/All 2.*1\.50.*0\.50.*\(1 rated\)/u);
  });
});

const averages = () =>
  screen.getByRole("table", { name: "Points lost per hand (a guide)" });

const finishWithPendingRating = async () => {
  await Promise.all([loadCribTable(), loadPlayTable()]);
  localStorage.setItem(playLossesKey, hands(0.5));
  const deliver: (() => void)[] = [];
  mountPlayBotHand((seat) =>
    seat === DEALER
      ? new Promise((resolve) => {
          deliver.push(() => resolve(dealerRatings));
        })
      : botShard,
  );
  await openDealerPegging();
  click("Play K of hearts");
  await finishDealerPegging();
  return () =>
    act(() => {
      deliver.at(0)!();
      return Promise.resolve();
    });
};

describe("the averages after a hand", () => {
  it("keeps earlier hands until the late rating arrives, then includes the finished hand below Deal", async () => {
    const rate = await finishWithPendingRating();

    expect(averages()).toHaveTextContent(/All 1.*1\.00.*0\.50/u);

    await rate();

    expect(averages()).toHaveTextContent(/All 2.*0\.65/u);
    expect(button("Deal").nextElementSibling).toContainElement(averages());
  });

  it("shows only one table with Analysis open and reads fresh history on Deal", async () => {
    const rate = await finishWithPendingRating();
    await rate();
    fireEvent.click(screen.getByText(/^Analysis: /u));

    expect(screen.getByText(/^Analysis: /u).closest("details")).toHaveAttribute(
      "open",
    );
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(averages()).toHaveTextContent("All 2");

    localStorage.removeItem(playLossesKey);
    await openDeal();

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
