/* jscpd:ignore-start */
import {
  type AnalysisAnnouncement,
  LOADING_STATUS,
  LOAD_ANNOUNCEMENT_DELAY_MS,
  LOAD_FAILED_ALERT,
  useAnalysisAnnouncement,
} from "./useAnalysisAnnouncement";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
/* jscpd:ignore-end */

const LOADING: AnalysisAnnouncement = {
  captionAriaLabel: null,
  hasFailed: false,
  isLoaded: false,
  onFailureChange: null,
  onStatusChange: null,
  renderedAnalysis: null,
};

function withFakeTimers<Result>(interact: () => Result): Result {
  jest.useFakeTimers();
  try {
    return interact();
  } finally {
    jest.useRealTimers();
  }
}

const elapse = (milliseconds: number) => {
  act(() => {
    jest.advanceTimersByTime(milliseconds);
  });
};

const announce = (initialProps: AnalysisAnnouncement) =>
  renderHook(useAnalysisAnnouncement, { initialProps });

const listen = () => {
  const said: string[] = [];
  const alerted: string[] = [];
  return {
    alerted,
    handlers: {
      onFailureChange: (text: string) => {
        alerted.push(text);
      },
      onStatusChange: (text: string) => {
        said.push(text);
      },
    },
    said,
  };
};

describe("useAnalysisAnnouncement", () => {
  it.each([
    { heard: "said", name: "loading", text: LOADING_STATUS },
    {
      hasFailed: true,
      heard: "alerted",
      name: "a failure",
      text: LOAD_FAILED_ALERT,
    },
  ] as const)(
    "waits before it announces $name",
    ({ hasFailed = false, heard, text }) => {
      const listener = listen();

      const early = withFakeTimers(() => {
        announce({ ...LOADING, ...listener.handlers, hasFailed });
        elapse(LOAD_ANNOUNCEMENT_DELAY_MS - 1);
        const heardEarly = [...listener[heard]];
        elapse(1);
        return heardEarly;
      });

      expect([early, listener[heard]]).toStrictEqual([[], [text]]);
    },
  );

  it("says nothing about a load that finishes within the delay", () => {
    const { handlers, said } = listen();

    withFakeTimers(() => {
      const { rerender } = announce({ ...LOADING, ...handlers });
      rerender({ ...LOADING, ...handlers, isLoaded: true });
      elapse(LOAD_ANNOUNCEMENT_DELAY_MS);
    });

    expect(said).not.toContain(LOADING_STATUS);
  });

  it("says the verdict at once", () => {
    const { handlers, said } = listen();

    announce({
      ...LOADING,
      ...handlers,
      captionAriaLabel: "Optimal discard",
      isLoaded: true,
    });

    expect(said).toStrictEqual(["Optimal discard"]);
  });

  it("announces to nobody without complaint", () => {
    const failThenLoad = () =>
      withFakeTimers(() => {
        const { rerender } = announce({ ...LOADING, hasFailed: true });
        elapse(LOAD_ANNOUNCEMENT_DELAY_MS);
        rerender(LOADING);
        elapse(LOAD_ANNOUNCEMENT_DELAY_MS);
        rerender({
          ...LOADING,
          captionAriaLabel: "Optimal discard",
          isLoaded: true,
        });
      });

    expect(failThenLoad).not.toThrow();
  });
});
