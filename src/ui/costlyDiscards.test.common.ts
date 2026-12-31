import {
  type CostlyDiscard,
  costlyDiscardsKey,
  costlyTablesId,
} from "./costlyDiscards";

export const bigThrow: CostlyDiscard = {
  at: 1,
  best: "9S,AD",
  cost: 4.2,
  dealt: "AC,8C,9C,JC,9S,AD",
  handId: "first",
  seat: "dealer",
  tables: costlyTablesId,
  thrown: "8C,JC",
};

export const smallThrow: CostlyDiscard = {
  ...bigThrow,
  cost: 0.5,
  handId: "second",
  seat: "pone",
  tables: "older",
  thrown: "AC,9S",
};

export const storeCostlyDiscards = (items: readonly unknown[]) => {
  localStorage.setItem(
    costlyDiscardsKey,
    JSON.stringify({ items, version: 1 }),
  );
};
