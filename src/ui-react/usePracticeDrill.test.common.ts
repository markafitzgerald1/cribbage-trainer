/* jscpd:ignore-start */
import {
  type DeadlineJudgment,
  type RecordedAdmission,
  type SettledAdmission,
  exactAdmission,
} from "../ui/recordedAdmission";
import {
  type PracticeDrill,
  type PracticeDrillHand,
  type PracticeDrillPhase,
  type PracticeVerdict,
  usePracticeDrill,
} from "./usePracticeDrill";
import { act, renderHook } from "@testing-library/react";
import {
  clearDiscardTally,
  discardTallyKey,
  readTallyForDisplay,
  recordDiscardDecision,
  recordPracticeAttempt,
} from "../ui/discardTally";
import { createMockTally, mockItemA } from "../ui/mistakeQueue.test.common";
import { expect, jest } from "@jest/globals";
import {
  permuteCardSuits,
  suitPermutationForView,
} from "../game/suitPermutation";
import { CribRole } from "../game/expectedCribPoints";
import type { DealtCard } from "../game/DealtCard";
import type { DisplayedHandRelabeling } from "./useDiscardTally";
import type { MistakeQueueItem } from "../ui/mistakeQueue";
import type { RenderedAnalysis } from "./useDiscardTelemetry";
import { SIDECAR_SETTLE_TIMEOUT_MS } from "./useUncertainty";
import type { TableIdentity } from "../game/tableIdentity";
import { parseHand } from "../game/Card";
import { toDealtCards } from "../game/toDealtCards";
/* jscpd:ignore-end */

export const HAND_KEY = mockItemA.handKey;

/*
 * `Harness.start` defaults to drilling the literal `mockItemA` fixture below
 * (a test can pass another item instead, as the "no previous discard" case
 * in usePracticeDrill.test.ts does with `mockItemB`), so every board state
 * representing "the drill's own hand is on screen" for the default case must
 * be built from the same permutation `beginWith` derives for that item —
 * rather than mockItemA's stored (unpermuted) suits. `beginWith` derives it
 * from a view count kept in the hook (see usePracticeDrill.ts), never from
 * `mockItemA.attempts`, and a fresh harness's very first `start()` call is
 * always that hand's view 0, which is the only view this helper builds — a
 * test that starts the SAME harness's drill on this hand again needs its own
 * later-view permutation instead (see the repeated-view tests in
 * usePracticeDrill.test.ts, which compare `loadedHands` structurally rather
 * than recomputing an expected later view here). A test that drills a
 * different item must derive its own permutation from that item's handKey
 * the same way.
 */
export const asDrillCards = (hand: string) =>
  permuteCardSuits(
    parseHand(hand),
    suitPermutationForView(mockItemA.cards, mockItemA.handKey, 0),
  );

export const dealtCards = toDealtCards(
  asDrillCards("5H,6H,7H,8H,9H,10H"),
  asDrillCards("5H,6H"),
);

export const analysisOf = (
  isOptimal: boolean,
  expectedPointsLoss: number,
): RenderedAnalysis => ({
  cribRole: CribRole.Dealer,
  quality: { expectedPointsLoss, isOptimal },
});

export const NO_QUALITY: RenderedAnalysis = {
  cribRole: CribRole.Dealer,
  quality: null,
};

export const seedMistake = (handKey = HAND_KEY, discardKey = "5H,6H") =>
  recordDiscardDecision({
    at: Date.now(),
    cribRole: CribRole.Dealer,
    discardKey,
    expectedPointsLoss: 1.5,
    handKey,
    isOptimal: false,
    isPractice: false,
  });

// A newer deployment's tally in another tab: recordPracticeAttempt leaves it untouched, so nothing is stored to read back.
export const refuseWrites = () =>
  localStorage.setItem(
    discardTallyKey,
    JSON.stringify(createMockTally({ version: 999 })),
  );

export const OTHER_KEY = "2C,3D,4S,5H,6C,7D|Pone";

export const masterSeededHand = () => {
  seedMistake();
  recordPracticeAttempt({ at: Date.now(), handKey: HAND_KEY, isOptimal: true });
  recordPracticeAttempt({
    at: Date.now() + 1,
    handKey: HAND_KEY,
    isOptimal: true,
  });
};

export interface Harness {
  readonly auto: () => void;
  readonly clear: () => void;
  readonly commit: () => void;
  readonly dealFreshHandCalls: number;
  readonly drill: () => PracticeDrill;
  readonly exit: () => void;
  readonly forwardedAnalyses: readonly RenderedAnalysis[];
  // What each forwarded analysis said the board was showing: a drill's relabeling, or null for the board's own cards.
  readonly forwardedRelabelings: readonly (DisplayedHandRelabeling | null)[];
  readonly generateRandomNumberCalls: number;
  readonly loadedHands: readonly PracticeDrillHand[];
  readonly loadHandCalls: number;
  readonly next: () => void;
  readonly render: (
    analysis: RenderedAnalysis,
    tableIdentity?: TableIdentity | null,
    admission?: RecordedAdmission | null,
  ) => void;
  readonly renderPending: (
    analysis: RenderedAnalysis,
    judgeAtDeadline: DeadlineJudgment,
  ) => void;
  readonly replaceBoard: (props: BoardProps) => void;
  readonly start: (item?: MistakeQueueItem) => void;
}

export interface BoardProps {
  readonly cards: readonly DealtCard[];
  readonly role: CribRole;
}

export const OTHER_HAND = toDealtCards(parseHand("2C,3D,4S,5H,6C,7D"), []);
export const DRILL_ROLE = mockItemA.cribRole;

export const setupHarness = ({ followLoadedHand = false } = {}): Harness => {
  const loadedHands: PracticeDrillHand[] = [];
  const forwardedAnalyses: RenderedAnalysis[] = [];
  const forwardedRelabelings: (DisplayedHandRelabeling | null)[] = [];
  // Trainer's real loadHand swaps the board to the drilled hand; opt in when a test needs that follow-through (a Draw-another to different cards).
  const boardControls: { rerender?: (props: BoardProps) => void } = {};
  const loadHand = jest.fn<(hand: PracticeDrillHand) => void>((hand) => {
    loadedHands.push(hand);
    if (followLoadedHand) {
      boardControls.rerender?.({
        cards: hand.dealtCards,
        role: hand.cribRole,
      });
    }
  });
  const dealFreshHand = jest.fn<() => void>();
  const generateRandomNumber = jest.fn<() => number>(() => 0);
  const { rerender, result } = renderHook<PracticeDrill, BoardProps>(
    ({ cards, role }) =>
      usePracticeDrill({
        cribRole: role,
        dealFreshHand,
        dealtCards: cards,
        generateRandomNumber,
        loadHand,
        onAnalysisRendered: (analysis, displayedAs) => {
          forwardedAnalyses.push(analysis);
          forwardedRelabelings.push(displayedAs);
        },
      }),
    { initialProps: { cards: dealtCards, role: DRILL_ROLE } },
  );
  boardControls.rerender = rerender;
  const step = (action: (drill: PracticeDrill) => void) => {
    act(() => {
      action(result.current);
    });
  };
  return {
    auto: () => step((drill) => drill.handleStartAutoDrill()),
    clear: () => step((drill) => drill.clearDrill()),
    commit: () => step((drill) => drill.onCommit()),
    get dealFreshHandCalls() {
      return dealFreshHand.mock.calls.length;
    },
    drill: () => result.current,
    exit: () => step((drill) => drill.onExit()),
    get forwardedAnalyses() {
      return forwardedAnalyses;
    },
    get forwardedRelabelings() {
      return forwardedRelabelings;
    },
    get generateRandomNumberCalls() {
      return generateRandomNumber.mock.calls.length;
    },
    get loadHandCalls() {
      return loadHand.mock.calls.length;
    },
    get loadedHands() {
      return loadedHands;
    },
    next: () => step((drill) => drill.onNextHand()),
    render: (analysis, tableIdentity, admission) =>
      step((drill) =>
        drill.handleAnalysisRendered(analysis, tableIdentity, admission),
      ),
    renderPending: (analysis, judgeAtDeadline) =>
      step((drill) =>
        drill.handleAnalysisRendered(
          analysis,
          null,
          "pending",
          judgeAtDeadline,
        ),
      ),
    replaceBoard: (props) => {
      act(() => {
        rerender(props);
      });
    },
    start: (item = mockItemA) => step((drill) => drill.handleStartDrill(item)),
  };
};

export const freshHarness = ({
  followLoadedHand = false,
  seed = false,
}: {
  readonly followLoadedHand?: boolean;
  readonly seed?: boolean;
} = {}): Harness => {
  clearDiscardTally();
  if (seed) {
    seedMistake();
  }
  return setupHarness({ followLoadedHand });
};

export const startedHarness = (): Harness => {
  const harness = freshHarness({ seed: true });
  harness.start();
  return harness;
};

export const committedHarness = (): Harness => {
  const harness = startedHarness();
  harness.commit();
  return harness;
};

export const drillAndScore = (harness: Harness, analysis: RenderedAnalysis) => {
  harness.start();
  harness.commit();
  harness.render(analysis);
};

export const drilledThrough = (analysis: RenderedAnalysis): Harness => {
  const harness = freshHarness({ seed: true });
  drillAndScore(harness, analysis);
  return harness;
};

export const scoredOptimalVerdict = (
  harness: Harness,
): PracticeVerdict | null => {
  drillAndScore(harness, analysisOf(true, 0));
  return harness.drill().verdict;
};

export const SAME_CARDS = toDealtCards(asDrillCards("5H,6H,7H,8H,9H,10H"), []);

// A drill committed while `board` sits on screen in place of the drilled hand.
export const drilledOnBoard = (board: BoardProps): Harness => {
  const harness = committedHarness();
  harness.replaceBoard(board);
  harness.render(analysisOf(false, 0.5));
  return harness;
};

export const expectDrillState = (
  harness: Harness,
  active: boolean,
  phase: PracticeDrillPhase,
) => {
  expect(harness.drill().isActive).toBe(active);
  expect(harness.drill().phase).toBe(phase);
};

export const expectNoVerdictRecorded = (harness: Harness) => {
  expect(harness.drill().verdict).toBeNull();
  expect(readTallyForDisplay().practice).toHaveLength(0);
};

export const expectDrillFinished = (harness: Harness) => {
  expectDrillState(harness, false, "choosing");

  expect(harness.drill().verdict).toBeNull();
};

export const expectNoDrillStarted = (harness: Harness) => {
  expect(harness.drill().isActive).toBe(false);
  expect(harness.loadHandCalls).toBe(0);
  expect(harness.dealFreshHandCalls).toBe(0);
};

export const startedThenNext = (
  options: { readonly followLoadedHand?: boolean } = {},
): Harness => {
  const harness = setupHarness(options);
  harness.start();
  harness.next();
  return harness;
};

export const withFakeTimers = (scenario: () => void) => {
  jest.useFakeTimers();
  try {
    scenario();
  } finally {
    jest.useRealTimers();
  }
};

export const elapse = (milliseconds: number) =>
  act(() => {
    jest.advanceTimersByTime(milliseconds);
  });

export const DEADLINE_MS = SIDECAR_SETTLE_TIMEOUT_MS + 1000;
export const elapseDeadline = () => elapse(DEADLINE_MS);

export const PENDING_LOSS = 1.5;
export const WITHIN_NOISE: SettledAdmission = {
  basis: "sampling-noise-v1",
  eligible: false,
};
export const WORSE: SettledAdmission = {
  basis: "sampling-noise-v1",
  eligible: true,
};

export const pendingRetry = (judge: () => SettledAdmission): Harness => {
  const harness = committedHarness();
  harness.renderPending(analysisOf(false, PENDING_LOSS), judge);
  return harness;
};

// Basis and outcome of every logged retry, in the order logged.
export const storedGrades = (): (readonly [string, string])[] =>
  (readTallyForDisplay().attemptLog ?? []).map(
    ({ basis, outcome }) => [basis, outcome] as const,
  );

export const renderVerdict = (
  harness: Harness,
  admission: RecordedAdmission,
) => {
  harness.render(analysisOf(false, PENDING_LOSS), null, admission);
};

// A page that closes takes its timers with it. Clearing them also rewinds the fake clock, which closing does not.
export const dropTimers = () => {
  const now = Date.now();
  jest.clearAllTimers();
  jest.setSystemTime(now);
};

// The document is gone with its timers; only storage reaches the next one.
export const reload = (): Harness => {
  dropTimers();
  return setupHarness({ followLoadedHand: true });
};

// Grades a committed losing choice late, as when the uncertainty files arrive after `between`.
export const gradeLosingRetryAfter = (between: () => void) => {
  const quality = analysisOf(false, 1.5);
  withFakeTimers(() => {
    const drill = committedHarness();
    drill.renderPending(quality, () => exactAdmission(false));
    between();
    drill.render(quality);
  });
};

// Storage that will not take one key, and takes everything else.
export const withRefusedKey = (key: string, run: () => void) => {
  const write = localStorage.setItem.bind(localStorage);
  const setItem = jest
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation((name, value) => {
      if (name === key) {
        throw new Error("quota");
      }
      write(name, value);
    });
  try {
    run();
  } finally {
    setItem.mockRestore();
  }
};
