import { Rank, parseCard } from "../game/Card";
import { describe, expect, it } from "@jest/globals";
import { describeCost, summarizeCosts } from "./playCostText";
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
  isNever: false,
  kind: "rated",
  options: optionsOf(cost ?? 1, ...others),
});
const unrated: ReviewedPlay = {
  card: parseCard("2C"),
  count: 5,
  kind: "missing",
};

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
      name: "the costliest play",
      plays: [rated(4), rated(62), rated(18)],
      text: "costliest play 0.62",
    },
    {
      name: "a two-digit cost beside an unrated play",
      plays: [unrated, rated(2060)],
      text: "costliest play 20.60, some plays not rated",
    },
  ])("summarizes $name", ({ plays, text }) => {
    expect(summarizeCosts(plays)).toBe(text);
  });
});
