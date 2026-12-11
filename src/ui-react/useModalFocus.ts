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

// Tab wraps at either end of the dialog, and focus carried outside it comes back.
const keepTabInside = (panel: HTMLElement, event: KeyboardEvent) => {
  if (event.key !== "Tab") {
    return;
  }
  const stops = tabStops(panel);
  const first = stops.at(0) as HTMLElement;
  const last = stops.at(LAST_INDEX) as HTMLElement;
  const [from, to] = event.shiftKey ? [[first, panel], last] : [[last], first];
  const focused = document.activeElement as HTMLElement;
  // A control that disables or removes itself leaves focus on the body while the browser keeps its place.
  // So only on keyup, once the browser has moved, is focus outside the dialog known to have left it.
  const isLeaving =
    event.type === "keydown"
      ? from.includes(focused)
      : !panel.contains(focused);
  if (isLeaving) {
    event.preventDefault();
    to.focus();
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
    const handleKey = (event: KeyboardEvent) => {
      keepTabInside(panel, event);
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("keyup", handleKey);
    panel.focus();
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("keyup", handleKey);
      // Whatever closed the dialog may have put focus somewhere on purpose, as a starting drill does.
      const focused = document.activeElement;
      if (focused === document.body || panel.contains(focused)) {
        opener.focus();
      }
    };
  }, [panelRef, show]);
};
