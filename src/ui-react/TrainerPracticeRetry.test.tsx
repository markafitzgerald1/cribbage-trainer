/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import {
  type RenderResult,
  act,
  fireEvent,
  screen,
} from "@testing-library/react";
import { clearDiscardTally, recordDiscardDecision } from "../ui/discardTally";
import {
  clickTrainerButton,
  renderTrainerWithInitialProps,
  setAnalysisTables,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { CribRole } from "../game/expectedCribPoints";
import { SIDECAR_SETTLE_TIMEOUT_MS } from "./useUncertainty";
import type { Uncertainty } from "../game/uncertaintySidecar";
import cribDocument from "../game/expectedCribPointsUncertainty.json";
import { getInitialProps } from "../ui/getInitialProps";
import playDocument from "../game/expectedPlayPointsUncertainty.json";
import { setPlayUncertaintySync } from "../game/playUncertaintyLoader";
import { shippedCribUncertainty } from "../game/cribUncertaintyLoader";
import { storeAnalyticsChoice } from "../ui/analyticsConsent";
import { storedGrades } from "./usePracticeDrill.test.common";
/* jscpd:ignore-end */

// Keeps the crib sidecar from arriving until the test says so, so a verdict stays pending.
const holdSidecar = () => {
  shippedCribUncertainty.setUncertaintySync(null);
  let release: (value: Uncertainty | null) => void = () => null;
  const held = new Promise<Uncertainty | null>((resolve) => {
    release = resolve;
  });
  const spy = jest
    .spyOn(shippedCribUncertainty, "loadUncertainty")
    .mockReturnValue(held);
  return {
    arrive: () =>
      act(() => {
        shippedCribUncertainty.setUncertaintySync(cribDocument);
        release(shippedCribUncertainty.getUncertaintySync());
        return held;
      }),
    restore: () => spy.mockRestore(),
  };
};

const renderCurrentUrl = () =>
  renderTrainerWithInitialProps({
    ...getInitialProps(window.location.search),
    generateRandomNumber: () => 0,
  });

const openRetry = () => {
  clickTrainerButton(/^Practice queue$/u);
  clickTrainerButton(/^Practice this$/u);
};

const clickCard = (rank: string) => {
  for (const card of screen
    .getAllByRole("checkbox")
    .filter((input) => input.closest("label")?.textContent?.startsWith(rank))) {
    fireEvent.click(card);
  }
};

// A choice the shipped sidecars call within noise of the best one.
const checkNearMiss = () => {
  clickCard("Q");
  clickCard("2");
  clickTrainerButton(/^Check discard$/u);

  expect(screen.getByText("Checking your discard…")).toBeVisible();
};

const withPendingRetry = async (
  run: (view: RenderResult, arrive: () => Promise<unknown>) => unknown,
) => {
  localStorage.clear();
  clearDiscardTally();
  storeAnalyticsChoice(false);
  window.history.replaceState(null, "", "/");
  setAnalysisTables();
  setPlayUncertaintySync(playDocument);
  recordDiscardDecision({
    at: Date.now(),
    cribRole: CribRole.Dealer,
    discardKey: "6S,6H",
    expectedPointsLoss: 1.5,
    handKey: "QD,9S,6S,6H,2D,AH|Dealer",
    isOptimal: false,
    isPractice: false,
  });
  jest.useFakeTimers();
  const sidecar = holdSidecar();
  try {
    const view = renderCurrentUrl();
    openRetry();
    checkNearMiss();
    await run(view, sidecar.arrive);
    return storedGrades();
  } finally {
    sidecar.restore();
    setAnalysisTables();
    jest.useRealTimers();
  }
};

const passDeadline = () =>
  act(() => {
    jest.advanceTimersByTime(SIDECAR_SETTLE_TIMEOUT_MS + 2000);
  });

describe("a checked practice retry whose verdict is slow", () => {
  it.each([
    { name: "left alone", reopen: () => null },
    { name: "reopened at once", reopen: openRetry },
  ])("is judged by its own deadline when $name", async ({ reopen }) => {
    const grades = await withPendingRetry(async (_view, arrive) => {
      clickTrainerButton(/^Exit drill$/u);
      reopen();
      await arrive();
      passDeadline();
    });

    expect(grades).toStrictEqual([["sampling-noise-v1", "success"]]);
  });

  it("is still recorded when a reload takes the page's timers", async () => {
    const grades = await withPendingRetry((view) => {
      view.unmount();
      jest.clearAllTimers();
      renderCurrentUrl();
      passDeadline();
    });

    expect(grades).toStrictEqual([["exact-v1", "failure"]]);
  });
});
