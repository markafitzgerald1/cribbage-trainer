/* jscpd:ignore-start */
import {
  SIX_HEARTS_HAND,
  setAnalysisTables,
  withPlayFlag,
} from "./Trainer.test.common";
import {
  cutPlay,
  finishPegging,
  openPlayEntry,
  playClicker,
  reloadLinkedHand,
} from "./TrainerPlayEntry.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { readDiscardTally, readTallyForDisplay } from "../ui/discardTally";
import type { TrackEvent } from "../ui/trackEvent";
import { storeAnalyticsChoice } from "../ui/analyticsConsent";
/* jscpd:ignore-end */

jest.mock("../game/botHandDeal");
jest.mock("../game/pegPolicyShardLoader");

// A practice record is what keeps a linked hand out of averages and the mistake queue.
const readTally = () => {
  const { decisions, skippedHands } = readDiscardTally(Date.now());
  const practiceMarks = readTallyForDisplay().records.map(
    ({ isPractice }) => isPractice,
  );
  return { decisions, practiceMarks, skippedHands };
};
const countedAsPractice = {
  decisions: 0,
  practiceMarks: [true],
  skippedHands: 0,
};

// Six cards and the crib role.
const DRAWS_PER_DEAL = 7;
const TRAINER_LINK = "Compare every discard in the trainer";
const playIsShown = () =>
  screen.queryByRole("region", { name: "Play a hand" }) !== null;
const trainerLink = () =>
  screen.getByRole<HTMLAnchorElement>("link", { name: TRAINER_LINK });
const findAnalysis = () => screen.findByRole("table");

const finishHandAndOpenReview = async (
  props: Parameters<typeof openPlayEntry>[0],
) => {
  setAnalysisTables();
  const { play } = await openPlayEntry(props);
  const click = playClicker(play);
  await cutPlay(click);
  await finishPegging(play, click);
  fireEvent.click(await play.findByText(/^Review: /u));
};

const stepHistory = async (step: "back" | "forward") => {
  window.history[step === "back" ? "back" : "forward"]();
  await waitFor(() => {
    expect(playIsShown()).toBe(step === "back");
  });
};

const visitTrainer = async <Result,>(
  readResult: () => Promise<Result>,
  {
    search,
    ...props
  }: Parameters<typeof openPlayEntry>[0] & { readonly search?: string } = {},
) => {
  localStorage.clear();
  storeAnalyticsChoice(true);
  try {
    return await withPlayFlag(async () => {
      await finishHandAndOpenReview(props);
      fireEvent.click(trainerLink());
      await findAnalysis();
      return readResult();
    }, search);
  } finally {
    localStorage.clear();
  }
};

describe("trainer link from a finished hand", () => {
  it("opens the same decision in the trainer and leaves the review open for Back", async () => {
    const seen = await visitTrainer(async () => {
      const visit = {
        focus: document.activeElement?.textContent,
        playIsShown: playIsShown(),
        search: window.location.search,
      };
      await stepHistory("back");
      const link = trainerLink();
      return {
        ...visit,
        focusOnReturn: document.activeElement === link,
        reviewIsOpen: link.closest("details")?.open,
      };
    });

    expect(seen).toStrictEqual({
      focus: "Cribbage Trainer",
      focusOnReturn: true,
      playIsShown: false,
      reviewIsOpen: true,
      search:
        "?seed=check&hand=KC,KH,6H,JH,2H,3H&role=dealer&discard=2H,3H&sort=descending&analysis-sort=net",
    });
  });

  it("counts the visit once, as practice, however often it is reopened", async () => {
    const [first, reopened] = await visitTrainer(async () => {
      const visit = readTally();
      await stepHistory("back");
      await stepHistory("forward");
      await findAnalysis();
      return [visit, readTally()];
    });

    expect(first).toStrictEqual(countedAsPractice);
    expect(reopened).toStrictEqual(countedAsPractice);
  });

  it("comes back to wherever play was last left, not only the first time", async () => {
    const focused = await visitTrainer(async () => {
      const leaveAndReturn = async () => {
        await stepHistory("forward");
        await findAnalysis();
        await stepHistory("back");
        return document.activeElement?.textContent;
      };
      await stepHistory("back");
      const second = await leaveAndReturn();
      screen.getByRole("button", { name: "Back to trainer" }).focus();
      return [second, await leaveAndReturn()];
    });

    expect(focused).toStrictEqual([TRAINER_LINK, "Back to trainer"]);
  });

  it("sorts the trainer's cards, not those of the hidden hand", async () => {
    const [playSorts, search] = await visitTrainer(() => {
      const labels = screen.getAllByTitle("Ascending Sort");
      fireEvent.click(labels.at(-1)!);
      return Promise.resolve([labels.length - 1, window.location.search]);
    });

    expect(playSorts).toBe(1);
    expect(search).toContain("&sort=ascending");
  });

  it("does not hand on the mark of a hand the trainer dealt", async () => {
    const link = await visitTrainer(
      () => Promise.resolve(window.location.search),
      { search: `?hand=${SIX_HEARTS_HAND}&role=pone&own=mark&play=1` },
    );

    expect(link).toContain("?hand=KC,KH,6H,JH,2H,3H");
    expect(link).not.toContain("own=");
  });

  it("deals afresh after a reload in the trainer, Back and a return", async () => {
    const generateRandomNumber = jest.fn(() => 0);
    const seen = await withPlayFlag(async () => {
      reloadLinkedHand({ generateRandomNumber });
      await stepHistory("back");
      const drawsBefore = generateRandomNumber.mock.calls.length;
      fireEvent.click(screen.getByRole("button", { name: "Back to trainer" }));
      return [drawsBefore, generateRandomNumber.mock.calls.length];
    });

    expect(seen).toStrictEqual([0, DRAWS_PER_DEAL]);
  });

  it("takes no draw from the seeded deals until the trainer itself opens", async () => {
    const generateRandomNumber = jest.fn(() => 0);
    const draws = () => generateRandomNumber.mock.calls.length;
    const counts = await visitTrainer(
      async () => {
        const visit = draws();
        await stepHistory("back");
        screen.getByRole("button", { name: "Back to trainer" }).click();
        await screen.findByRole("heading", { name: "Cribbage Trainer" });
        return { opened: draws(), visit };
      },
      { generateRandomNumber, initialCards: null, initialCribRole: null },
    );

    expect(counts).toStrictEqual({ opened: DRAWS_PER_DEAL, visit: 0 });
  });

  it("reports the visit as a linked hand and the way back as nothing", async () => {
    const trackEvent = jest.fn<TrackEvent>();
    const sources = () =>
      trackEvent.mock.calls.map(
        ([, name, payload]) =>
          `${name} ${String(Reflect.get(payload as object, "source"))}`,
      );
    const [visit, afterBack] = await visitTrainer(
      async () => {
        const reported = sources();
        await stepHistory("back");
        return [reported, sources()];
      },
      { search: `?hand=${SIX_HEARTS_HAND}&role=pone&play=1`, trackEvent },
    );

    expect(visit).toStrictEqual([
      "hand_started deeplink",
      "analysis_shown deeplink",
      "discard_scored deeplink",
    ]);
    expect(afterBack).toStrictEqual(visit);
  });

  it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"])(
    "leaves a click with %s to the browser",
    async (modifier) => {
      const seen: boolean[] = [];
      const stopNavigation = (event: Event) => {
        seen.push(event.defaultPrevented);
        event.preventDefault();
      };
      await withPlayFlag(async () => {
        await finishHandAndOpenReview({});
        window.addEventListener("click", stopNavigation, { once: true });
        fireEvent.click(trainerLink(), { [modifier]: true });
      });

      expect({ playIsShown: playIsShown(), seen }).toStrictEqual({
        playIsShown: true,
        seen: [false],
      });
    },
  );
});
