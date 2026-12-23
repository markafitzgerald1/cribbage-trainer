import { type Card, parseHand, serializeHand } from "../game/Card";
/* jscpd:ignore-start */
import {
  type MistakeQueueItem,
  SUCCESSES_FOR_MASTERY,
  buildMistakeQueue,
  sampleMistakeQueueByPriority,
} from "../ui/mistakeQueue";
import {
  type RecordedAdmission,
  exactAdmission,
} from "../ui/recordedAdmission";
import {
  invertSuitPermutation,
  permuteCardSuits,
  suitPermutationForView,
} from "../game/suitPermutation";
import {
  practiceCommit,
  reportRetry,
  reportTraining,
} from "../ui/trainingTelemetry";
import { readTallyForDisplay, recordPracticeAttempt } from "../ui/discardTally";
import { useCallback, useRef, useState } from "react";
import type { AnalysisRenderedHandler } from "./ScoredPossibleKeepDiscards";
import type { CribRole } from "../game/expectedCribPoints";
import type { DealtCard } from "../game/DealtCard";
import type { DisplayedHandRelabeling } from "./useDiscardTally";
import type { DrillSource } from "../ui/trackEvent";
import type { ReportAnalysisRendered } from "./useAnalysisReporting";
import type { TableIdentity } from "../game/tableIdentity";
import { discardIsComplete } from "../game/discardIsComplete";
import { toDealtCards } from "../game/toDealtCards";
import { useRetryGrading } from "./useRetryGrading";
/* jscpd:ignore-end */

// Draw one specific mistake, or let the sampler pick; both optional, exposed by the tally view and its queue dialog.
type StartDrill = (
  item: MistakeQueueItem,
  source?: DrillSource,
  queueSize?: number,
) => void;
export type StartDrillHandler = StartDrill | null;
export type StartAutoDrillHandler = (() => void) | null;

export interface PracticeDrillHand {
  readonly cribRole: CribRole;
  readonly dealtCards: DealtCard[];
}

/*
 * The result of one committed drill choice, phrased as what changed rather
 * than a bare right or wrong: the discard chosen last time and its cost, the
 * discard chosen now and its cost, and where the mastery streak now stands.
 * A player who watches their own reasoning move is the one who stops
 * re-deriving the recommendation.
 */
export interface PracticeVerdict {
  readonly originalTableIdentity?: TableIdentity | null;
  readonly retryTableIdentity?: TableIdentity | null;
  readonly chosenDiscard: string;
  readonly chosenLoss: number;
  readonly consecutiveSuccesses: number;
  readonly isMastered: boolean;
  readonly isOptimal: boolean;
  // A positive loss the live noise verdict called within noise, which counted as a success; never true for an optimal choice.
  readonly isWithinNoise: boolean;
  readonly previousDiscard: string | null;
  readonly previousLoss: number;
}

// The caption's own verdict, as the analysis recorded it; no admission, or one this build cannot read, grades exactly.
const isRetryWithinNoise = (
  isOptimal: boolean,
  admission: RecordedAdmission | null,
): boolean =>
  !isOptimal &&
  admission !== null &&
  admission !== "pending" &&
  admission.basis === "sampling-noise-v1" &&
  !admission.eligible;

export type PracticeDrillPhase = "choosing" | "revealed";

export interface PracticeDrill {
  readonly activeItem: MistakeQueueItem | null;
  // Drops the retained drill state without touching the board — for a history restore, which brings its own hand back.
  readonly clearDrill: () => void;
  // Forwards to the caller's own analysis handler, then records the drill attempt once the answer is on screen.
  readonly handleAnalysisRendered: AnalysisRenderedHandler;
  readonly handleStartAutoDrill: () => void;
  readonly handleStartDrill: StartDrill;
  readonly hasNextHand: boolean;
  readonly isActive: boolean;
  readonly onCommit: () => void;
  // The "Exit drill" action: leaves practice and deals a fresh authentic hand.
  readonly onExit: () => void;
  readonly onNextHand: () => void;
  readonly phase: PracticeDrillPhase;
  readonly verdict: PracticeVerdict | null;
}

interface UsePracticeDrillArgs {
  // The crib role on the board, so the drill can tell its own hand from the same six cards resubmitted under the opposite role.
  readonly cribRole: CribRole;
  // Deals a fresh authentic hand — how "Exit drill" and an exhausted queue return the player to normal play.
  readonly dealFreshHand: () => void;
  readonly dealtCards: readonly DealtCard[];
  readonly generateRandomNumber: () => number;
  // The manual hand-load path, so the loaded hand is flagged practice and never enters the headline averages.
  readonly loadHand: (hand: PracticeDrillHand, cause: "drill") => void;
  readonly onAnalysisRendered: ReportAnalysisRendered;
}

/*
 * The board, previous discard, and tally identity must use the same
 * permutation. Derive it from the item and view count so browsing without
 * committing still changes the view and leaves the seeded RNG untouched.
 */
const drillRelabeling = (
  item: MistakeQueueItem,
  viewIndex: number,
): DisplayedHandRelabeling =>
  suitPermutationForView(item.cards, item.handKey, viewIndex);

const permutedDrillCards = (
  item: MistakeQueueItem,
  viewIndex: number,
): Card[] => permuteCardSuits(item.cards, drillRelabeling(item, viewIndex));

// The one place a drill hand is turned into cards on the board.
const toDrillHand = (
  item: MistakeQueueItem,
  viewIndex: number,
): PracticeDrillHand => ({
  cribRole: item.cribRole,
  dealtCards: toDealtCards(permutedDrillCards(item, viewIndex), []),
});

/*
 * The verdict panel's "Then" row must show the mistake's previous discard
 * in the same relabeled suits as the hand on screen, or the two rows name
 * cards that are not in front of the player — coherence over preserving the
 * original record, which stays untouched in storage either way.
 */
const permutedPreviousDiscard = (
  item: MistakeQueueItem,
  viewIndex: number,
): string | null =>
  item.previousDiscard === null
    ? null
    : serializeHand(
        permuteCardSuits(
          parseHand(item.previousDiscard),
          drillRelabeling(item, viewIndex),
        ),
      );

interface GradeRetryInput {
  readonly consented: boolean;
  readonly qualityConsented: boolean;
  readonly at: number;
  readonly activeItem: MistakeQueueItem;
  readonly activeViewIndex: number;
  readonly dealtCards: readonly DealtCard[];
  readonly quality: {
    readonly expectedPointsLoss: number;
    readonly isOptimal: boolean;
  };
  readonly settled: RecordedAdmission | null;
  readonly tableIdentity: TableIdentity | null;
}

// Writes the attempt and returns the verdict read back from the record just written.
const gradeRetry = ({
  activeItem,
  at,
  activeViewIndex,
  dealtCards,
  consented,
  qualityConsented,
  quality,
  settled,
  tableIdentity,
}: GradeRetryInput): PracticeVerdict => {
  const { expectedPointsLoss, isOptimal } = quality;
  const isWithinNoise = isRetryWithinNoise(isOptimal, settled);
  const isSuccess = isOptimal || isWithinNoise;
  const detail = {
    basis: isWithinNoise
      ? ("sampling-noise-v1" as const)
      : ("exact-v1" as const),
    discardKey: serializeHand(
      permuteCardSuits(
        dealtCards.filter((card) => !card.kept),
        invertSuitPermutation(drillRelabeling(activeItem, activeViewIndex)),
      ),
    ),
    expectedPointsLoss,
    isOptimal,
    outcome: isSuccess ? ("success" as const) : ("failure" as const),
    tableIdentity,
  };
  const attempt = { at, detail, handKey: activeItem.handKey };
  let storedStreak: number | null = null;
  const latestRecord = -1;
  recordPracticeAttempt(
    isOptimal
      ? { ...attempt, isOptimal: true }
      : { ...attempt, expectedPointsLoss, isOptimal: false },
    (before, after, isDurable) => {
      const previous = before.practice.find(
        (record) => record.handKey === attempt.handKey,
      );
      for (const record of after.practice.slice(latestRecord)) {
        storedStreak = record.consecutiveSuccesses;
        // A history that could not be saved would give a later try the same ordinal and report mastery again.
        if (consented && isDurable) {
          reportRetry(
            record,
            { ...detail, qualityAtCommit: qualityConsented },
            previous?.masteredAt === record.masteredAt
              ? null
              : activeItem.previousDiscardLoss,
          );
        }
      }
    },
    consented,
  );
  /*
   * Read the streak back from the record just written, not from the
   * activeItem snapshot taken when the drill started: recordPracticeAttempt
   * merges against whatever another tab has stored since, so the snapshot's
   * consecutiveSuccesses can be stale (an external miss can have reset it,
   * which would otherwise let this tab display two successes and declare
   * mastery over a stored streak of one).
   */
  const localStreakEstimate = isSuccess
    ? activeItem.consecutiveSuccesses + 1
    : 0;
  const consecutiveSuccesses = storedStreak ?? localStreakEstimate;
  return {
    chosenDiscard: serializeHand(dealtCards.filter((card) => !card.kept)),
    chosenLoss: expectedPointsLoss,
    consecutiveSuccesses,
    isMastered: consecutiveSuccesses >= SUCCESSES_FOR_MASTERY,
    isOptimal,
    isWithinNoise,
    originalTableIdentity: activeItem.tableIdentity ?? null,
    previousDiscard: permutedPreviousDiscard(activeItem, activeViewIndex),
    previousLoss: activeItem.previousDiscardLoss,
    retryTableIdentity: tableIdentity,
  };
};

const activeHandsExist = (): boolean =>
  buildMistakeQueue(readTallyForDisplay()).some((item) => !item.isMastered);

export const usePracticeDrill = ({
  cribRole,
  dealFreshHand,
  dealtCards,
  generateRandomNumber,
  loadHand,
  onAnalysisRendered,
}: UsePracticeDrillArgs): PracticeDrill => {
  const [activeItem, setActiveItem] = useState<MistakeQueueItem | null>(null);
  // Which view of activeItem is on screen, captured alongside it in beginWith so every read of the two during its lifetime agrees.
  const [activeViewIndex, setActiveViewIndex] = useState(0);
  const [committed, setCommitted] = useState<ReturnType<
    typeof practiceCommit
  > | null>(null);
  const [verdict, setVerdict] = useState<PracticeVerdict | null>(null);
  const [hasNextHand, setHasNextHand] = useState(false);
  const pendingGrade = useRetryGrading();
  /*
   * How many times this browser tab has loaded each mistake, keyed by
   * handKey rather than object identity: sampling can hand back a fresh
   * MistakeQueueItem object for the same underlying mistake, and it still
   * owes that mistake the next view in its sequence, not a reset one.
   * Session-scoped rather than persisted on the mistake queue item on
   * purpose — storing it would mean extending MistakeQueueItem's own
   * shape, which is out of this feature's scope (see AGENTS.md's
   * mistake-queue scope note); resetting on reload costs nothing the
   * browse-and-back-out flow this exists for actually does, since that
   * flow never reloads in the middle of it.
   */
  const viewCounts = useRef(new Map<string, number>());

  /*
   * A drill owns the board only while its own six cards and crib role are on
   * it. Deal, a history move, or an Enter-cards submission (which can even
   * resubmit the same cards under the opposite role) replaces the board
   * without an explicit exit; reporting the drill inactive then keeps its
   * panel from lingering over an unrelated hand and its recorder from
   * scoring one. `serializeHand` ignores the kept flags, so choosing the
   * discards does not trip it.
   *
   * The one hole that leaves: the drill's own six cards carry a zero-discard
   * history entry, so Back onto it after a commit still matches (same cards,
   * same role) while resetting the selection. Rather than leave a revealed
   * panel showing a stale verdict over frozen, now-empty cards, the drill is
   * also over once its checked discard is gone — the hand stays on the board
   * and the analysis is simply shown, the same degradation a reload gives.
   *
   * Compared against the permuted cards actually loaded onto the board, not
   * `activeItem.cards` verbatim — the two differ by suit once a drill is
   * showing a relabeled hand, and `serializeHand` is suit-exact.
   */
  const drillLive =
    activeItem !== null &&
    cribRole === activeItem.cribRole &&
    serializeHand(dealtCards) ===
      serializeHand(permutedDrillCards(activeItem, activeViewIndex)) &&
    !(committed !== null && !discardIsComplete(dealtCards));

  const resetActiveDrill = useCallback(() => {
    setActiveItem(null);
    setActiveViewIndex(0);
    setCommitted(null);
    setVerdict(null);
    setHasNextHand(false);
  }, []);

  /*
   * When the drill stops holding the board it is finished, not merely
   * hidden: clearing the retained phase and verdict here — React's
   * sanctioned "adjust state while rendering" path, which it retries
   * without committing the discarded output — is what stops selecting two
   * cards on a Back-restored hand from resurrecting the old drill with its
   * stale verdict. `beginWith` resets the recorded flag before the next drill, so
   * it needs no reset here. A pending deadline grade deliberately survives
   * this reset: it belongs to the retry that was left, not to the board.
   */
  if (activeItem !== null && !drillLive) {
    resetActiveDrill();
  }

  const beginWith = useCallback(
    (
      item: MistakeQueueItem,
      source: DrillSource | null = "queue",
      queueSize?: number,
    ) => {
      pendingGrade.start(item.handKey);
      const viewIndex = viewCounts.current.get(item.handKey) ?? 0;
      viewCounts.current.set(item.handKey, viewIndex + 1);
      setActiveItem(item);
      setActiveViewIndex(viewIndex);
      setCommitted(null);
      setVerdict(null);
      const queue = buildMistakeQueue(readTallyForDisplay());
      setHasNextHand(queue.some((candidate) => !candidate.isMastered));
      loadHand(toDrillHand(item, viewIndex), "drill");
      if (source !== null) {
        reportTraining("drill_started", {
          queueSize: queueSize ?? queue.length,
          source,
        });
        if (source === "chart") {
          reportTraining("practice_hand_requested", { source });
        }
      }
    },
    [loadHand, pendingGrade],
  );

  const drawNext = useCallback(
    (excludeHandKey: string | null) =>
      sampleMistakeQueueByPriority(
        buildMistakeQueue(readTallyForDisplay()),
        generateRandomNumber(),
        excludeHandKey,
      ),
    [generateRandomNumber],
  );

  const startAutoDrill = useCallback(() => {
    const next = drawNext(null);
    if (next !== null) {
      beginWith(next);
    }
  }, [beginWith, drawNext]);

  const clearDrill = useCallback(() => {
    pendingGrade.reset();
    resetActiveDrill();
  }, [pendingGrade, resetActiveDrill]);

  // "Exit drill": drop practice and deal a fresh authentic hand rather than leaving the drilled study hand on the board.
  const onExit = useCallback(() => {
    clearDrill();
    dealFreshHand();
  }, [clearDrill, dealFreshHand]);

  const onCommit = useCallback(() => {
    setCommitted(practiceCommit());
  }, []);

  const onNextHand = useCallback(() => {
    if (activeItem === null) {
      return;
    }
    // Exclude the hand just drilled so "Draw another" interleaves rather than repeating it back to back.
    const next = drawNext(activeItem.handKey);
    if (next === null) {
      onExit();
      return;
    }
    beginWith(next, null);
  }, [activeItem, beginWith, drawNext, onExit]);

  const handleAnalysisRendered: AnalysisRenderedHandler = useCallback(
    (...args: Parameters<AnalysisRenderedHandler>) => {
      const [
        analysis,
        tableIdentity = null,
        admission = null,
        judgeAtDeadline = null,
      ] = args;
      /*
       * The board is this drill's relabeled stand-in for `activeItem`, so the
       * tally is told which renaming to undo before it decides what decision
       * it just watched (#809). The render-time reset above is what makes the
       * bare null check enough: `activeItem` is non-null only in a committed
       * render where this drill still holds the board.
       */
      onAnalysisRendered(
        analysis,
        activeItem === null
          ? null
          : drillRelabeling(activeItem, activeViewIndex),
        tableIdentity,
        admission,
        judgeAtDeadline,
      );
      if (
        activeItem === null ||
        analysis.cribRole !== activeItem.cribRole ||
        committed === null ||
        pendingGrade.isRecorded() ||
        analysis.quality === null
      ) {
        return;
      }
      const { quality } = analysis;
      const { at: startedAt, consented, qualityConsented } = committed;
      const grade = (
        settled: RecordedAdmission | null,
        at: number,
      ): PracticeVerdict =>
        gradeRetry({
          activeItem,
          activeViewIndex,
          at,
          consented,
          dealtCards,
          quality,
          qualityConsented,
          settled,
          tableIdentity,
        });
      const announce = (settled: RecordedAdmission | null) => {
        const graded = grade(settled, startedAt);
        setHasNextHand(activeHandsExist());
        setVerdict(graded);
      };
      if (admission === "pending") {
        pendingGrade.defer(
          activeItem.handKey,
          () =>
            judgeAtDeadline === null
              ? exactAdmission(false)
              : judgeAtDeadline(),
          (settled, isSameDrill) => {
            if (isSameDrill) {
              pendingGrade.markRecorded();
            }
            grade(settled, startedAt);
          },
        );
        return;
      }
      pendingGrade.settle();
      pendingGrade.markRecorded();
      announce(admission);
    },
    [
      activeItem,
      activeViewIndex,
      dealtCards,
      onAnalysisRendered,
      pendingGrade,
      committed,
    ],
  );

  /*
   * The render-time reset above guarantees `activeItem` is null in every
   * committed render where the drill no longer holds the board, so the raw
   * state is already the masked state — no `drillLive` gate is needed here.
   */
  return {
    activeItem,
    clearDrill,
    handleAnalysisRendered,
    handleStartAutoDrill: startAutoDrill,
    handleStartDrill: beginWith,
    hasNextHand,
    isActive: activeItem !== null,
    onCommit,
    onExit,
    onNextHand,
    phase: committed === null ? "choosing" : "revealed",
    verdict,
  };
};
