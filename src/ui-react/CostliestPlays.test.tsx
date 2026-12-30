/* jscpd:ignore-start */
import "@testing-library/jest-dom/jest-globals";
import {
  click,
  cutAtQueen,
  finishDealerPegging,
  mountPlayBotHand,
  openDeal,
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

const fold = () =>
  screen.getByText("Your costliest pegging plays").closest("details")!;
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

    expect(first).toMatch(/^2\.062\.06 points lost · pone/u);
    expect(first).toContain(
      "you 10♥ bot K♦ you 10♣ · go · go count ended · bot 4♠ → count 4You played 3♣ from 4♣ 3♣→ best 4♣Measured against another version",
    );
    expect(second).toMatch(/^0\.620\.62 points lost · dealer/u);
    expect(second).toMatch(
      /Q♣ → count 10You played J♣ from J♣ 9♣ 8♣ A♣→ best A♣$/u,
    );
  });

  it("shows the position and hand on a closed mistake, but not the best card", () => {
    openWith([smallCost]);

    const entry = document.querySelector("li > details")!;

    expect(entry).not.toHaveAttribute("open");
    expect(
      entry.querySelector("summary")!.textContent.replaceAll(/\s+/gu, " "),
    ).toMatch(
      /^0\.620\.62 points lost · dealer(?:bot )Q♣ → count 10You played J♣ from J♣ 9♣ 8♣ A♣$/u,
    );
    expect(entry.parentElement!.children).toHaveLength(1);
  });

  it("keeps the list as it was while a mistake is opened", () => {
    openWith([smallCost]);
    storeCostlyPlays([smallCost, largeCost]);
    const entry = document.querySelector<HTMLDetailsElement>("li > details")!;
    entry.open = true;
    fireEvent(entry, new Event("toggle", { bubbles: true }));

    expect(rows()).toHaveLength(1);
  });

  it.each([
    { plays: [smallCost], shown: 0, what: "only this bot's plays" },
    { plays: [largeCost], shown: 1, what: "an older bot's play" },
  ])("qualifies the closed list for $what", ({ plays, shown }) => {
    openWith(plays);

    const outsideEntries = screen
      .queryAllByText(/Some were measured against another version/u)
      .filter((note) => note.closest("li") === null);

    expect(outsideEntries).toHaveLength(shown);
  });

  it("says a lead was a lead", () => {
    openWith([{ ...smallCost, before: "", seat: "pone" }]);

    expect(rows()).toStrictEqual([
      expect.stringMatching(
        /· pone\s?Nothing played → count 0You led J♣ from /u,
      ),
    ]);
  });

  it("shows the goes before a lead that followed them, dimmed", () => {
    openWith([
      {
        ...smallCost,
        before: "QC,JC,9D",
        best: ["7"],
        keep: "7C,8C,9C,JC",
        played: "8C",
      },
    ]);

    expect(rows()[0]).toContain(
      "bot Q♣ you J♣ bot 9♦ · go · go count ended → count 0You led 8♣ from 9♣ 8♣ 7♣→ best 7♣",
    );
    expect(
      [...document.querySelectorAll("li .mock-earlier")].map(
        ({ textContent }) => textContent.replaceAll(/\s+/gu, " "),
      ),
    ).toStrictEqual(["bot Q♣ you J♣ bot 9♦", " · go", " · go count ended"]);
  });

  it("sets the player's laid cards low and the bot's high", () => {
    openWith([largeCost]);

    expect(
      [...document.querySelectorAll("li .mock-laidByYou")].map(
        ({ textContent }) => textContent,
      ),
    ).toStrictEqual(["you 10♥", "you 10♣"]);
    expect(document.querySelectorAll("li .mock-laidByBot")).toHaveLength(2);
  });

  it("lists the cards held in the order chosen for the hand", () => {
    openWith([smallCost], { sortOrder: SortOrder.Ascending });

    expect(rows()[0]).toMatch(/from A♣ 8♣ 9♣ J♣/u);
  });

  it.each([
    { best: ["6"], shown: "6♠ or 6♣", what: "both cards of a best pair" },
    { before: "6S,KD", best: ["6"], shown: "6♣", what: "only what is held" },
    {
      best: ["3", "6"],
      shown: "6♠ or 6♣ or 3♥",
      what: "every best rank in the hand's order",
    },
    {
      best: ["6", "3"],
      shown: "3♥ or 6♣ or 6♠",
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

      expect(rows()[0]?.split("→ best ").at(1)).toBe(shown);
    },
  );

  it("names no best card when none of the best ranks is held", () => {
    openWith([{ ...smallCost, best: ["K"] }]);

    expect(rows()[0]).not.toContain("→ best");
  });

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
    expect(rows()[0]).toMatch(/^2\.062\.06/u);
    expect(rows()[1]).toMatch(/best 9♣$/u);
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

  it("is offered closed after a deal, even if it was left open", async () => {
    mountPlayBotHand(() => botShard);
    setOpen(true);
    await openDeal();

    expect(
      screen.getByText("Your costliest pegging plays").closest("details"),
    ).not.toHaveAttribute("open");
  });

  it("is on the first screen, gone while pegging, then inside the review", async () => {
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
      /^Analysis: /u,
    );
  });
});
