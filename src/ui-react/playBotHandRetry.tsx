import * as classes from "./PlayBotHand.module.css";
import * as practiceClasses from "./PracticeDrillPanel.module.css";

export function renderRetry(
  message: string,
  label: string,
  onClick: () => void,
) {
  return (
    <div className={classes.panel}>
      <p role="alert">{message}</p>
      <button
        className={`${practiceClasses.primary} ${classes.action}`}
        onClick={onClick}
        type="button"
      >
        {label}
      </button>
    </div>
  );
}
