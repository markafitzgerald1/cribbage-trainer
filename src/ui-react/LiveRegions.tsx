import * as classes from "./Trainer.module.css";

export interface LiveRegionsProps {
  readonly alertText: string;
  readonly statusText: string;
}

// Both stay in the page while empty: text that arrives with its own region is often not announced.
export function LiveRegions({ alertText, statusText }: LiveRegionsProps) {
  return (
    <>
      <div
        aria-atomic="true"
        aria-live="polite"
        className={classes.visuallyHidden}
        role="status"
      >
        {statusText}
      </div>
      <div
        className={classes.visuallyHidden}
        role="alert"
      >
        {alertText}
      </div>
    </>
  );
}
