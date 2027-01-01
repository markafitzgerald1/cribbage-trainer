import { AT, withFailingWrite } from "../ui/discardTally.test.common";
import { act, renderHook } from "@testing-library/react";
import { clearDiscardTally, recordSkippedHand } from "../ui/discardTally";
import { describe, expect, it } from "@jest/globals";
import { useDiscardTallySummary } from "./useDiscardTallySummary";

describe("the tally summary on screen", () => {
  // Practice attempts are written like this, handing no summary back to the screen.
  it("learns of a refused write that hands it nothing", () => {
    clearDiscardTally();
    const { result } = renderHook(useDiscardTallySummary);

    act(() => {
      withFailingWrite(() => recordSkippedHand(AT));
    });

    expect(result.current[0].isUnsaved).toBe(true);
  });
});
