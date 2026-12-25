import * as classes from "./PlayBotHand.module.css";
import { hasPlayFlag, removePlayFlag } from "../ui/urlAnalysisState";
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
  | { readonly mode: "play" | "trainer" };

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

const viewAfterNavigation = (previous: View): View => {
  if (hasPlayFlag(window.location.search)) {
    return { mode: "play" };
  }
  // Any other step is between two trainer hands, which the trainer restores itself.
  return previous.mode === "play" ? trainerView("linked") : previous;
};

export function useDiscardOrPlayTrainerScreen() {
  const [view, setView] = useState<View>(() => ({
    mode: hasPlayFlag(window.location.search) ? "play" : "trainer",
  }));
  const place = useRef<ReturnType<typeof capturePlace>>(null);

  useEffect(() => {
    const handlePopState = () => {
      place.current =
        capturePlace(document.activeElement as HTMLElement) ?? place.current;
      setView(viewAfterNavigation);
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
    setView(trainerView("linked"));
  }, []);

  const handleReturn = useCallback(() => {
    const { hash, pathname, search } = window.location;
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${removePlayFlag(search)}${hash}`,
    );
    setView(trainerView("returned"));
  }, []);

  return { handleOpenTrainer, handleReturn, view };
}
