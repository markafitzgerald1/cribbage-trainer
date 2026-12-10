import { PlayUnavailable, renderPlayNotice } from "./PlayUnavailable";
import { Suspense, createElement, lazy, useCallback, useState } from "react";
import { Trainer, type TrainerProps } from "./Trainer";
import { hasPlayFlag, removePlayFlag } from "../ui/urlAnalysisState";

const PlayBotHand = lazy(() =>
  import("./PlayBotHand").then(
    (module) => ({ default: module.PlayBotHand }),
    () => ({ default: PlayUnavailable }),
  ),
);

const focusTrainerHeading = (heading: HTMLHeadingElement | null) => {
  heading?.focus();
};

export function TrainerEntry(props: Omit<TrainerProps, "headingRef">) {
  const [mode, setMode] = useState(() =>
    hasPlayFlag(window.location.search) ? "play" : "trainer",
  );
  const handleReturn = useCallback(() => {
    const { hash, pathname, search } = window.location;
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${removePlayFlag(search)}${hash}`,
    );
    setMode("returned");
  }, []);

  if (mode === "play") {
    return (
      <Suspense
        fallback={renderPlayNotice({
          buttonRef: null,
          message: "Loading hand…",
          onReturn: handleReturn,
          role: "status",
        })}
      >
        <PlayBotHand onReturn={handleReturn} />
      </Suspense>
    );
  }

  return createElement(Trainer, {
    ...props,
    headingRef: mode === "returned" ? focusTrainerHeading : null,
  });
}
