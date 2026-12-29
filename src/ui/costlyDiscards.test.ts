import { bigThrow, storeCostlyDiscards } from "./costlyDiscards.test.common";
import { describe, expect, it } from "@jest/globals";
import { readCostlyDiscards, recordCostlyDiscard } from "./costlyDiscards";

describe("stored costly discards", () => {
  it("counts a hand once however often its review is shown", () => {
    storeCostlyDiscards([]);
    recordCostlyDiscard(bigThrow);
    recordCostlyDiscard({ ...bigThrow, at: 2 });

    expect(readCostlyDiscards()).toStrictEqual([bigThrow]);
  });

  it.each([
    { dealt: "AC,8C" },
    { dealt: 6 },
    { dealt: "AC,8C,9C,JC,9S,zz" },
    { best: "9S" },
    { thrown: "8C, JC" },
    { cost: -1 },
    { seat: "bot" },
    { handId: 1 },
    { tables: null },
  ])("drops an entry holding %o", (damage) => {
    storeCostlyDiscards([{ ...bigThrow, ...damage }]);

    expect(readCostlyDiscards()).toStrictEqual([]);
  });
});
