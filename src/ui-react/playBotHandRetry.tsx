import * as classes from "./PlayBotHand.module.css";
import * as practiceClasses from "./PracticeDrillPanel.module.css";

import { handleKeyDown } from "./PlayUnavailable";

export function renderRetry(
  id: string,
  { label, message }: { readonly label: string; readonly message: string },
  onClick: () => void,
) {
  return (
    <div className={classes.panel}>
      <p
        id={id}
        role="alert"
      >
        {message}
      </p>
      <button
        aria-describedby={id}
        className={`${practiceClasses.primary} ${classes.action}`}
        onClick={onClick}
        onKeyDown={handleKeyDown}
        type="button"
      >
        {label}
      </button>
    </div>
  );
}
