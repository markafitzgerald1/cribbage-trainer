import { AT, withFailingWrite } from "../ui/discardTally.test.common";
import { act, renderHook } from "@testing-library/react";
import {
  clearDiscardTally,
  discardTallyKey,
  recordSkippedHand,
} from "../ui/discardTally";
import { describe, expect, it, jest } from "@jest/globals";
import { dismissNotice } from "../ui/tallySaving";
import { useDiscardTallySummary } from "./useDiscardTallySummary";
import { whileReadsFail } from "../ui/blockedStorage.test.common";

const renderWithNoHistory = () => {
  clearDiscardTally();
  return renderHook(useDiscardTallySummary).result;
};

const refuseRecording = (record: () => void) => {
  act(() => {
    withFailingWrite(record);
  });
};

const renderWithRefusedHand = () => {
  const result = renderWithNoHistory();
  refuseRecording(() => recordSkippedHand(AT));
  return result;
};

// An event from long ago, written once writes work again.
const recordOldSkip = () => {
  act(() => {
    recordSkippedHand(AT);
  });
};

describe("the tally summary on screen", () => {
  // Catches: the dismissal lives in a component, so a remounted trainer forgets it.
  it("remembers a dismissed notice when it is mounted again", () => {
    renderWithRefusedHand();
    act(dismissNotice);

    expect(
      renderHook(useDiscardTallySummary).result.current[0].isNoticeDismissed,
    ).toBe(true);
  });

  // Practice attempts are written like this, handing no summary back to the screen.
  it("learns of a refused write that hands it nothing", () => {
    const result = renderWithRefusedHand();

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

    recordOldSkip();

    expect(result.current[0].skippedHands).toBe(1);
  });

  // The write is the only proof of what is stored; a later read may fail.
  it("shows the written figures when the read after a recovery fails", () => {
    const result = renderWithRefusedHand();
    // The write reads the tally first, so only the reads after that one fail.
    const failsAfterFirstRead = jest
      .fn<() => boolean>()
      .mockReturnValue(true)
      .mockReturnValueOnce(false);

    act(() => {
      whileReadsFail(failsAfterFirstRead, () => recordSkippedHand(AT));
    });

    expect(result.current[0].skippedHands).toBe(2);
  });

  // The write that recovers may be a practice retry dated an earlier day.
  it("counts today's hands when an older event recovers saving", () => {
    // Frozen, so midnight cannot fall between the skips and the recovery.
    const today = AT + 10 * 24 * 60 * 60 * 1_000;
    const clock = jest.spyOn(Date, "now").mockReturnValue(today);
    const result = renderWithNoHistory();
    refuseRecording(() => {
      recordSkippedHand(today);
      recordSkippedHand(today);
    });

    recordOldSkip();
    clock.mockRestore();

    expect(result.current[0].todaySkippedHands).toBe(2);
  });
});
