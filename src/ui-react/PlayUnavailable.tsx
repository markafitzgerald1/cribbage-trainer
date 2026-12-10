import * as classes from "./PlayBotHand.module.css";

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
      <p role={role}>{message}</p>
      <button
        onClick={onReturn}
        // The failure screen replaces the loading screen's button, so it takes focus.
        ref={role === "alert" ? focusButton : null}
        type="button"
      >
        Back to trainer
      </button>
    </div>
  );
}

export function PlayUnavailable({
  onReturn,
}: {
  readonly onReturn: () => void;
}) {
  return renderPlayNotice({
    message: "Play is unavailable.",
    onReturn,
    role: "alert",
  });
}
