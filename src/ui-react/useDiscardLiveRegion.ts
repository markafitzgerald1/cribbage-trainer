import type { DealtCard } from "../game/DealtCard";
import type { PracticeDrillPhase } from "./usePracticeDrill";
import { discardIsComplete } from "../game/discardIsComplete";
import { useState } from "react";

export interface DiscardLiveRegion {
  readonly handleFailureChange: (failure: string) => void;
  readonly handleStatusChange: (status: string) => void;
  readonly isAnalysisVisible: boolean;
  readonly liveRegionAlert: string;
  readonly liveRegionStatus: string;
}

export const useDiscardLiveRegion = (
  dealtCards: readonly DealtCard[],
  isDrillActive: boolean,
  drillPhase: PracticeDrillPhase,
): DiscardLiveRegion => {
  const [analysisStatus, setAnalysisStatus] = useState("");
  const [loadFailure, setLoadFailure] = useState("");
  const isAnalysisVisible =
    discardIsComplete(dealtCards) &&
    (!isDrillActive || drillPhase === "revealed");

  return {
    handleFailureChange: setLoadFailure,
    handleStatusChange: setAnalysisStatus,
    isAnalysisVisible,
    liveRegionAlert: isAnalysisVisible ? loadFailure : "",
    liveRegionStatus: isAnalysisVisible ? analysisStatus : "",
  };
};
