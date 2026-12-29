import { useCallback, useLayoutEffect, useRef } from "react";

export const useDecisionTime = (handId: string | null, isAway: boolean) => {
  const readElapsed = useRef<(() => number) | null>(null);
  const away = useRef(isAway);
  const recount = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    let total = 0;
    let visibleSince: number | null = null;
    const updateVisibility = () => {
      const now = performance.now();
      if (visibleSince !== null) {
        total += now - visibleSince;
      }
      visibleSince =
        document.visibilityState === "visible" && !away.current ? now : null;
    };
    recount.current = updateVisibility;
    if (handId !== null) {
      updateVisibility();
      document.addEventListener("visibilitychange", updateVisibility);
      readElapsed.current = () =>
        visibleSince === null
          ? total
          : total + (performance.now() - visibleSince);
    }
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility);
      readElapsed.current = null;
      recount.current = null;
    };
  }, [handId]);

  useLayoutEffect(() => {
    away.current = isAway;
    recount.current?.();
  }, [isAway]);

  return useCallback(() => {
    const elapsed = readElapsed.current?.() ?? null;
    readElapsed.current = null;
    return elapsed;
  }, []);
};
