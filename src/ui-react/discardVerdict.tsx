import * as classes from "./ScoredPossibleKeepDiscards.module.css";
import type { ChosenDiagnosticInfo } from "./useChosenDiagnosticInfo";
import { NoiseVerdictBadge } from "./NoiseVerdictBadge";
import { renderRoleLossPairText } from "./RoleLossPairText";

// Shared by the analysis caption and the post-hand review, so one discard never reads two ways.
export const renderDiscardVerdict = ({
  chosenClassification,
  noiseBadgeTitle,
  optimalMargin,
  rolePair,
  withinNoiseThreshold,
}: Pick<
  ChosenDiagnosticInfo,
  | "chosenClassification"
  | "noiseBadgeTitle"
  | "optimalMargin"
  | "rolePair"
  | "withinNoiseThreshold"
>) =>
  chosenClassification === null ? (
    <span className={classes.optimalBadge}>{optimalMargin.label}</span>
  ) : (
    <>
      {withinNoiseThreshold === null ? (
        <span className={classes.subOptimalBadge}>
          Sub-optimal: {renderRoleLossPairText(rolePair)}
        </span>
      ) : (
        <NoiseVerdictBadge
          rolePair={rolePair}
          threshold={withinNoiseThreshold}
          title={noiseBadgeTitle}
        />
      )}
      <span className={classes.diagnosticReason}>
        {chosenClassification.gainPart === null ? (
          <span className={classes.diagnosticSide}>
            {chosenClassification.lossPart}
          </span>
        ) : (
          <>
            <span className={classes.diagnosticSide}>
              {chosenClassification.gainPart}
            </span>{" "}
            <span className={classes.diagnosticSide}>
              {chosenClassification.comparisonOperator}{" "}
              {chosenClassification.lossPart}
            </span>
          </>
        )}
      </span>
    </>
  );
