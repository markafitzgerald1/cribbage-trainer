import { useCallback, useLayoutEffect, useRef } from "react";

export const useDecisionTime = (handId: string | null) => {
  const readElapsed = useRef<(() => number) | null>(null);

  useLayoutEffect(() => {
    let total = 0;
    let visibleSince: number | null = null;
    const updateVisibility = () => {
      const now = performance.now();
      if (visibleSince !== null) {
        total += now - visibleSince;
      }
      visibleSince = document.visibilityState === "visible" ? now : null;
    };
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
    };
  }, [handId]);

  return useCallback(() => {
    const elapsed = readElapsed.current?.() ?? null;
    readElapsed.current = null;
    return elapsed;
  }, []);
};
