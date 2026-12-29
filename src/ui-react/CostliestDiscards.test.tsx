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

const openList = () => {
  // Costs out of order either way, so newest first alone would not sort them.
  storeCostlyDiscards([smallThrow, bigThrow, middleThrow]);
  window.history.replaceState(null, "", "?play=1");
  render(<CostliestDiscards sortOrder={SortOrder.Descending} />);
  const fold = screen.getByText("Your costliest discards").closest("details")!;
  fold.open = true;
  fireEvent(fold, new Event("toggle"));
  return [...document.querySelectorAll("li")];
};

const oneLine = (element: Element) =>
  element.textContent.replaceAll(/\s+/gu, " ");

const eachEntry = <Value,>(read: (entry: HTMLLIElement) => Value) =>
  openList().map(read);

describe("the list of costliest discards", () => {
  it("shows the largest cost first, each closed under one line", () => {
    const shown = eachEntry((entry) => [
      oneLine(entry.querySelector("summary")!),
      entry.querySelector("details")!.open,
    ]);

    expect(shown).toStrictEqual([
      [
        expect.stringMatching(/4\.20 points lost · dealer · you threw J♣ 8♣$/u),
        false,
      ],
      [expect.stringMatching(/2\.00 points lost/u), false],
      [
        expect.stringMatching(/0\.50 points lost · pone · you threw 9♠ A♣$/u),
        false,
      ],
    ]);
  });

  it("says when other tables measured a cost", () => {
    expect(
      eachEntry((entry) => oneLine(entry).includes("other tables")),
    ).toStrictEqual([false, false, true]);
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
