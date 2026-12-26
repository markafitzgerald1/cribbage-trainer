/* jscpd:ignore-start */
import "@testing-library/jest-dom/jest-globals";
import {
  click,
  cutAtQueen,
  finishDealerPegging,
  mountPlayBotHand,
  openDealerPegging,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  largeCost,
  smallCost,
  storeCostlyPlays,
} from "../ui/costlyPlays.test.common";
import { CostliestPlays } from "./CostliestPlays";
import type { CostlyPlay } from "../ui/costlyPlays";
import { SortOrder } from "../ui/SortOrder";
import { botShard } from "../game/botHand.test.common";
/* jscpd:ignore-end */

const fold = () => screen.getByRole<HTMLDetailsElement>("group");
const setOpen = (open: boolean) => {
  fold().open = open;
  fireEvent(fold(), new Event("toggle"));
};
const openWith = (
  items: readonly CostlyPlay[],
  {
    sortOrder = SortOrder.Descending,
    version = 1,
  }: { readonly sortOrder?: SortOrder; readonly version?: number } = {},
) => {
  storeCostlyPlays(items, version);
  render(<CostliestPlays sortOrder={sortOrder} />);
  setOpen(true);
};
const smallLead: CostlyPlay = {
  ...smallCost,
  before: "",
  keep: "6S,6C,5D,3H",
  played: "5D",
  seat: "pone",
};
const equalCosts = (length: number) =>
  Array.from({ length }, (_, index) => ({ ...smallCost, handId: `${index}` }));
const rows = () =>
  screen
    .queryAllByRole("listitem")
    .map(({ textContent }) => textContent.replaceAll(/\s+/gu, " "));

describe("the list of costliest pegging plays", () => {
  it("shows the largest cost first, with the position it was made in", () => {
    openWith([smallCost, largeCost]);

    const [first, second] = rows();

    expect(first).toMatch(/^Cost 2\.06.*As pone, holding 4♣ 3♣/u);
    expect(first).toMatch(
      /Earlier plays: 2♣ K♦ 10♥ 9♥At count 4, after 4♠, you played 3♣/u,
    );
    expect(first).toMatch(/Best: 4♣Measured against another version/u);
    expect(second).toMatch(/^Cost 0\.62.*As dealer, holding J♣ 9♣ 8♣ A♣/u);
    expect(second).toMatch(/A♣At count 10, after Q♣, you played J♣Best: A♣$/u);
  });

  it("says a lead was a lead", () => {
    openWith([{ ...smallCost, before: "" }]);

    expect(rows()).toStrictEqual([
      expect.stringMatching(/A♣You led J♣Best: A♣$/u),
    ]);
  });

  it("says a lead was a lead when earlier plays ended at a go", () => {
    openWith([{ ...smallCost, before: "QC,KD,9D", played: "8C" }]);

    expect(rows()).toStrictEqual([
      expect.stringMatching(/Earlier plays: Q♣ K♦ 9♦You led 8♣Best: A♣$/u),
    ]);
  });

  it("lists the cards held in the order chosen for the hand", () => {
    openWith([smallCost], { sortOrder: SortOrder.Ascending });

    expect(rows()[0]).toMatch(/holding A♣ 8♣ 9♣ J♣/u);
  });

  it.each([
    { best: ["6"], shown: "6♠ or 6♣", what: "both cards of a best pair" },
    { before: "6S,KD", best: ["6"], shown: "6♣", what: "only what is held" },
    {
      best: ["3", "6"],
      shown: "6♠, 6♣, or 3♥",
      what: "every best rank in the hand's order",
    },
    {
      best: ["6", "3"],
      shown: "3♥, 6♣, or 6♠",
      sortOrder: SortOrder.Ascending,
      what: "every best rank in ascending order",
    },
    {
      best: ["10"],
      keep: "3H,10C,5D,10S",
      shown: "10♣ or 10♠",
      sortOrder: SortOrder.DealOrder,
      what: "tens in the order dealt",
    },
  ])(
    "names as best $what",
    ({ shown, sortOrder = SortOrder.Descending, ...position }) => {
      openWith([{ ...smallLead, ...position }], { sortOrder });

      expect(rows()[0]?.split("Best: ").at(1)).toBe(shown);
    },
  );

  it("speaks a cost in points", () => {
    openWith([smallCost]);

    expect(screen.getByText("0.62 points")).toBeInTheDocument();
  });

  it("shows the 20 costliest, the newest first among equal costs", () => {
    openWith([
      largeCost,
      ...equalCosts(19),
      { ...smallCost, best: ["9"], handId: "newest" },
    ]);

    expect(rows()).toHaveLength(20);
    expect(rows()[0]).toMatch(/^Cost 2\.06/u);
    expect(rows()[1]).toMatch(/Best: 9♣$/u);
    expect(
      screen.getByText(/The 20 costliest of 21 recorded plays\./u),
    ).toBeInTheDocument();
  });

  it("does not say 20 plays are only part of the list", () => {
    openWith(equalCosts(20));

    expect(rows()).toHaveLength(20);
    expect(screen.queryByText(/costliest of/u)).not.toBeInTheDocument();
  });

  it("explains an empty list", () => {
    openWith([]);

    expect(rows()).toStrictEqual([]);
    expect(screen.getByText(/^None yet\./u)).toBeInTheDocument();
  });

  it("says when a newer build's list cannot be read", () => {
    openWith([smallCost], { version: 2 });

    expect(screen.getByText(/cannot be read/u)).toBeInTheDocument();
  });

  it("says when storage is blocked", () => {
    using blocked = jest.spyOn(Storage.prototype, "getItem");
    blocked.mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    openWith([smallCost]);

    expect(screen.getByText(/cannot be read/u)).toBeInTheDocument();
  });

  it("picks up plays recorded since it was last open", () => {
    openWith([smallCost]);
    storeCostlyPlays([smallCost, largeCost]);
    setOpen(false);

    expect(rows()).toHaveLength(1);

    setOpen(true);

    expect(rows()).toHaveLength(2);
  });

  it("is on the first screen, and then only inside the finished hand's review", async () => {
    const lists = () => screen.queryAllByText("Your costliest pegging plays");
    mountPlayBotHand(() => botShard);

    expect(lists()).toHaveLength(1);

    using random = cutAtQueen();
    await openDealerPegging();
    click("Play K of hearts");

    expect(lists()).toHaveLength(0);

    await finishDealerPegging();

    expect(random).toHaveBeenCalledTimes(1);

    const title = await screen.findByText("Your costliest pegging plays");
    const list = title.closest("details")!;

    // Sharing the score rows' name would close the review around it.
    expect(list).not.toHaveAttribute("name");
    expect(list.parentElement?.closest("details")).toHaveTextContent(
      /^Review: /u,
    );
  });
});
