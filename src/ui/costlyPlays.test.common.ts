import { type CostlyPlay, costlyPlaysKey } from "./costlyPlays";
import { policyFilesId } from "../game/pegPolicyShardLoader";

export const smallCost: CostlyPlay = {
  at: 1,
  before: "QC",
  best: ["A"],
  cost: 0.62,
  handId: "first",
  keep: "AC,8C,9C,JC",
  played: "JC",
  policy: policyFilesId,
  seat: "dealer",
};

export const largeCost: CostlyPlay = {
  ...smallCost,
  before: "2C,KD,10H,9H,4S",
  best: ["3", "4"],
  cost: 2.06,
  handId: "second",
  keep: "2C,3C,4C,10H",
  played: "3C",
  policy: "older",
  seat: "pone",
};

export const storeCostlyPlays = (items: readonly unknown[], version = 1) => {
  localStorage.setItem(costlyPlaysKey, JSON.stringify({ items, version }));
};
