import {
  DEADLINE_MS,
  type Harness,
  PENDING_LOSS,
  WITHIN_NOISE,
  analysisOf,
  dropTimers,
  elapse,
  elapseDeadline,
  freshHarness,
  masterSeededHand,
  pendingRetry,
  reload,
  renderVerdict,
  setupHarness,
  storedGrades,
  withFakeTimers,
} from "./usePracticeDrill.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { RECOVERY_GRACE_MS } from "./useAdmissionRecording";
import { forgetPendingRetries } from "../ui/pendingRetries";
import { readTallyForDisplay } from "../ui/discardTally";
import { toDealtCards } from "../game/toDealtCards";
import { withFailingWrite } from "../ui/discardTally.test.common";

const LONG_AWAY_MS = 60 * 60 * 1000;
const NOISE_SUCCESS = ["sampling-noise-v1", "success"] as const;
const EXACT_SUCCESS = ["exact-v1", "success"] as const;
const EXACT_FAILURE = ["exact-v1", "failure"] as const;

// A later view of a hand is shown with its suits renamed, so the board takes the loaded cards.
const retryAgain = (harness: Harness) => {
  // No two retries share a millisecond, which is how a stored one is told apart.
  elapse(1000);
  harness.start();
  for (const hand of harness.loadedHands.slice(-1)) {
    harness.replaceBoard({
      cards: toDealtCards(hand.dealtCards, hand.dealtCards.slice(0, 2)),
      role: hand.cribRole,
    });
  }
  harness.commit();
};

const retryOptimally = (harness: Harness) => {
  retryAgain(harness);
  harness.render(analysisOf(true, 0));
};

const chosenRetry = (): Harness => {
  const harness = freshHarness({ followLoadedHand: true, seed: true });
  retryAgain(harness);
  return harness;
};

const awaitVerdict = (harness: Harness) => {
  harness.renderPending(analysisOf(false, PENDING_LOSS), () => WITHIN_NOISE);
};

const pendingFirstRetry = (): Harness => {
  const harness = chosenRetry();
  awaitVerdict(harness);
  return harness;
};

const pendingSecondTab = () => {
  const harness = setupHarness({ followLoadedHand: true });
  retryAgain(harness);
  awaitVerdict(harness);
};

// A left retry still waiting, then a second one the player has already chosen.
const secondRetryBehindFirst = (): Harness => {
  const harness = pendingFirstRetry();
  harness.exit();
  retryOptimally(harness);
  return harness;
};

// A second retry whose own verdict settles on screen while the first still waits.
const secondRetrySettledOnScreen = () => {
  const harness = pendingFirstRetry();
  harness.exit();
  retryAgain(harness);
  awaitVerdict(harness);
  renderVerdict(harness, WITHIN_NOISE);
};

describe("a later retry of a hand whose earlier one is still waiting", () => {
  it("waits for it, and both are recorded in the order they were made", () => {
    withFakeTimers(() => {
      const harness = secondRetryBehindFirst();

      expect(harness.drill().verdict).toBeNull();
      expect(storedGrades()).toStrictEqual([]);

      elapseDeadline();

      expect(harness.drill().verdict).toMatchObject({
        consecutiveSuccesses: 2,
        isMastered: true,
        isOptimal: true,
      });
    });

    expect(storedGrades()).toStrictEqual([NOISE_SUCCESS, EXACT_SUCCESS]);
  });

  it.each([
    {
      choose: secondRetryBehindFirst,
      grade: EXACT_SUCCESS,
      name: "is kept across a reload even with its own verdict in",
    },
    {
      choose: secondRetrySettledOnScreen,
      grade: NOISE_SUCCESS,
      name: "keeps the verdict it already had across a reload",
    },
  ])("$name", ({ choose, grade }) => {
    withFakeTimers(() => {
      choose();
      reload();
      elapseDeadline();
    });

    expect(storedGrades()).toStrictEqual([EXACT_FAILURE, grade]);
  });
});

describe("a retry still waiting when the page reloads", () => {
  it("is graded exactly, once, under the time it was made", () => {
    withFakeTimers(() => {
      pendingRetry(() => WITHIN_NOISE);
      const madeAt = Date.now();
      elapse(1000);
      reload();
      elapseDeadline();
      reload();
      elapseDeadline();

      expect(readTallyForDisplay().attemptLog?.[0]?.at).toBe(madeAt);
    });

    expect(storedGrades()).toStrictEqual([EXACT_FAILURE]);
  });

  it.each([
    {
      awayMs: LONG_AWAY_MS,
      grades: [EXACT_FAILURE],
      name: "is graded as the page loads when that time is long past",
      waitMs: 1,
    },
    {
      awayMs: 0,
      grades: [],
      name: "is left to its page until its deadline and grace have passed",
      waitMs: DEADLINE_MS - RECOVERY_GRACE_MS,
    },
  ])("$name", ({ awayMs, grades, waitMs }) => {
    withFakeTimers(() => {
      pendingRetry(() => WITHIN_NOISE);
      jest.setSystemTime(Date.now() + awayMs);
      reload();
      elapse(waitMs);
    });

    expect(storedGrades()).toStrictEqual(grades);
  });

  it.each([
    {
      name: "a retry the new page makes of the same hand",
      retryBoth: () => {
        pendingRetry(() => WITHIN_NOISE);
        retryOptimally(reload());
      },
    },
    {
      name: "the later retry of a tab that was already open",
      retryBoth: () => {
        const already = freshHarness({ followLoadedHand: true, seed: true });
        pendingSecondTab();
        dropTimers();
        retryOptimally(already);
      },
    },
  ])("is recorded before $name", ({ retryBoth }) => {
    withFakeTimers(() => {
      retryBoth();

      expect(storedGrades()).toStrictEqual([]);

      elapseDeadline();
    });

    expect(storedGrades()).toStrictEqual([EXACT_FAILURE, EXACT_SUCCESS]);
  });
});

describe("a retry another tab checked after this one", () => {
  it("does not hold back this tab's earlier one", () => {
    withFakeTimers(() => {
      const earlier = freshHarness({ followLoadedHand: true, seed: true });
      retryAgain(earlier);
      elapse(1000);
      pendingSecondTab();
      earlier.render(analysisOf(true, 0));
    });

    expect(storedGrades()).toStrictEqual([EXACT_SUCCESS]);
  });
});

describe("a retry whose verdict arrives on screen", () => {
  it("is recorded under the time it was made", () => {
    let madeAt = 0;
    withFakeTimers(() => {
      const harness = pendingFirstRetry();
      madeAt = Date.now();
      elapse(100);
      renderVerdict(harness, WITHIN_NOISE);
    });

    expect(
      readTallyForDisplay().attemptLog?.map(({ at, basis }) => [at, basis]),
    ).toStrictEqual([[madeAt, NOISE_SUCCESS[0]]]);
  });
});

describe("a waiting retry that storage cannot vouch for", () => {
  it("is not recorded again when another tab has recorded it", () => {
    withFakeTimers(() => {
      const harness = pendingFirstRetry();
      forgetPendingRetries();
      // Two successes, so the screen can only show the other tab's streak, not its own estimate of one.
      masterSeededHand();
      renderVerdict(harness, WITHIN_NOISE);

      expect(harness.drill().verdict).toMatchObject({
        consecutiveSuccesses: 2,
        isWithinNoise: true,
      });
    });

    expect(storedGrades()).toStrictEqual([]);
  });

  it("is still recorded when storage would not keep it", () => {
    withFakeTimers(() => {
      const harness = chosenRetry();
      withFailingWrite(() => {
        awaitVerdict(harness);
      });
      harness.exit();
      elapseDeadline();
    });

    expect(storedGrades()).toStrictEqual([NOISE_SUCCESS]);
  });
});
