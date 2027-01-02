import * as classes from "./PlayBotHand.module.css";
import {
  addPlayFlag,
  hasPlayFlag,
  removePlayFlag,
} from "../ui/urlAnalysisState";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { getInitialProps } from "../ui/getInitialProps";

type View =
  | {
      // Read from the address now, as a reload may have started on another hand.
      readonly hand: ReturnType<typeof getInitialProps>;
      // Linked is a hand opened from its review: play waits, hidden, for the way back.
      readonly mode: "linked" | "returned";
    }
  // From the button, which the screen it opens has just hidden.
  | { readonly isFromButton: true; readonly mode: "play" }
  | { readonly isFromButton?: false; readonly mode: "play" | "trainer" };

const PLAY_FROM_TRAINER = { isPlayFromTrainer: true };

const isPlayFromTrainer = (state: unknown): boolean =>
  typeof state === "object" && state !== null && "isPlayFromTrainer" in state;

const trainerView = (mode: "linked" | "returned"): View => ({
  hand: getInitialProps(window.location.search),
  mode,
});

// Hiding the screen loses its scroll position and its focus.
const capturePlace = (focused: HTMLElement) => {
  const screen = document.querySelector<HTMLElement>(
    `.${classes.screen}:not([hidden])`,
  );
  return screen === null
    ? null
    : {
        focused,
        screen,
        scrollTop: screen.scrollTop,
      };
};

const viewAfterNavigation =
  (mode: "linked" | "returned") =>
  (previous: View): View => {
    if (hasPlayFlag(window.location.search)) {
      return { mode: "play" };
    }
    // Any other step is between two trainer hands, which the trainer restores itself.
    return previous.mode === "play" ? trainerView(mode) : previous;
  };

export function useDiscardOrPlayTrainerScreen() {
  const [view, setView] = useState<View>(() => ({
    mode: hasPlayFlag(window.location.search) ? "play" : "trainer",
  }));
  // A linked hand is a different board, so it starts a trainer of its own.
  const [trainerKey, setTrainerKey] = useState(0);
  // A review link leaves two trainer hands in history, and one kept board cannot serve both.
  const [hasOpenedReview, setHasOpenedReview] = useState(false);
  const place = useRef<ReturnType<typeof capturePlace>>(null);
  const isReturning = useRef(false);

  useEffect(() => {
    const handlePopState = () => {
      place.current =
        capturePlace(document.activeElement as HTMLElement) ?? place.current;
      setView(viewAfterNavigation(isReturning.current ? "returned" : "linked"));
      isReturning.current = false;
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  useLayoutEffect(() => {
    if (view.mode === "play" && place.current !== null) {
      const { focused, screen, scrollTop } = place.current;
      focused.focus({ preventScroll: true });
      screen.scrollTop = scrollTop;
    }
  }, [view]);

  const handleOpenTrainer = useCallback((link: HTMLAnchorElement) => {
    // Not every browser focuses a clicked link, so it is named here.
    place.current = capturePlace(link);
    // Null state is what marks a fresh link rather than a restored decision.
    window.history.pushState(null, "", link.href);
    setTrainerKey((key) => key + 1);
    setHasOpenedReview(true);
    setView(trainerView("linked"));
  }, []);

  const handlePlay = useCallback(() => {
    const { hash, pathname, search } = window.location;
    window.history.pushState(
      PLAY_FROM_TRAINER,
      "",
      `${pathname}${addPlayFlag(search)}${hash}`,
    );
    setView({ isFromButton: true, mode: "play" });
  }, []);

  const handleReturn = useCallback(() => {
    const { hash, pathname, search } = window.location;
    // The trainer is one step back, so stepping there leaves no second copy.
    if (isPlayFromTrainer(window.history.state)) {
      // The same return as below, so a sort chosen in play comes along.
      isReturning.current = true;
      window.history.back();
      return;
    }
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${removePlayFlag(search)}${hash}`,
    );
    // Any trainer behind this play screen shows a hand the address no longer names.
    setTrainerKey((key) => key + 1);
    setView(trainerView("returned"));
  }, []);

  return {
    handleOpenTrainer,
    handlePlay,
    handleReturn,
    hasOpenedReview,
    trainerKey,
    view,
  };
}
