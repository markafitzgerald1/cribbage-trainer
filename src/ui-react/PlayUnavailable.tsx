export function PlayUnavailable({
  onReturn,
}: {
  readonly onReturn: () => void;
}) {
  return (
    <div>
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
