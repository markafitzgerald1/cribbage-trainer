import * as buttonClasses from "./DealButton.module.css";

interface DealButtonProps {
  readonly onDeal: (() => void) | null;
}

export function DealButton({ onDeal }: DealButtonProps) {
  return onDeal === null ? (
    <button
      className={buttonClasses.dealButton}
      disabled
      type="button"
    >
      Deal
    </button>
  ) : (
    <button
      className={buttonClasses.dealButton}
      onClick={onDeal}
      type="button"
    >
      Deal
    </button>
  );
}
