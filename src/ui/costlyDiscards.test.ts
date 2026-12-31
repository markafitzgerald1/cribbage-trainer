import {
  bigThrow,
  smallThrow,
  storeCostlyDiscards,
} from "./costlyDiscards.test.common";
import { describe, expect, it } from "@jest/globals";
import { readCostlyDiscards, recordCostlyDiscard } from "./costlyDiscards";

describe("stored costly discards", () => {
  it("counts a hand once however often its review is shown", () => {
    storeCostlyDiscards([]);
    recordCostlyDiscard(bigThrow);
    recordCostlyDiscard(smallThrow);
    recordCostlyDiscard({ ...bigThrow, at: 2 });

    expect(readCostlyDiscards()).toStrictEqual([bigThrow, smallThrow]);
  });

  it.each([
    { dealt: "AC,8C" },
    { dealt: 6 },
    { dealt: "AC,8C,9C,JC,9S,zz" },
    { best: "9S" },
    { thrown: "8C, JC" },
    { thrown: "8♣,J♣" },
    { at: -1 },
    { cost: -1 },
    { cost: 0 },
    { thrown: "8C,JD" },
    { best: "KD,QD" },
    { seat: "bot" },
    { handId: 1 },
    { tables: null },
  ])("drops an entry holding %o", (damage) => {
    storeCostlyDiscards([{ ...bigThrow, ...damage }]);

    expect(readCostlyDiscards()).toStrictEqual([]);
  });
});
