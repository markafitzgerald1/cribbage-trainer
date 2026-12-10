import * as classes from "./PlayBotHand.module.css";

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
