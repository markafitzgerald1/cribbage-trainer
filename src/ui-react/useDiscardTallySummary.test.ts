import { AT, withFailingWrite } from "../ui/discardTally.test.common";
import { act, renderHook } from "@testing-library/react";
import {
  clearDiscardTally,
  discardTallyKey,
  recordSkippedHand,
} from "../ui/discardTally";
import { describe, expect, it } from "@jest/globals";
import { useDiscardTallySummary } from "./useDiscardTallySummary";
import { whileReadsFail } from "../ui/blockedStorage.test.common";

const renderWithNoHistory = () => {
  clearDiscardTally();
  return renderHook(useDiscardTallySummary).result;
};

describe("the tally summary on screen", () => {
  // Practice attempts are written like this, handing no summary back to the screen.
  it("learns of a refused write that hands it nothing", () => {
    const result = renderWithNoHistory();

    act(() => {
      withFailingWrite(() => recordSkippedHand(AT));
    });

    expect(result.current[0].isUnsaved).toBe(true);
  });

  it("stops counting dropped hands once a write it is not handed succeeds", () => {
    const result = renderWithNoHistory();
    act(() => {
      whileReadsFail(
        (key) => key === discardTallyKey,
        () => {
          recordSkippedHand(AT);
          result.current[1](recordSkippedHand(AT));
        },
      );
    });

    act(() => {
      recordSkippedHand(AT);
    });

    expect(result.current[0].skippedHands).toBe(1);
  });
});
