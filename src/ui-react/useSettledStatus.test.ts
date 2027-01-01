import { STATUS_DELAY_MS, useSettledStatus } from "./useSettledStatus";
import { describe, expect, it } from "@jest/globals";
import { fakeClock } from "./PlayBotHand.test.common";
import { renderHook } from "@testing-library/react";

describe("the settled status", () => {
  // The next hand's region is new, and old news in it would be read as current.
  it("empties at once, without waiting, when there is no news", async () => {
    using clock = fakeClock();
    const { rerender, result } = renderHook(useSettledStatus, {
      initialProps: "Hand complete.",
    });
    await clock.elapse(STATUS_DELAY_MS);
    const written = result.current;
    rerender("");

    expect([written, result.current]).toStrictEqual(["Hand complete.", ""]);
  });
});
