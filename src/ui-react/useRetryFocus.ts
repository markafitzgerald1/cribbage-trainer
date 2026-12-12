import { type RefObject, useCallback, useEffect, useId, useRef } from "react";

export interface RetryFocus {
  readonly analysisRef: RefObject<HTMLElement | null>;
  /** Ties the Retry button to the words that say why it is there. */
  readonly failureId: string;
  readonly handleRetry: () => void;
  readonly retryButtonRef: RefObject<HTMLButtonElement | null>;
}

// Retrying removes the button that holds focus, so focus goes to what takes its place.
export const useRetryFocus = (
  hasFailed: boolean,
  isLoaded: boolean,
  retry: () => void,
): RetryFocus => {
  const analysisRef = useRef<HTMLElement>(null);
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const hasRetried = useRef(false);
  const failureId = useId();

  const handleRetry = useCallback(() => {
    hasRetried.current = true;
    retry();
  }, [retry]);

  useEffect(() => {
    // Back or Forward can swap the hand under a pending Retry, so either one ends its claim on focus.
    const forgetRetry = () => {
      hasRetried.current = false;
    };
    window.addEventListener("popstate", forgetRetry);
    return () => {
      window.removeEventListener("popstate", forgetRetry);
    };
  }, []);

  useEffect(() => {
    // Anywhere but the body means that the reader has moved on, and stays there.
    if (!hasRetried.current || document.activeElement !== document.body) {
      return;
    }
    if (retryButtonRef.current) {
      retryButtonRef.current.focus();
    } else if (analysisRef.current) {
      analysisRef.current.tabIndex = -1;
      analysisRef.current.focus();
    }
  }, [hasFailed, isLoaded]);

  return { analysisRef, failureId, handleRetry, retryButtonRef };
};
