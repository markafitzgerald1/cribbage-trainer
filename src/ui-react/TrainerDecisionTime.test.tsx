/* jscpd:ignore-start */
import {
  SIX_HEARTS_HAND,
  clickTrainerButton,
  createRoleRandomValues,
  createSequenceGenerator,
  renderTrainerWithInitialProps,
  setAnalysisTables,
  withHeldCribTable,
} from "./Trainer.test.common";
import {
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import {
  clearDiscardTally,
  readTallyForDisplay,
  recordDiscardDecision,
} from "../ui/discardTally";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { RECORDED_OPTIMAL } from "./discardTallyNoise.test.common";
import { SortOrder } from "../ui/SortOrder";
import { getInitialProps } from "../ui/getInitialProps";
import { trackEvent } from "../ui/trackEvent";
/* jscpd:ignore-end */

const start = (
  consent: boolean,
  seedTally?: () => void,
  {
    initialVisibility = "visible",
    isSeededSession = false,
  }: {
    initialVisibility?: DocumentVisibilityState;
    isSeededSession?: boolean;
  } = {},
) => {
  jest.restoreAllMocks();
  window.history.replaceState(null, "", "/");
  clearAnalyticsChoice();
  clearDiscardTally();
  seedTally?.();
  storeAnalyticsChoice(consent);
  window.dataLayer = [];
  setAnalysisTables();
  let now = 0;
  jest.spyOn(performance, "now").mockImplementation(() => now);
  const visibility = jest.spyOn(document, "visibilityState", "get");
  visibility.mockReturnValue(initialVisibility);
  const view = renderTrainerWithInitialProps({
    generateRandomNumber: createSequenceGenerator(
      createRoleRandomValues([0.49, 0.5]),
    ),
    initialSortOrder: SortOrder.Ascending,
    isSeededSession,
    trackEvent,
  });
  return {
    setTime: (time: number) => {
      now = time;
    },
    show: (state: DocumentVisibilityState) => {
      visibility.mockReturnValue(state);
      fireEvent(document, new Event("visibilitychange"));
    },
    view,
  };
};

const startHidden = () =>
  start(false, () => null, { initialVisibility: "hidden" });

const selectDiscard = () => {
  screen
    .getAllByRole("checkbox")
    .slice(0, 2)
    .forEach((card) => {
      fireEvent.click(card);
    });
};

const decidedNote = () =>
  screen.queryByText(/^Decided in/u)?.textContent ?? null;

const openTimedDrill = () => {
  clickTrainerButton(/^Practice queue$/u);
  clickTrainerButton(/^Practice this$/u);
};

const toggleCard = (index: number) =>
  fireEvent.click(screen.getAllByRole("checkbox")[index]!);

const reviseDiscard = () => {
  toggleCard(1);
  toggleCard(2);
};

const sortByDealOrder = () =>
  fireEvent.click(screen.getByRole("radio", { name: "DealOrder" }));

const renderCurrentTrainer = () =>
  renderTrainerWithInitialProps(getInitialProps(window.location.search));

const historyTime = () =>
  (window.history.state as { readonly decisionActiveMs?: unknown } | null)
    ?.decisionActiveMs;

const firstRecordedTime = () =>
  readTallyForDisplay().records[0]?.decisionActiveMs;

const scoringFinished = () => screen.findByRole("table", {}, { timeout: 8000 });
const finishScoringAfter = (interact: () => Promise<void> | void) =>
  withHeldCribTable(interact, scoringFinished);

const waitForBack = (landed: () => void) => {
  window.history.back();
  return waitFor(landed, { timeout: 8000 });
};

const recordTimedBestChoice = () => {
  recordDiscardDecision({ ...RECORDED_OPTIMAL, decisionActiveMs: 12600 });
};

describe("discard fluency", () => {
  it("lets the player drill a timed best choice without treating it as a mistake", async () => {
    start(false, recordTimedBestChoice);

    clickTrainerButton(/^Practice queue$/u);

    expect(
      screen.getByRole("radio", { checked: true, name: "Longest time" }),
    ).toBeTruthy();
    expect(screen.getByText("Decision time: 12.6 s")).toBeTruthy();
    expect(screen.getByText("Error rate: 0%")).toBeTruthy();

    clickTrainerButton(/^Practice this$/u);

    expect(screen.getByText("Earlier decision time: 12.6 s")).toBeTruthy();

    selectDiscard();
    clickTrainerButton(/^Check discard$/u);
    const verdict = await screen.findByText(
      /points behind the best choice with current tables\./u,
    );

    expect(verdict).toBeTruthy();
  });

  it("shows how long this hand's first discard took until it is revised", () => {
    const board = start(false);
    const beforeChoosing = decidedNote();
    // A region mounted together with its text is often not announced.
    const alreadyLive = [...document.querySelectorAll("[aria-live='polite']")];
    board.setTime(4200);
    selectDiscard();
    const decidedText = decidedNote();
    const announced = screen
      .getByText(/^Decided in/u)
      .closest("[aria-live='polite']");
    toggleCard(1);
    const whileRevising = decidedNote();
    toggleCard(2);

    expect(alreadyLive).toContain(announced);
    expect([
      beforeChoosing,
      decidedText,
      whileRevising,
      decidedNote(),
    ]).toStrictEqual([null, "Decided in 4.2 s", null, null]);
  });

  it("drops the time when another hand is dealt", () => {
    const board = start(false);
    board.setTime(4200);
    selectDiscard();
    const decided = decidedNote();
    clickTrainerButton(/^Deal$/u);

    expect([decided, decidedNote()]).toStrictEqual(["Decided in 4.2 s", null]);
  });

  it("keeps this hand's time off the board during a practice drill", () => {
    start(false, recordTimedBestChoice);
    openTimedDrill();
    selectDiscard();

    expect([historyTime(), decidedNote()]).toStrictEqual([0, null]);
  });

  it("times a practice drill's first selection on the history entry", () => {
    const board = start(false, recordTimedBestChoice);
    board.setTime(500);
    openTimedDrill();
    board.setTime(1750);
    selectDiscard();

    expect(historyTime()).toBe(1250);
  });

  it("leaves an incomplete hand from an external link without a time", () => {
    const { view } = start(false);
    view.unmount();
    window.history.replaceState(
      null,
      "",
      `?hand=${SIX_HEARTS_HAND}&role=dealer`,
    );
    renderCurrentTrainer();
    selectDiscard();

    expect(historyTime()).toBeNull();
  });

  it("preserves a measured zero when a hand has never been visible", () => {
    const board = startHidden();
    board.setTime(22000);
    selectDiscard();

    expect(historyTime()).toBe(0);
    expect(firstRecordedTime()).toBe(0);
  });

  it("does not time a revised choice after the first selection", () => {
    const board = start(false);
    board.setTime(4);
    selectDiscard();
    reviseDiscard();

    expect(historyTime()).toBeNull();
    expect(firstRecordedTime()).toBe(4);
  });

  it("leaves a completed hand from an external link without a time", () => {
    const { view } = start(false);
    selectDiscard();
    const completed = window.location.search;
    view.unmount();
    window.history.replaceState(null, "", completed);
    renderCurrentTrainer();

    expect(historyTime()).toBeNull();
  });

  it("records visible time at selection even when consent is declined and analysis waits", async () => {
    const board = start(false);
    await finishScoringAfter(() => {
      board.setTime(1000);
      board.show("hidden");
      board.setTime(51000);
      board.show("visible");
      board.setTime(53250.5);
      selectDiscard();
      board.setTime(90000);
    });

    expect(readTallyForDisplay().records[0]).toHaveProperty(
      "decisionActiveMs",
      3250.5,
    );
    await expect(screen.findAllByText("3.3 s")).resolves.toHaveLength(2);
    expect(window.dataLayer).toStrictEqual([]);
  });

  it("times a fresh deal from its own first render", () => {
    const board = start(false);
    board.setTime(4000);
    clickTrainerButton(/^Deal$/u);
    board.setTime(705004.5);
    selectDiscard();

    expect(historyTime()).toBe(701004.5);
  });

  it("times a seeded hand locally", () => {
    const board = start(false, () => null, { isSeededSession: true });
    board.setTime(2500);
    selectDiscard();

    expect(historyTime()).toBe(2500);
  });

  it("keeps the stamped time when Back returns to the same hand before scoring", async () => {
    const board = start(false);
    fireEvent.click(screen.getByRole("radio", { name: "Ascending" }));
    await finishScoringAfter(async () => {
      board.setTime(2500);
      selectDiscard();

      sortByDealOrder();
      await waitForBack(() => {
        expect(screen.getByRole("radio", { name: "Ascending" })).toHaveProperty(
          "checked",
          true,
        );
      });
    });

    expect(firstRecordedTime()).toBe(2500);
  });

  it("restores local time and cancels the hand left by Back", async () => {
    const board = start(false);
    await finishScoringAfter(async () => {
      board.setTime(2500);
      selectDiscard();
      clickTrainerButton(/^Deal$/u);
      board.setTime(7000);
      await waitForBack(() => {
        expect(
          screen.getAllByRole("checkbox", { checked: false }),
        ).toHaveLength(2);
      });
    });

    expect(historyTime()).toBe(2500);

    const keptCard = screen.getAllByRole("checkbox", { checked: true })[0]!;
    fireEvent.click(screen.getAllByRole("checkbox", { checked: false })[0]!);
    fireEvent.click(keptCard);

    expect(historyTime()).toBeNull();
  });

  it("restores a measured zero after repeated reloads", async () => {
    const board = startHidden();
    await finishScoringAfter(() => {
      selectDiscard();
      sortByDealOrder();
      board.view.unmount();
      renderCurrentTrainer().unmount();
      renderCurrentTrainer();
    });

    expect(historyTime()).toBe(0);
  });
});
