import * as classes from "./PlayBotHand.module.css";

export const focusButton = (button: HTMLButtonElement | null) => {
  button?.focus();
};

export function renderPlayNotice({
  buttonRef,
  message,
  onReturn,
  role,
}: {
  readonly buttonRef: ((button: HTMLButtonElement | null) => void) | null;
  readonly message: string;
  readonly onReturn: () => void;
  readonly role: "alert" | "status";
}) {
  return (
    <div className={classes.screen}>
      <p role={role}>{message}</p>
      <button
        onClick={onReturn}
        ref={buttonRef}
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
  // The loading screen's button goes with it, so focus would otherwise drop to the page.
  return renderPlayNotice({
    buttonRef: focusButton,
    message: "Play is unavailable.",
    onReturn,
    role: "alert",
  });
}
