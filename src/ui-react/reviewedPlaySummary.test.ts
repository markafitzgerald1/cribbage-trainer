import "@testing-library/jest-dom/jest-globals";
import {
  cheapestNeverShard,
  costedShard,
  frequencyShard,
  neverShard,
  reviewedHand,
  sharedBestShard,
  smallCostsShard,
} from "../game/botHand.test.common";
import { describe, expect, it } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";
import type { BotShardLookup } from "../game/botHand";
import { HandReview } from "./HandReview";
import { SortOrder } from "../ui/SortOrder";
import { createElement } from "react";

const reviewWith = (lookup: BotShardLookup, sortOrder: SortOrder) =>
  createElement(HandReview, {
    hand: reviewedHand,
    lookup,
    sortOrder,
    tryId: "try",
  });
const mountReview = (lookup: BotShardLookup) =>
  render(reviewWith(lookup, SortOrder.Descending));
const plays = () => [
  ...document.querySelectorAll<HTMLDetailsElement>("li > details"),
];
const openPlays = () => plays().map(({ open }) => open);
const playLines = () =>
  plays().map(
    (play) =>
      `${play.open ? "open" : "closed"}: ${play.querySelector("summary")!.textContent}`,
  );

describe("post-hand review, one line for each play", () => {
  it.each([
    {
      lines: [
        "open: J♣ at count 10: lost 0.04, best 9♣",
        "open: 8♣ at count 5: lost 0.18, best 9♣",
      ],
      lookup: () => smallCostsShard,
      name: "opens a play that cost points and names the best card",
    },
    {
      lines: [
        "closed: J♣ at count 10: level with the best",
        "open: 8♣ at count 5: lost 0.18, best 9♣",
      ],
      lookup: () => sharedBestShard,
      name: "folds a play that shares the lowest cost",
    },
    {
      lines: [
        "closed: J♣ at count 10: best",
        "open: 8♣ at count 5: lost 0.18, best 9♣",
      ],
      lookup: () => cheapestNeverShard,
      name: "folds the cheapest play even when the bot never makes it",
    },
    {
      lines: [
        "open: J♣ at count 10: lost 0.31, best 9♣ or 8♣",
        "open: 8♣ at count 5: lost 0.18, best 9♣",
      ],
      lookup: () => costedShard([0, 200, 200, 600], [9, 0, 0, 31]),
      name: "names every card level with the best",
    },
    {
      lines: [
        "closed: J♣ at count 10: the bot plays it 80%",
        "closed: 8♣ at count 5: the bot plays it 25%",
      ],
      lookup: () => frequencyShard,
      name: "folds what the bot might play when there are no costs",
    },
    {
      lines: [
        "open: J♣ at count 10: the bot never plays it",
        "closed: 8♣ at count 5: not rated",
      ],
      lookup: () => neverShard,
      name: "opens a play the bot never makes when there are no costs",
    },
  ])("$name", async ({ lines, lookup }) => {
    mountReview(lookup);
    await screen.findByText(/^Percentages are/u);

    expect(playLines()).toStrictEqual(lines);
  });

  it("opens and closes each play on its own, and keeps that when the cards are sorted", async () => {
    const { rerender } = mountReview(() => sharedBestShard);
    const level = await screen.findByText("level with the best");
    const costly = screen.getByText(/^lost 0\.18/u);
    fireEvent.click(level);

    expect(level.closest("details")).not.toHaveAttribute("name");
    expect(openPlays()).toStrictEqual([true, true]);

    fireEvent.click(costly);
    rerender(reviewWith(() => sharedBestShard, SortOrder.Ascending));

    expect(openPlays()).toStrictEqual([true, false]);
  });
});
