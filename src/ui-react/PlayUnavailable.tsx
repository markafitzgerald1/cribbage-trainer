import * as classes from "./PlayBotHand.module.css";
import * as practiceClasses from "./PracticeDrillPanel.module.css";

import type { KeyboardEvent } from "react";

export function handleKeyDown(event: KeyboardEvent) {
  if (event.repeat && event.key === "Enter") {
    event.preventDefault();
  }
}

export const focusButton = (button: HTMLButtonElement | null) => {
  button?.focus();
};

export function renderPlayNotice({
  message,
  onReturn,
  role,
}: {
  readonly message: string;
  readonly onReturn: () => void;
  readonly role: "alert" | "status";
}) {
  return (
    <div className={classes.screen}>
      <div className={classes.panel}>
        <p role={role}>{message}</p>
        <button
          className={`${practiceClasses.primary} ${classes.action}`}
          onClick={onReturn}
          // The failure screen replaces the loading screen's button, so it takes focus.
          ref={role === "alert" ? focusButton : null}
          type="button"
        >
          Back to discard trainer
        </button>
      </div>
    </div>
  );
}

export function PlayUnavailable({
  isHidden,
  onReturn,
}: {
  readonly isHidden?: boolean;
  readonly onReturn: () => void;
}) {
  return isHidden === true
    ? null
    : renderPlayNotice({
        message: "Play is unavailable.",
        onReturn,
        role: "alert",
      });
}

PlayUnavailable.defaultProps = { isHidden: false };
