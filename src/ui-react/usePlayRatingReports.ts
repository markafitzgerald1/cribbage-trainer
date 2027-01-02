import { PLAY_RATING_SCHEMA_VERSION, type PlayEvent } from "../ui/trackEvent";
import { useCallback, useEffect, useRef } from "react";
import type { BotHandResult } from "../game/botHand";
import { policyFilesId } from "../game/pegPolicyShardLoader";
import { seatLabel } from "./playBotHandScreen";
import { shippedTableIdentity } from "../game/tableIdentity";

// Enough of each digest to tell releases apart within an analytics value.
const ID_LENGTH = 12;
const shortId = (digest: string) => digest.slice(0, ID_LENGTH);
const tableId = `${shortId(shippedTableIdentity.crib.means_sha256)}-${shortId(shippedTableIdentity.play.means_sha256)}`;
const policyId = shortId(policyFilesId);

interface RatedHand {
  readonly schemaVersion: number;
  readonly seat: "dealer" | "pone";
  readonly tryId: string;
}

export const usePlayRatingReports = (
  { playerSeat }: BotHandResult,
  tryId: string,
  reportEvent: (...event: PlayEvent) => void,
) => {
  // A rating can settle after the review has gone, or after consent changes the reporter.
  const latestReport = useRef(reportEvent);
  useEffect(() => {
    latestReport.current = reportEvent;
  }, [reportEvent]);
  const sent = useRef(new Set<PlayEvent[0]>());

  const sendOnce = useCallback(
    (toEvent: (shared: RatedHand) => PlayEvent) => {
      const event = toEvent({
        schemaVersion: PLAY_RATING_SCHEMA_VERSION,
        seat: seatLabel(playerSeat),
        tryId,
      });
      if (!sent.current.has(event[0])) {
        sent.current.add(event[0]);
        latestReport.current(...event);
      }
    },
    [playerSeat, tryId],
  );
  const reportDiscardLoss = useCallback(
    (expectedPointsLoss: number) =>
      sendOnce((shared) => [
        "play_discard_rated",
        { ...shared, expectedPointsLoss, tableId },
      ]),
    [sendOnce],
  );
  const reportPeggingLoss = useCallback(
    (peggingPointsLoss: number) =>
      sendOnce((shared) => [
        "play_pegging_rated",
        { ...shared, peggingPointsLoss, policyId },
      ]),
    [sendOnce],
  );
  return { reportDiscardLoss, reportPeggingLoss };
};
