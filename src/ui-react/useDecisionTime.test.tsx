import { describe, expect, it, jest } from "@jest/globals";
import { renderHook } from "@testing-library/react";
import { useDecisionTime } from "./useDecisionTime";

describe("time spent deciding", () => {
  it("leaves out the time the board is away", () => {
    let now = 0;
    const readings: (number | null)[] = [];
    const clock = jest.spyOn(performance, "now").mockImplementation(() => now);
    try {
      const { rerender, result } = renderHook(
        ({ isAway }) => useDecisionTime("hand", isAway),
        { initialProps: { isAway: false } },
      );
      now = 1000;
      rerender({ isAway: true });
      now = 9000;
      rerender({ isAway: false });
      now = 9500;

      readings.push(result.current());
    } finally {
      clock.mockRestore();
    }

    expect(readings).toStrictEqual([1500]);
  });
});
