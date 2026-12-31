import "@testing-library/jest-dom/jest-globals";
import {
  bigThrow,
  smallThrow,
  storeCostlyDiscards,
} from "../ui/costlyDiscards.test.common";
import { describe, expect, it } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";
import { CostliestDiscards } from "./CostliestDiscards";
import { SortOrder } from "../ui/SortOrder";

const middleThrow = { ...bigThrow, cost: 2, handId: "third" };

// Costs out of order either way, so newest first alone would not sort them.
const outOfOrder = [smallThrow, bigThrow, middleThrow];

const openList = (
  stored = outOfOrder,
  sortOrder: SortOrder = SortOrder.Descending,
) => {
  storeCostlyDiscards(stored);
  window.history.replaceState(null, "", "?play=1");
  render(<CostliestDiscards sortOrder={sortOrder} />);
  const fold = screen.getByText("Your costliest discards").closest("details")!;
  fold.open = true;
  fireEvent(fold, new Event("toggle"));
  return [...document.querySelectorAll("li")];
};

const oneLine = (element: Element) =>
  element.textContent.replaceAll(/\s+/gu, " ");

const eachEntry = <Value,>(read: (entry: HTMLLIElement) => Value) =>
  openList().map((entry) => read(entry));

describe("the list of costliest discards", () => {
  it("shows the largest cost first, each closed under one line", () => {
    const shown = eachEntry((entry) => [
      oneLine(entry.querySelector("summary")!),
      entry.querySelector("details")!.open,
    ]);

    expect(shown).toStrictEqual([
      [
        expect.stringMatching(
          /4\.20 points lost · dealerYou kept 9♠ 9♣ A♦ A♣ and threw J♣ 8♣$/u,
        ),
        false,
      ],
      [expect.stringMatching(/2\.00 points lost/u), false],
      [
        expect.stringMatching(
          /0\.50 points lost · poneYou kept J♣ 9♣ 8♣ A♦ and threw 9♠ A♣$/u,
        ),
        false,
      ],
    ]);
  });

  it("shows the kept cards in the chosen order", () => {
    const [entry] = openList([bigThrow], SortOrder.DealOrder);

    expect(oneLine(entry!.querySelector("summary")!)).toContain(
      "You kept A♣ 9♣ 9♠ A♦ and threw",
    );
  });

  it("adds the best throw when opened, without repeating the deal", () => {
    const [entry] = openList([bigThrow]);
    const opened = oneLine(entry!.querySelector("details > div")!);

    expect(opened).toMatch(/^Best throw: 9♠ A♦/u);
    expect(opened).not.toContain("Dealt");
  });

  it("says when other tables measured a cost", () => {
    expect(
      eachEntry((entry) => oneLine(entry).includes("other tables")),
    ).toStrictEqual([false, false, true]);
  });

  it.each([
    { notes: 1, stored: [smallThrow], what: "other tables" },
    { notes: 0, stored: [bigThrow], what: "these tables" },
  ])("warns above the closed entries only for $what", ({ notes, stored }) => {
    openList(stored);

    const enclosingEntries = screen
      .queryAllByText(/Some were measured with other tables\./u)
      .map((note) => note.closest("li"));

    expect(enclosingEntries).toStrictEqual(Array(notes).fill(null));
  });

  it("keeps the list as it was while an entry is opened", () => {
    const [entry] = openList();
    storeCostlyDiscards([]);
    const nested = entry!.querySelector("details")!;
    nested.open = true;
    fireEvent(nested, new Event("toggle", { bubbles: true }));

    expect(document.querySelectorAll("li")).toHaveLength(3);
  });

  it("links to the hand and throw in the trainer, in a new tab", () => {
    const links = eachEntry((entry) => {
      const link = entry.querySelector("a")!;
      const params = new URL(link.href).searchParams;
      return [
        ...["role", "discard", "hand"].map((name) => params.get(name)),
        params.has("play"),
        link.target,
      ];
    });

    expect(links).toStrictEqual([
      ["dealer", "8C,JC", bigThrow.dealt, false, "_blank"],
      ["dealer", "8C,JC", bigThrow.dealt, false, "_blank"],
      ["pone", "AC,9S", bigThrow.dealt, false, "_blank"],
    ]);
  });
});
