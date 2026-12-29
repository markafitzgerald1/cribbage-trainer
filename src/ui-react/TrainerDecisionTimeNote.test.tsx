/* jscpd:ignore-start */
import {
  answeredPolicyVersionKey,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import {
  clickTrainerButton,
  renderCurrentTrainerWithTelemetry,
  selectFirstTwoCards,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import {
  openTimedDrill,
  recordTimedBestChoice,
  start,
  toggleCard,
  waitForBack,
} from "./TrainerDecisionTime.test.common";
import { screen } from "@testing-library/react";

jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => ({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);
/* jscpd:ignore-end */

const decidedNote = () =>
  screen.queryByText(/^Decided in/u)?.textContent ?? null;

const answerOnlyThePriorPolicy = () => {
  storeAnalyticsChoice(true);
  localStorage.setItem(answeredPolicyVersionKey, "2026-08-22");
};

const decideAfter = (
  board: Pick<ReturnType<typeof start>, "setTime">,
  time: number,
) => {
  board.setTime(time);
  selectFirstTwoCards();
};

const backToDecidedBoard = () =>
  waitForBack(() => {
    expect(screen.getAllByRole("checkbox", { checked: false })).toHaveLength(2);
  });

const decideDrill = () => {
  const board = start(false, recordTimedBestChoice);
  openTimedDrill();
  decideAfter(board, 3300);
  return board;
};

const describeBoard = () => ({
  drillPanel: screen.queryByRole("region", { name: "Practice drill" }),
  note: decidedNote(),
  storedTime: Reflect.get(
    window.history.state as object,
    "decisionActiveMs",
  ) as unknown,
});

const LEFT_DRILL = { drillPanel: null, note: null, storedTime: 3300 };

const forgetWhetherDrill = () => {
  const entry = window.history.state as { handScope: object };
  const handScope = { ...entry.handScope };
  Reflect.deleteProperty(handScope, "isDrill");
  window.history.replaceState({ ...entry, handScope }, "");
};

describe("decided-in note", () => {
  it("shows how long this hand's first discard took until it is revised", () => {
    const board = start(false);
    const beforeChoosing = decidedNote();
    // A region mounted together with its text is often not announced.
    const alreadyLive = [...document.querySelectorAll("[aria-live='polite']")];
    board.setTime(4200);
    selectFirstTwoCards();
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

  it("shows a measured zero as a time", () => {
    decideAfter(start(false), 0);

    expect(decidedNote()).toBe("Decided in 0.0 s");
  });

  it.each([
    { answer: () => null, question: "first-run" },
    { answer: answerOnlyThePriorPolicy, question: "policy-update" },
  ])(
    "holds the time back until the $question analytics question is answered",
    ({ answer }) => {
      decideAfter(start(null, answer), 4200);
      const whileAsked = decidedNote();
      clickTrainerButton(/^Accept$/u);

      expect([whileAsked, decidedNote()]).toStrictEqual([
        null,
        "Decided in 4.2 s",
      ]);
    },
  );

  it("drops the time when another hand is dealt", () => {
    const board = start(false);
    board.setTime(4200);
    selectFirstTwoCards();
    const decided = decidedNote();
    clickTrainerButton(/^Deal$/u);

    expect([decided, decidedNote()]).toStrictEqual(["Decided in 4.2 s", null]);
  });

  it("keeps the time after a reload", () => {
    const board = start(false);
    decideAfter(board, 4200);
    board.view.unmount();
    renderCurrentTrainerWithTelemetry();

    expect(decidedNote()).toBe("Decided in 4.2 s");
  });

  it("brings the time back when Back returns to the decided hand", async () => {
    const board = start(false);
    decideAfter(board, 4200);
    clickTrainerButton(/^Deal$/u);
    board.setTime(9000);
    await backToDecidedBoard();

    expect(decidedNote()).toBe("Decided in 4.2 s");
  });

  it("keeps this hand's time off the board during a practice drill", () => {
    start(false, recordTimedBestChoice);
    openTimedDrill();
    selectFirstTwoCards();

    expect(window.history.state).toHaveProperty("decisionActiveMs", 0);
    expect(decidedNote()).toBeNull();
  });

  it("keeps this hand's time hidden while the drill verdict is visible", async () => {
    decideDrill();
    clickTrainerButton(/^Check discard$/u);
    await screen.findByText("Retry — current tables", {}, { timeout: 8000 });

    expect(window.history.state).toHaveProperty("decisionActiveMs", 3300);
    expect(decidedNote()).toBeNull();
  });

  it.each([
    { finish: () => null, outcome: "never checked" },
    {
      finish: () => clickTrainerButton(/^Check discard$/u),
      outcome: "checked",
    },
  ])(
    "shows no time when Back returns to an exited drill that was $outcome",
    async ({ finish }) => {
      const board = decideDrill();
      finish();
      clickTrainerButton(/^Exit drill$/u);
      decideAfter(board, 5000);
      const freshHandNote = decidedNote();
      await waitForBack(() => {
        expect(
          screen.queryAllByRole("checkbox", { checked: false }),
        ).toStrictEqual([]);
      });
      await backToDecidedBoard();

      expect(freshHandNote).toBe("Decided in 1.7 s");
      expect(describeBoard()).toStrictEqual(LEFT_DRILL);
    },
  );

  it.each([
    { age: "current", prepare: () => null },
    { age: "older, without a drill flag", prepare: forgetWhetherDrill },
  ])("shows no time after reloading a drill ($age entry)", ({ prepare }) => {
    const board = decideDrill();
    prepare();
    board.view.unmount();
    renderCurrentTrainerWithTelemetry();

    expect(describeBoard()).toStrictEqual(LEFT_DRILL);
  });
});
