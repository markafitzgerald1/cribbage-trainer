import { describe, expect, it } from "@jest/globals";
import { DEALER } from "../game/pegging";
import { parseHand } from "../game/Card";
import { readCostlyDiscards } from "../ui/costlyDiscards";
import { renderHook } from "@testing-library/react";
import { storeCostlyDiscards } from "../ui/costlyDiscards.test.common";
import { useRecordCostlyDiscard } from "./useRecordCostlyDiscard";

type Review = Parameters<typeof useRecordCostlyDiscard>[1];

const hand = {
  playerDeal: parseHand("AC,8C,9C,JC,9S,AD"),
  playerSeat: DEALER,
} as unknown as Parameters<typeof useRecordCostlyDiscard>[0];

const judged = {
  captionAriaLabel: "Sub-optimal",
  chosenClassification: { netLoss: 4.2 },
  withinNoiseThreshold: null,
};

const recordFrom = (diagnostics: object) => {
  storeCostlyDiscards([]);
  const review = {
    best: { discard: parseHand("9S,AD") },
    diagnostics: { ...judged, ...diagnostics },
    thrown: parseHand("8C,JC"),
  } as unknown as Review;
  renderHook(() => useRecordCostlyDiscard(hand, review, "try"));
  return readCostlyDiscards();
};

describe("keeping a costly discard", () => {
  it("keeps the deal, the throw, the best throw and the cost", () => {
    expect(recordFrom({})).toStrictEqual([
      expect.objectContaining({
        best: "9S,AD",
        cost: 4.2,
        dealt: "AC,8C,9C,JC,9S,AD",
        handId: "try",
        seat: "dealer",
        thrown: "8C,JC",
      }),
    ]);
  });

  it.each([
    { name: "not yet judged", was: { captionAriaLabel: null } },
    { name: "within noise", was: { withinNoiseThreshold: 0.1 } },
    { name: "the best throw", was: { chosenClassification: null } },
    { name: "free", was: { chosenClassification: { netLoss: 0 } } },
  ])("keeps nothing while the throw is $name", ({ was }) => {
    expect(recordFrom(was)).toStrictEqual([]);
  });
});
