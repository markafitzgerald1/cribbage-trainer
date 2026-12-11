import * as cribLoader from "../game/expectedCribPointsTableLoader";
import * as playLoader from "../game/expectedPlayPointsTableLoader";
import type {
  DeadlineJudgment,
  RecordedAdmission,
} from "../ui/recordedAdmission";
import { type LoadCribTable, type LoadPlayTable } from "./expectedTables";
import { useEffect, useMemo } from "react";
import type { CribRole } from "../game/expectedCribPoints";
import type { DealtCard } from "../game/DealtCard";
import type { RenderedAnalysis } from "./useDiscardTelemetry";
import type { TableIdentity } from "../game/tableIdentity";
import { type UncertaintySource } from "../game/uncertaintyLoader";
import { allScoredKeepDiscardsByExpectedNetScoreDescending } from "../analysis/analysis";
import { shippedCribUncertainty } from "../game/cribUncertaintyLoader";
import { shippedPlayUncertainty } from "../game/playUncertaintyLoader";
import { useChosenDiagnosticInfo } from "./useChosenDiagnosticInfo";
import { useExpectedTables } from "./useExpectedTables";

// A rest tuple rather than four parameters, the same shape as the tally's ReportAnalysisRendered.
export type AnalysisRenderedHandler = (
  ...args: [
    analysis: RenderedAnalysis,
    tableIdentity?: TableIdentity | null,
    admission?: RecordedAdmission | null,
    judgeAtDeadline?: DeadlineJudgment | null,
  ]
) => void;

// What a scored discard actually reports, with nothing left out.
export type ScoredAnalysisArgs = Required<Parameters<AnalysisRenderedHandler>>;

interface ScoredDiscardInput {
  readonly cribRole: CribRole;
  readonly dealtCards: readonly DealtCard[];
  readonly cribUncertaintySource?: UncertaintySource;
  readonly loadCribTable?: LoadCribTable;
  readonly loadPlayTable?: LoadPlayTable;
  readonly onAnalysisRendered: (...args: ScoredAnalysisArgs) => void;
  readonly playUncertaintySource?: UncertaintySource;
  readonly tableIdentity?: TableIdentity | null;
}

/*
 * Scores the discard a set of cards shows and reports it once the means are
 * in, whether those cards are on screen or only held for the tally.
 */
export const useScoredDiscard = ({
  cribRole,
  dealtCards,
  cribUncertaintySource = shippedCribUncertainty,
  loadCribTable = cribLoader.loadTable,
  loadPlayTable = playLoader.loadTable,
  onAnalysisRendered,
  playUncertaintySource = shippedPlayUncertainty,
  tableIdentity = null,
}: ScoredDiscardInput) => {
  const { handleRetry, loadError, tables } = useExpectedTables(
    loadCribTable,
    loadPlayTable,
    tableIdentity,
  );

  const scoredKeepDiscardsByNetScore = useMemo(
    () =>
      tables
        ? allScoredKeepDiscardsByExpectedNetScoreDescending(
            dealtCards,
            cribRole,
            tables,
          )
        : [],
    [cribRole, dealtCards, tables],
  );
  const diagnostics = useChosenDiagnosticInfo({
    cribRole,
    cribUncertaintySource,
    dealtCards,
    playUncertaintySource,
    scoredOptions: scoredKeepDiscardsByNetScore,
    tables,
  });
  const {
    admission,
    judgeAtDeadline,
    oppositeRoleLoss: oppositeRoleExpectedPointsLoss,
    quality,
  } = diagnostics;
  const renderedAnalysis = useMemo(
    (): RenderedAnalysis => ({
      cribRole,
      oppositeRoleExpectedPointsLoss,
      quality,
    }),
    [cribRole, oppositeRoleExpectedPointsLoss, quality],
  );
  useEffect(() => {
    // The scored options are a dependency because Back and Forward swap the hand while this component stays mounted.
    if (tables !== null) {
      onAnalysisRendered(
        renderedAnalysis,
        tables.tableIdentity ?? null,
        admission,
        judgeAtDeadline,
      );
    }
  }, [
    admission,
    judgeAtDeadline,
    onAnalysisRendered,
    renderedAnalysis,
    tables,
  ]);

  return {
    ...diagnostics,
    handleRetry,
    loadError,
    renderedAnalysis,
    scoredKeepDiscardsByNetScore,
    tables,
  };
};
