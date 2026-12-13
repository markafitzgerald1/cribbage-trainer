import { type Card, serializeHand } from "../game/Card";
import { useCallback, useState } from "react";
import type { CribRole } from "../game/expectedCribPoints";
import type { DealState } from "./useDealHand";
import { reportTraining } from "../ui/trainingTelemetry";
import { toDealtCards } from "../game/toDealtCards";

export const useEnterCardsDialog = (
  { cribRole: currentCribRole, dealtCards }: DealState,
  setDealState: (state: DealState) => void,
  isDrillActive: boolean,
) => {
  const [show, setShow] = useState(false);
  if (show && isDrillActive) {
    setShow(false);
  }
  const handleOpen = useCallback(() => {
    setShow(true);
    reportTraining("enter_cards_opened", {});
  }, []);
  const handleClose = useCallback(() => {
    setShow(false);
  }, []);
  const handleSubmit = useCallback(
    (cards: Card[], cribRole: CribRole) => {
      const isUnchanged =
        cribRole === currentCribRole &&
        dealtCards.every((card) => card.kept) &&
        serializeHand(cards) === serializeHand(dealtCards);
      if (!isUnchanged) {
        setDealState({
          cribRole,
          dealtCards: toDealtCards(cards, null),
        });
      }
      setShow(false);
    },
    [currentCribRole, dealtCards, setDealState],
  );
  return { handleClose, handleOpen, handleSubmit, show };
};
