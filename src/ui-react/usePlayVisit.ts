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
      // A hand opened from its review: play waits, hidden, for the way back.
      readonly linkedHand: ReturnType<typeof getInitialProps>;
      readonly mode: "linked";
    }
  | { readonly mode: "play" | "returned" | "trainer" };

const linkedView = (): View => ({
  linkedHand: getInitialProps(window.location.search),
  mode: "linked",
});

const viewAfterNavigation = (previous: View): View => {
  if (hasPlayFlag(window.location.search)) {
    return { mode: "play" };
  }
  // Any other step is between two trainer hands, which the trainer restores itself.
  return previous.mode === "play" ? linkedView() : previous;
};

export function usePlayVisit() {
  const [view, setView] = useState<View>(() => ({
    mode: hasPlayFlag(window.location.search) ? "play" : "trainer",
  }));
  const restorePlace = useRef<(() => void) | null>(null);

  useEffect(() => {
    const handlePopState = () => setView(viewAfterNavigation);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  useLayoutEffect(() => {
    if (view.mode === "play") {
      restorePlace.current?.();
      restorePlace.current = null;
    }
  }, [view]);

  const handleOpenTrainer = useCallback((link: HTMLAnchorElement) => {
    // Hiding the screen loses its scroll position and the link's focus.
    const screen = link.closest(`.${classes.screen}`) as HTMLElement;
    const { scrollTop } = screen;
    restorePlace.current = () => {
      link.focus({ preventScroll: true });
      screen.scrollTop = scrollTop;
    };
    // Null state is what marks a fresh link rather than a restored decision.
    window.history.pushState(null, "", link.href);
    setView(linkedView());
  }, []);

  const handleReturn = useCallback(() => {
    const { hash, pathname, search } = window.location;
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${removePlayFlag(search)}${hash}`,
    );
    setView({ mode: "returned" });
  }, []);

  return { handleOpenTrainer, handleReturn, view };
}
