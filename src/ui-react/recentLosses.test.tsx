import { describe, expect, it } from "@jest/globals";
import { recordDiscardLoss } from "../ui/playLosses";
import { renderHook } from "@testing-library/react";
import { useRecentLosses } from "./recentLosses";

const storeHands = (count: number) => {
  localStorage.clear();
  Array.from({ length: count }, (_, index) => recordDiscardLoss(`${index}`, 0));
};

describe("the hands a review averages", () => {
  it.each([
    { id: "0", name: "one that 20 newer hands have displaced" },
    { id: "unsaved", name: "one that never reached storage" },
  ])("is the newest 20, including $name", ({ id }) => {
    storeHands(25);
    const latest = { discard: 1, id, pegging: null };
    const { result } = renderHook(() => useRecentLosses(latest));

    expect(result.current).toHaveLength(20);
    expect(result.current.map((hand) => hand.id)).toContain(id);
  });
});
