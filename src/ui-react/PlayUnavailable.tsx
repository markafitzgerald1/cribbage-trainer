import * as classes from "./PlayBotHand.module.css";

export function PlayUnavailable({
  onReturn,
}: {
  readonly onReturn: () => void;
}) {
  return (
    <div className={classes.screen}>
      <p role="alert">Play is unavailable.</p>
      <button
        onClick={onReturn}
        type="button"
      >
        Back to trainer
      </button>
    </div>
  );
}
