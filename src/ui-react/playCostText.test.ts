import { Rank, parseCard } from "../game/Card";
import { describe, expect, it } from "@jest/globals";
import { describeCost, describeNever, summarizeCosts } from "./playCostText";
import type { ReviewedPlay } from "../game/policyReview";

const optionsOf = (...costs: number[]) =>
  costs.map((cost, index) => ({
    cost,
    frequency: 500,
    rank: [Rank.ACE, Rank.TWO, Rank.THREE].at(index) as Rank,
  }));

const rated = (cost: number | null, ...others: number[]): ReviewedPlay => ({
  card: parseCard("AC"),
  cost,
  count: 0,
  held: [],
  isNever: false,
  kind: "rated",
  laid: [],
  legal: [],
  options: optionsOf(cost ?? 1, ...others),
});
const unrated: ReviewedPlay = {
  card: parseCard("2C"),
  count: 5,
  held: [],
  kind: "missing",
  laid: [parseCard("5C")],
  legal: [],
};

const neverText = (
  count: number,
  cost: number | null,
  bot: readonly (readonly [Rank, number, number])[],
) =>
  describeNever({
    card: parseCard("AC"),
    cost,
    count,
    held: [],
    isNever: true,
    kind: "rated",
    laid: [],
    legal: [],
    options: [
      { cost, frequency: 0, rank: Rank.ACE },
      ...bot.map(([rank, frequency, each]) => ({
        cost: each,
        frequency,
        rank,
      })),
    ],
  });

describe("play cost text", () => {
  it.each([
    { cost: 1, text: "Close call (0.01)" },
    { cost: 9, text: "Close call (0.09)" },
    { cost: 10, text: "Probably worse (0.10)" },
    { cost: 24, text: "Probably worse (0.24)" },
    { cost: 25, text: "Costs 0.25" },
    { cost: 254, text: "Costs 2.54" },
    { cost: 255, text: "Costs 2.55" },
    { cost: 2060, text: "Costs 20.60" },
  ])("describes $cost hundredths as $text", ({ cost, text }) => {
    expect(describeCost(cost, optionsOf(cost, 0))).toBe(text);
  });

  it("calls a play best only when no other rounds to nothing", () => {
    expect(describeCost(0, optionsOf(0, 1))).toBe("Best play (0.00)");
    expect(describeCost(0, optionsOf(0, 1, 0))).toBe(
      "Level with the best (0.00)",
    );
  });

  it.each([
    { name: "no costs", plays: [rated(null), unrated], text: null },
    {
      name: "only best plays",
      plays: [rated(0, 4), rated(0, 9)],
      text: "best pegging",
    },
    {
      name: "a best play and one that ties after rounding",
      plays: [rated(0, 4), rated(0, 0)],
      text: "pegging level with the best",
    },
    {
      name: "a free play beside an unrated one",
      plays: [rated(0), unrated],
      text: "some plays not rated",
    },
    {
      name: "the total of every cost",
      plays: [rated(5), rated(0), rated(56)],
      text: "pegging lost 0.61",
    },
    {
      name: "the smallest loss as a loss",
      plays: [rated(0), rated(1)],
      text: "pegging lost 0.01",
    },
    {
      name: "costs beside an unrated play as a floor",
      plays: [
        { ...unrated, kind: "unexpected" as const },
        rated(2060),
        rated(4),
      ],
      text: "pegging lost at least 20.64, some plays not rated",
    },
  ])("summarizes $name", ({ plays, text }) => {
    expect(summarizeCosts(plays)).toBe(text);
  });

  it.each([
    {
      bot: [[Rank.QUEEN, 1000, 0]] as const,
      count: 0,
      name: "the one card the bot leads",
      text: "The bot leads Q instead; any cost difference is too small to show.",
    },
    {
      bot: [
        [Rank.FIVE, 100, 0],
        [Rank.SIX, 0, 70],
        [Rank.TEN, 300, 0],
        [Rank.QUEEN, 600, 0],
      ] as const,
      count: 12,
      name: "every card the bot plays, most frequent first",
      text: "The bot plays Q, 10, or 5 instead; any cost difference is too small to show.",
    },
    {
      bot: [[Rank.TEN, 1000, 2]] as const,
      count: 6,
      name: "a dearer card and its cost",
      text: "The bot plays 10 instead, which costs 0.02 by this measure.",
    },
    {
      bot: [
        [Rank.TEN, 400, 0],
        [Rank.KING, 600, 17],
      ] as const,
      count: 6,
      name: "several cards when one is dearer",
      text: "The bot plays K or 10 instead, at the costs shown.",
    },
  ])("beside a never-made play at 0.00 names $name", ({ bot, count, text }) => {
    expect(neverText(count, 0, bot)).toBe(text);
  });

  it.each([1, null])("only marks a never-made play that costs %s", (cost) => {
    expect(neverText(0, cost, [[Rank.QUEEN, 1000, 0]])).toBe(
      "The bot never makes this play.",
    );
  });
});
