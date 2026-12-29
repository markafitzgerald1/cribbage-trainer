import { type Screen, seatLabel } from "./playBotHandScreen";
import { useLayoutEffect, useRef } from "react";
import type { PlayEvent } from "../ui/trackEvent";
import { otherSeat } from "../game/pegging";
import { seatValue } from "./playBotHandHistory";

export const usePlayScreenReports = (
  screen: Screen,
  reportEvent: (...event: PlayEvent) => void,
) => {
  const reported = useRef<Screen | null>(null);
  useLayoutEffect(() => {
    if (reported.current === screen) {
      return;
    }
    reported.current = screen;
    switch (screen.kind) {
      case "deal-error":
        reportEvent("play_error", { stage: "deal", tryId: screen.tryId });
        break;
      case "retry-policy":
        reportEvent("play_error", { stage: "bot_policy", tryId: screen.tryId });
        break;
      case "complete": {
        const { pegging, totals, playerSeat: completedSeat } = screen.hand;
        const botSeat = otherSeat(completedSeat);
        reportEvent("play_hand_completed", {
          botPeggingPoints: seatValue(pegging.points, botSeat),
          botTotalPoints: seatValue(totals, botSeat),
          playerPeggingPoints: seatValue(pegging.points, completedSeat),
          playerTotalPoints: seatValue(totals, completedSeat),
          seat: seatLabel(completedSeat),
          tryId: screen.tryId,
        });
        break;
      }
      default:
        break;
    }
  }, [reportEvent, screen]);
};
