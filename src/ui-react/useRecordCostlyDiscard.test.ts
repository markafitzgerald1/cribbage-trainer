import { DEALER, PONE } from "../game/pegging";
import { act, renderHook } from "@testing-library/react";
import { costlyTablesId, readCostlyDiscards } from "../ui/costlyDiscards";
import { describe, expect, it } from "@jest/globals";
import { parseHand } from "../game/Card";
import { storeCostlyDiscards } from "../ui/costlyDiscards.test.common";
import { useRecordCostlyDiscard } from "./useRecordCostlyDiscard";

type Hand = Parameters<typeof useRecordCostlyDiscard>[0];
type Review = Parameters<typeof useRecordCostlyDiscard>[1];

interface Judged {
  readonly eligible?: boolean;
  readonly netLoss?: number | null;
  readonly seat?: typeof DEALER | typeof PONE;
}

// Leaves the screen before the sidecars settle, as a quick next deal would.
const recordFrom = async ({
  eligible = true,
  netLoss = 4.2,
  seat = DEALER,
}: Judged) => {
  storeCostlyDiscards([]);
  const hand = {
    playerDeal: parseHand("AC,8C,9C,JC,9S,AD"),
    playerSeat: seat,
  } as unknown as Hand;
  let settle: () => void = () => null;
  const waiting = new Promise<void>((resolve) => {
    settle = resolve;
  });
  const review = {
    best: { discard: parseHand("9S,AD") },
    diagnostics: {
      chosenClassification: netLoss === null ? null : { netLoss },
      judgeAtDeadline: () => ({ eligible }),
    },
    settleVerdict: () => waiting,
    thrown: parseHand("8C,JC"),
  } as unknown as Review;
  renderHook(() => useRecordCostlyDiscard(hand, review, "try")).unmount();
  await act(async () => {
    settle();
    await waiting;
  });
  return readCostlyDiscards();
};

describe("keeping a costly discard", () => {
  it("keeps it after the review has closed", async () => {
    await expect(recordFrom({})).resolves.toStrictEqual([
      expect.objectContaining({
        best: "9S,AD",
        cost: 4.2,
        dealt: "AC,8C,9C,JC,9S,AD",
        handId: "try",
        seat: "dealer",
        tables: costlyTablesId,
        thrown: "8C,JC",
      }),
    ]);
  });

  it("files a pone's throw as pone's", async () => {
    await expect(recordFrom({ seat: PONE })).resolves.toStrictEqual([
      expect.objectContaining({ seat: "pone" }),
    ]);
  });

  it.each([
    { name: "within noise", was: { eligible: false } },
    { name: "the best one", was: { netLoss: null } },
    { name: "free", was: { netLoss: 0 } },
  ])("keeps nothing when the throw is $name", async ({ was }) => {
    await expect(recordFrom(was)).resolves.toStrictEqual([]);
  });
});
