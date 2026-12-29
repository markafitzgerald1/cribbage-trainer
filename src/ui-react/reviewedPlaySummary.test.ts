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
      `${play.open ? "open" : "closed"}: ${play.querySelector("summary > span")!.textContent}`,
  );

const losingAtMost = (cost: number) => () =>
  costedShard([0, 200, 200, 600], [24, 0, 0, cost]);

describe("post-hand review, one line for each play", () => {
  it.each([
    {
      lines: ["closed: lost 0.04, best 9♣", "closed: lost 0.18, best 9♣"],
      lookup: () => smallCostsShard,
      name: "names the best card against a play that cost points",
    },
    {
      lines: ["closed: level with the best", "closed: lost 0.18, best 9♣"],
      lookup: () => sharedBestShard,
      name: "says a play shares the lowest cost",
    },
    {
      lines: [
        "closed: best, but the bot never plays it",
        "closed: lost 0.18, best 9♣",
      ],
      lookup: () => cheapestNeverShard,
      name: "says the bot never plays the best card",
    },
    {
      lines: [
        "closed: level with the best, but the bot never plays it",
        "closed: lost 0.18, best 9♣",
      ],
      lookup: () => costedShard([0, 300, 700, 0], [9, 9, 0, 0]),
      name: "says the bot never plays a card that is level with the best",
    },
    {
      lines: ["closed: lost 0.31, best 9♣ or 8♣", "closed: lost 0.18, best 9♣"],
      lookup: () => costedShard([0, 200, 200, 600], [9, 0, 0, 31]),
      name: "names every card level with the best",
    },
    {
      lines: ["closed: the bot plays it 80%", "closed: the bot plays it 25%"],
      lookup: () => frequencyShard,
      name: "says how often the bot plays it when there are no costs",
    },
    {
      lines: ["closed: the bot never plays it", "closed: not rated"],
      lookup: () => neverShard,
      name: "says the bot never plays a card when there are no costs",
    },
  ])("$name", async ({ lines, lookup }) => {
    mountReview(lookup);
    await screen.findByText(/^Percentages are/u);

    expect(playLines()).toStrictEqual(lines);
  });

  it("shows on a closed row where the play was made and what it came from", async () => {
    mountReview(() => sharedBestShard);
    await screen.findByText(/^Percentages are/u);

    expect(plays()[1]!.querySelector("summary")!.textContent).toBe(
      "lost 0.18, best 9♣bot Q♣ you J♣ bot Q♥ you A♣ count ended · bot 5♣ → count 5You played 8♣ from 9♣ 8♣",
    );
  });

  it.each([
    { bold: [], lookup: losingAtMost(24) },
    { bold: ["lost 0.25"], lookup: losingAtMost(25) },
    { bold: ["the bot never plays it"], lookup: () => neverShard },
  ])("sets $bold in bold", async ({ bold, lookup }) => {
    mountReview(lookup);
    await screen.findByText(/^Percentages are/u);

    expect(
      [
        ...document.querySelectorAll(
          "li > details > summary > span:first-child strong",
        ),
      ].map(({ textContent }) => textContent),
    ).toStrictEqual(bold);
  });

  it("opens and closes each play on its own, and keeps that when the cards are sorted", async () => {
    const { rerender } = mountReview(() => sharedBestShard);
    const level = await screen.findByText("level with the best");
    const costly = screen.getByText(/^lost 0\.18/u);
    fireEvent.click(level);

    expect(level.closest("details")).not.toHaveAttribute("name");
    expect(openPlays()).toStrictEqual([true, false]);

    fireEvent.click(costly);
    fireEvent.click(level);
    rerender(reviewWith(() => sharedBestShard, SortOrder.Ascending));

    expect(openPlays()).toStrictEqual([false, true]);
  });
});
