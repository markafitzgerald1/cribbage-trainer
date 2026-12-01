import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import type { DealtCard } from "../game/DealtCard";

const NOTICE_MS = 3000;
const departureKey = () => `practiceDeparture:${window.location.pathname}`;

const setDeparture = (departed: boolean) => {
  try {
    if (departed) {
      window.sessionStorage.setItem(departureKey(), "true");
    } else {
      window.sessionStorage.removeItem(departureKey());
    }
  } catch {
    // Navigation still works when storage is blocked.
  }
};

const hasDeparture = (): boolean => {
  try {
    return window.sessionStorage.getItem(departureKey()) !== null;
  } catch {
    return false;
  }
};

type Board = readonly DealtCard[];

export const usePracticeNavigation = (
  dealtCards: Board,
  isActive: boolean,
  clearDrill: () => void,
) => {
  const [noticeBoard, setNoticeBoard] = useState<Board | null>(() =>
    hasDeparture() ? dealtCards : null,
  );
  const endDrillForNavigation = useCallback(
    (restoredBoard: Board) => {
      clearDrill();
      if (isActive) {
        setNoticeBoard(restoredBoard);
      }
    },
    [clearDrill, isActive],
  );

  useEffect(() => {
    setDeparture(false);
  }, []);

  useLayoutEffect(() => {
    const handlePageHide = () => setDeparture(true);
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setDeparture(false);
        endDrillForNavigation(dealtCards);
      }
    };
    if (isActive) {
      window.addEventListener("pagehide", handlePageHide);
      window.addEventListener("pageshow", handlePageShow);
    }
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [dealtCards, endDrillForNavigation, isActive]);

  useEffect(() => {
    if (noticeBoard === null) {
      return () => null;
    }
    const timer = setTimeout(() => setNoticeBoard(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [noticeBoard]);

  return {
    endDrillForNavigation,
    showRestoredHandNotice: noticeBoard === dealtCards,
  };
};
