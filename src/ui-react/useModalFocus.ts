import { type RefObject, useEffect } from "react";

const LAST_INDEX = -1;

// A radio group is one stop, at its checked option.
const tabStops = (panel: HTMLElement): HTMLElement[] =>
  Array.from(
    panel.querySelectorAll<HTMLElement>(
      "a[href], button, input, select, summary, [tabindex]",
    ),
  ).filter(
    (control) =>
      control.tabIndex >= 0 &&
      !control.matches(":disabled, [type=radio]:not(:checked)"),
  );

// Tab from either end of the dialog wraps instead of leaving.
const keepTabInside = (panel: HTMLElement, event: KeyboardEvent) => {
  if (event.key !== "Tab") {
    return;
  }
  const stops = tabStops(panel);
  const first = stops.at(0) as HTMLElement;
  const last = stops.at(LAST_INDEX) as HTMLElement;
  const [from, to] = event.shiftKey ? [[first, panel], last] : [[last], first];
  if (from.includes(document.activeElement as HTMLElement)) {
    event.preventDefault();
    to.focus();
  }
};

/*
 * A control that disables or removes itself leaves focus on the body while the browser keeps its place, so Tab goes on from there and may carry focus out.
 * Focus landing in any dialog is left alone, so two open at once cannot pull it back and forth.
 */
const bringFocusBack = (panel: HTMLElement, event: FocusEvent) => {
  if ((event.target as Element).closest("[role=dialog]") === null) {
    (tabStops(panel).at(0) as HTMLElement).focus();
  }
};

/*
 * Focus moves into the dialog as it opens, stays there, and goes back to
 * whatever opened it as it closes.
 */
export const useModalFocus = (
  panelRef: RefObject<HTMLElement | null>,
  show: boolean,
) => {
  useEffect(() => {
    const panel = panelRef.current;
    if (panel === null) {
      return () => null;
    }
    const opener = document.activeElement as HTMLElement;
    const handleKeyDown = (event: KeyboardEvent) => {
      keepTabInside(panel, event);
    };
    const handleFocusIn = (event: FocusEvent) => {
      bringFocusBack(panel, event);
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", handleFocusIn);
    panel.focus();
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", handleFocusIn);
      // Whatever closed the dialog may have put focus somewhere on purpose, as a starting drill does.
      const focused = document.activeElement;
      if (focused === document.body || panel.contains(focused)) {
        opener.focus();
      }
    };
  }, [panelRef, show]);
};
