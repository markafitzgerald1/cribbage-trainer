/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import {
  ANALYSIS_SORT_MEASUREMENT,
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
} from "../ui/analyticsConsent";
import {
  DEALER_RANDOM_VALUE,
  clickIndices,
  clickTrainerButton,
  createRoleRandomValues,
  createSequenceGenerator,
  eventPayloads,
  getHandText,
  lastEventParams,
  renderCurrentTrainerWithTelemetry,
  renderTrainerWithInitialProps,
  selectFirstTwoCards,
  setAnalysisTables,
  startTelemetryCapture,
  writeInSameOriginFrame,
} from "./Trainer.test.common";
import {
  clearDiscardTally,
  readTallyForDisplay,
  recordDiscardDecision,
} from "../ui/discardTally";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { CribRole } from "../game/expectedCribPoints";
import type { TrainerProps } from "./Trainer";
import { answerUpdate } from "./TrainerSortOrderTelemetry.test.common";
import { parseHand } from "../game/Card";
import { trackEvent as sendTrainerEvent } from "../ui/trackEvent";
import userEvent from "@testing-library/user-event";
/* jscpd:ignore-end */

const MISTAKE_HAND = "5H,6H,7H,8H,9H,10H";
const RESTORED_NOTICE = "Practice ended — showing this hand.";

/*
 * Testing Library's own async timeout is one second and jest's `testTimeout`
 * does not govern it, so every wait for the lazily loaded analysis needs its
 * own contention margin or it fails before the raised jest budget can help.
 *
 * This must stay strictly and generously below that budget, because a wait
 * that expires says "unable to find element" while a test that runs out of
 * budget says only that it timed out — and a test here can spend this wait
 * twice, so a legitimate slow first wait plus a fully expired second one has
 * to still land inside the budget. 8000 against 15000 does: under the
 * starvation rig that reproduces #804 the worst analysis wait measured
 * 3825ms and the worst test 10818ms, so the wait keeps a 2.1x margin while
 * the budget is what binds first — which is the ordering that matters, since
 * a wait that bound first would become the next flake.
 */
const waitForAnalysis = { timeout: 8000 };

const seedMistakeHand = () => {
  setAnalysisTables();
  clearDiscardTally();
  recordDiscardDecision({
    at: Date.now(),
    cribRole: CribRole.Dealer,
    discardKey: "5H,6H",
    expectedPointsLoss: 1.5,
    handKey: `${MISTAKE_HAND}|Dealer`,
    isOptimal: false,
    isPractice: false,
  });
};

type DrillView = ReturnType<typeof renderTrainerWithInitialProps>;

const findAnalysisTable = (view: DrillView) =>
  view.findByRole("table", {}, waitForAnalysis);

const clickDrillButton = (
  view: DrillView,
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) => user.click(view.getByRole("button", { name }));

const openDrillFromQueue = async (
  trackEvent: TrainerProps["trackEvent"] = jest.fn(),
  options: {
    readonly focusedAction?: RegExp;
    readonly openCardEntry?: boolean;
  } = {},
) => {
  seedMistakeHand();
  const user = userEvent.setup();
  const view = renderTrainerWithInitialProps({
    generateRandomNumber: createSequenceGenerator(
      createRoleRandomValues([DEALER_RANDOM_VALUE]),
    ),
    initialCards: parseHand(MISTAKE_HAND),
    initialCribRole: CribRole.Dealer,
    initialDiscards: parseHand("5H,6H"),
    trackEvent,
  });

  /*
   * The pre-drill analysis has to be on screen before the drill opens, or
   * "withholds the analysis" passes vacuously: a table that never rendered
   * is trivially absent, so the assertion would hold against a Trainer that
   * withholds nothing. Waiting is also the Jest counterpart of the rule
   * `skills/testing-e2e/SKILL.md` states for Playwright.
   */
  await findAnalysisTable(view);
  const originalUrl = window.location.search;
  if (options.openCardEntry) {
    await clickDrillButton(view, user, "Enter cards");
  }
  await clickDrillButton(view, user, "Practice queue");
  if (options.focusedAction) {
    view.getByRole("button", { name: options.focusedAction }).focus();
    fireEvent.click(view.getByRole("button", { name: "Practice this" }));
  } else {
    await clickDrillButton(view, user, "Practice this");
  }

  return { originalUrl, user, view };
};

const chooseDrillDiscard = (
  view: DrillView,
  user: ReturnType<typeof userEvent.setup>,
) => clickIndices(view.getAllByRole, [0, 1], user);

const commitDrillChoice = async (
  view: DrillView,
  user: ReturnType<typeof userEvent.setup>,
) => {
  await chooseDrillDiscard(view, user);
  await clickDrillButton(view, user, "Check discard");
};

const handEventNames = () =>
  (window.dataLayer ?? []).flatMap((entry) => {
    const [, name, payload] = Array.from(entry as ArrayLike<unknown>);
    return typeof payload === "object" &&
      payload !== null &&
      Object.hasOwn(payload, "deal_nonce")
      ? [name]
      : [];
  });

const WITHOUT_TRAINING = [
  DECISION_QUALITY_MEASUREMENT,
  ANALYSIS_SORT_MEASUREMENT,
].join(",");

const openTrackedDrill = async (accepted = true) => {
  const sender =
    startTelemetryCapture(true).mockImplementation(sendTrainerEvent);
  if (!accepted) {
    localStorage.setItem(acceptedMeasurementsKey, WITHOUT_TRAINING);
  }
  window.dataLayer = [];
  return openDrillFromQueue(sender);
};

const visitHistory = async (offset: -1 | 1, search: string) => {
  window.history.go(offset);
  await waitFor(() => expect(window.location.search).toBe(search));
};

const commitDrillReviewAndFindEarlierRow = async (indices: number[]) => {
  const { user, view } = await openDrillFromQueue();
  await clickIndices(view.getAllByRole, indices, user);
  await clickDrillButton(view, user, "Check discard");
  await findAnalysisTable(view);

  return {
    earlierRow: view.container.querySelector(
      "#drill-earlier-choice-row",
    ) as HTMLElement,
    user,
    view,
  };
};

describe("trainer practice drill", () => {
  it("withholds the analysis until the drill choice is committed", async () => {
    const { user, view } = await openDrillFromQueue();

    expect(view.queryByRole("table")).toBeNull();

    await chooseDrillDiscard(view, user);

    /*
     * The only window in which withholding is the drill's doing: a complete
     * discard is on the board, so nothing but the choosing phase is keeping
     * the analysis off screen. Sampling before the two cards are picked
     * cannot distinguish a drill that withholds from an incomplete discard,
     * and passes against a Trainer that withholds nothing.
     */
    expect(view.queryByRole("table")).toBeNull();

    await clickDrillButton(view, user, "Check discard");

    await expect(findAnalysisTable(view)).resolves.toBeInTheDocument();
    expect(screen.getByLabelText("Practice drill")).toBeInTheDocument();
  });

  it("withholds live region status until the drill choice is committed", async () => {
    const { user, view } = await openDrillFromQueue();
    const liveRegion = view.getByRole("status");

    expect(liveRegion).toHaveTextContent("");

    await chooseDrillDiscard(view, user);

    expect(liveRegion).toHaveTextContent("");

    await clickDrillButton(view, user, "Check discard");
    await findAnalysisTable(view);

    expect(liveRegion).not.toHaveTextContent("");
  });

  it("records the re-attempt as practice without moving the lifetime tally", async () => {
    const { user, view } = await openDrillFromQueue();

    await commitDrillChoice(view, user);
    const tally = readTallyForDisplay();

    expect(tally.practice).toHaveLength(1);
    expect(tally.lifetime.decisions).toBe(1);
    /*
     * The whole of #809 in one line. The board shows a suit-relabeled
     * stand-in for the drilled mistake, so deriving the record key from the
     * cards on screen appended a second row under a key naming six cards
     * nobody was dealt; keying it by the hand being practiced lets
     * recordDiscardDecision's idempotency absorb the attempt instead.
     */
    expect(tally.records.map((record) => record.handKey)).toStrictEqual([
      `${MISTAKE_HAND}|Dealer`,
    ]);
  });

  it("deals a fresh authentic hand after exiting the drill", async () => {
    const { user, view } = await openDrillFromQueue();
    const drilledHandText = getHandText(view.container);

    await clickDrillButton(view, user, "Exit drill");

    expect(screen.queryByLabelText("Practice drill")).toBeNull();
    expect(view.queryByRole("button", { name: "Check discard" })).toBeNull();
    expect(getHandText(view.container)).not.toBe(drilledHandText);
    expect(view.getAllByRole("checkbox")).toHaveLength(6);
    expect(
      screen.getByText("Practice ended — fresh hand dealt."),
    ).toBeInTheDocument();
  });

  it.each([/^Deal$/u, /^Enter cards$/u])(
    "withdraws %s and puts its focus on the first card until exit",
    async (focusedAction) => {
      const { view } = await openDrillFromQueue(jest.fn(), {
        focusedAction,
      });

      expect(view.queryByRole("button", { name: focusedAction })).toBeNull();
      expect(view.getAllByRole("checkbox").at(0)).toHaveFocus();

      fireEvent.click(view.getByRole("button", { name: "Exit drill" }));

      expect(view.getByRole("button", { name: focusedAction })).toBeEnabled();
    },
  );

  it("closes an open card entry dialog when a drill starts", async () => {
    const { user, view } = await openDrillFromQueue(jest.fn(), {
      openCardEntry: true,
    });

    expect(view.queryByRole("heading", { name: "Enter cards" })).toBeNull();

    await clickDrillButton(view, user, "Practice queue");

    expect(
      view.queryAllByRole("button", { name: "Practice this" }),
    ).toHaveLength(0);
  });

  it("shows the exit notice once on the next document in the same tab", async () => {
    const { view } = await openDrillFromQueue();
    fireEvent(window, new PageTransitionEvent("pagehide"));
    view.unmount();

    const props = { initialCards: parseHand(MISTAKE_HAND) };
    const linked = renderTrainerWithInitialProps(props);

    expect(linked.getByText(RESTORED_NOTICE)).toBeVisible();

    linked.unmount();

    renderTrainerWithInitialProps(props);

    expect(screen.queryByText(/^Practice ended/u)).toBeNull();
  });

  it("clears the cached drill when the browser restores its document", async () => {
    const drill = await openDrillFromQueue();
    fireEvent(window, new PageTransitionEvent("pageshow"));

    expect(screen.getByLabelText("Practice drill")).toBeVisible();

    fireEvent(window, new PageTransitionEvent("pagehide", { persisted: true }));
    fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));

    expect(screen.getByText(RESTORED_NOTICE)).toBeVisible();
    expect(screen.getByRole("button", { name: /^Deal$/u })).toBeVisible();

    drill.view.unmount();
    const linked = renderTrainerWithInitialProps({
      initialCards: parseHand(MISTAKE_HAND),
    });

    expect(linked.queryByText(RESTORED_NOTICE)).toBeNull();
  });

  it("ends a choosing-phase drill when Back restores the same hand", async () => {
    await openDrillFromQueue();

    // Back onto the drill board's own entry: the same displayed cards and role, so only the history move can end the drill.
    fireEvent.popState(window);

    expect(screen.getByText(RESTORED_NOTICE)).toBeVisible();
    expect(screen.queryByLabelText("Practice drill")).toBeNull();
  });

  it.each([
    { accepted: false, analysisSources: [], scoreSources: [] },
    {
      accepted: true,
      analysisSources: ["interactive"],
      scoreSources: ["drill"],
    },
  ])(
    "names the practice queue locally and reports its score only with training consent ($accepted)",
    async ({ accepted, analysisSources, scoreSources }) => {
      const trackEvent = startTelemetryCapture(null);
      answerUpdate(accepted)();
      const { user, view } = await openDrillFromQueue(trackEvent);
      trackEvent.mockClear();

      await chooseDrillDiscard(view, user);

      expect(lastEventParams(trackEvent, "analysis_shown")?.source).toBe(
        analysisSources.at(0),
      );
      expect(lastEventParams(trackEvent, "discard_scored")).toBeUndefined();

      await clickDrillButton(view, user, "Check discard");
      await findAnalysisTable(view);

      expect(screen.queryByText(/Not counted/u)).toBeNull();

      expect(
        lastEventParams(trackEvent, "discard_scored")?.handStartSource,
      ).toBe(scoreSources.at(0));

      // The drill's own board and history entry, so only exiting the drill can end it.
      fireEvent.popState(window);

      expect(screen.getByText(/Not counted/u).textContent).toBe(
        "Not counted: this hand is from your practice queue.",
      );
    },
  );

  it("keeps the drill silent across Back, Forward and a completed reload", async () => {
    const { originalUrl, user, view } = await openTrackedDrill(false);
    const drillUrl = window.location.search;
    await commitDrillChoice(view, user);
    await findAnalysisTable(view);
    const completedUrl = window.location.search;

    // These events belong to the original, non-drill deep link.
    expect(handEventNames()).toStrictEqual([
      "hand_started",
      "analysis_shown",
      "discard_scored",
      "analysis_unshown",
    ]);

    await visitHistory(-1, drillUrl);
    await visitHistory(-1, originalUrl);
    window.dataLayer = [];
    await visitHistory(1, drillUrl);
    await visitHistory(1, completedUrl);
    await findAnalysisTable(view);
    view.unmount();
    await findAnalysisTable(renderCurrentTrainerWithTelemetry());

    // Forward closes the restored non-drill analysis before showing the drill.
    expect(handEventNames()).toStrictEqual(["analysis_unshown"]);

    window.dataLayer = [];
    clickTrainerButton(/^Deal$/u);
    selectFirstTwoCards();
    await screen.findByRole("table", {}, waitForAnalysis);

    expect(handEventNames()).toStrictEqual([
      "hand_started",
      "deal_clicked",
      "card_selected",
      "card_selected",
      "analysis_shown",
      "discard_scored",
    ]);
  });

  it("keeps an incomplete drill silent after reloading", async () => {
    const { view } = await openTrackedDrill(false);
    view.unmount();
    window.dataLayer = [];
    const restored = renderCurrentTrainerWithTelemetry();
    selectFirstTwoCards();
    await findAnalysisTable(restored);

    expect(handEventNames()).toStrictEqual([]);
  });

  it("does not send a pending score, sorting or unshown after training is withdrawn", async () => {
    const { user, view } = await openTrackedDrill();
    await chooseDrillDiscard(view, user);

    expect(handEventNames().at(-1)).toBe("analysis_shown");

    window.dataLayer = [];
    await writeInSameOriginFrame(acceptedMeasurementsKey, WITHOUT_TRAINING);
    await clickDrillButton(view, user, "Check discard");
    await findAnalysisTable(view);
    clickTrainerButton(/^Net:/u);
    fireEvent.popState(window);
    fireEvent.click(screen.getAllByRole("checkbox").at(0)!);

    expect(handEventNames()).toStrictEqual([]);
  });

  it("starts reporting prospectively when training is granted mid-drill", async () => {
    const { user, view } = await openTrackedDrill(false);
    await chooseDrillDiscard(view, user);
    window.dataLayer = [];
    clickTrainerButton("Analytics Settings");
    clickTrainerButton("Allow these additions");
    fireEvent.keyDown(window, { key: "Escape" });
    await clickDrillButton(view, user, "Check discard");
    await findAnalysisTable(view);

    expect(handEventNames()).toStrictEqual(["hand_started"]);
    expect(eventPayloads("hand_started")).toMatchObject([{ source: "drill" }]);

    clickTrainerButton(/^Net:/u);

    expect(handEventNames()).toStrictEqual(["hand_started", "analysis_sorted"]);
  });

  it("does not report a drill discard finished before training on reload", async () => {
    const { user, view } = await openTrackedDrill(false);
    await commitDrillChoice(view, user);
    await findAnalysisTable(view);
    clickTrainerButton("Analytics Settings");
    clickTrainerButton("Allow these additions");
    view.unmount();
    window.dataLayer = [];
    renderCurrentTrainerWithTelemetry();

    expect(handEventNames()).toStrictEqual(["hand_started"]);
  });

  it("marks earlier choice row distinctly from chosen row in drill review", async () => {
    const { earlierRow, user, view } = await commitDrillReviewAndFindEarlierRow(
      [2, 3],
    );

    expect(earlierRow.getAttribute("data-highlight-tier")).not.toBe("chosen");
    expect(earlierRow.className).toContain("earlierChoice");

    const scrollBtn = view.getByRole("button", {
      name: "Scroll to previous discard in table",
    });
    const mockScroll = jest.fn();
    earlierRow.scrollIntoView = mockScroll;
    await user.click(scrollBtn);

    expect(mockScroll).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "nearest",
    });
    expect(earlierRow).toHaveFocus();
  });

  it("marks the row with both states when earlier choice equals chosen discard", async () => {
    const { earlierRow } = await commitDrillReviewAndFindEarlierRow([4, 5]);

    expect(earlierRow.getAttribute("data-is-earlier-choice")).toBe("true");
    expect(earlierRow.getAttribute("data-highlight-tier")).toBe("chosen");
    expect(earlierRow.getAttribute("aria-label")).toMatch(
      /^Chosen discard matching earlier drill mistake\.$/u,
    );
    expect(earlierRow.className).toContain("highlighted");
    expect(earlierRow.className).toContain("earlierAndChosen");
  });
});
