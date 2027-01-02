import {
  AT,
  decisionOf,
  firstStoredAdmission,
  noiseAdmission,
  noiseJudgedSuccess,
  storedRecords,
} from "./discardTally.test.common";
import {
  clearDiscardTally,
  readTallyForDisplay,
  recordDiscardDecision,
  recordDiscardDecisionOutcome,
  recordPracticeAttempt,
} from "./discardTally";
import { describe, expect, it } from "@jest/globals";
import type { DiscardDecisionRecord } from "./discardDecisionRecord";

const recordPendingDecision = () => {
  clearDiscardTally();
  const decision = decisionOf({ recordedAdmission: "pending" });
  recordDiscardDecision(decision);
  return decision;
};

describe("a settlement that does not describe the pending decision", () => {
  it.each<{
    readonly name: string;
    readonly settlement: Partial<DiscardDecisionRecord>;
  }>([
    {
      name: "stamped with another moment, as another tab's would be",
      settlement: { at: AT + 100 },
    },
    {
      name: "made by a practice decision",
      settlement: { isPractice: true },
    },
    {
      name: "judging a different loss",
      settlement: { expectedPointsLoss: 2 },
    },
    {
      name: "judging the discard as best",
      settlement: {
        isOptimal: true,
        recordedAdmission: { basis: "exact-v1", eligible: false },
      },
    },
    {
      name: "providing a null admission",
      settlement: { recordedAdmission: null },
    },
    {
      name: "naming an unrecognized admission basis",
      settlement: {
        recordedAdmission: { basis: "future-v2", eligible: false },
      },
    },
  ])("leaves the row pending when $name", ({ settlement }) => {
    const decision = recordPendingDecision();
    recordDiscardDecision({
      ...decision,
      recordedAdmission: noiseAdmission,
      ...settlement,
    });

    expect(firstStoredAdmission()).toBe("pending");
  });

  it("ignores a repeated pending report without rewriting storage", () => {
    const decision = recordPendingDecision();
    const revisionBefore = readTallyForDisplay().revision;
    const outcome = recordDiscardDecisionOutcome(decision);

    expect(outcome.recorded).toBe(false);
    expect(readTallyForDisplay().revision).toBe(revisionBefore);
  });

  it("omits recordedAdmission when absent and normalizes invalid admissions to null", () => {
    clearDiscardTally();
    recordDiscardDecision(decisionOf({ handKey: "legacy" }));
    recordDiscardDecision(
      decisionOf({
        handKey: "contradictory",
        recordedAdmission: { basis: "future-v2", eligible: false },
      }),
    );
    const [legacy, contradictory] = storedRecords() as readonly {
      readonly recordedAdmission?: unknown;
    }[];

    expect(Object.hasOwn(legacy!, "recordedAdmission")).toBe(false);
    expect(contradictory?.recordedAdmission).toBeNull();
  });
});

describe("a practice attempt whose detail contradicts it", () => {
  it("does not count toward mastery when the detail names another loss", () => {
    clearDiscardTally();
    recordPracticeAttempt(noiseJudgedSuccess(2, 0.5));

    expect(readTallyForDisplay().practice).toStrictEqual([]);
  });
});
