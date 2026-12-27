import * as classes from "./CardBack.module.css";

export interface CardBackProps {
  readonly label?: string | null;
}

const renderPattern = () => (
  <>
    <rect
      className={classes.fill}
      height="62"
      rx="2"
      width="42"
      x="4"
      y="4"
    />
    <rect
      className={classes.line}
      height="56"
      rx="1"
      width="36"
      x="7"
      y="7"
    />
    <path
      className={classes.line}
      d="M25 14 37 35 25 56 13 35 Z M25 22 32 35 25 48 18 35 Z"
    />
    <circle
      className={classes.center}
      cx="25"
      cy="35"
      r="2.5"
    />
  </>
);

export function CardBack({ label }: CardBackProps) {
  const accessibleLabel = label ?? null;
  if (accessibleLabel === null) {
    return (
      <svg
        aria-hidden="true"
        className={classes.cardBack}
        preserveAspectRatio="none"
        viewBox="0 0 50 70"
      >
        {renderPattern()}
      </svg>
    );
  }
  return (
    <svg
      aria-label={accessibleLabel}
      className={classes.cardBack}
      preserveAspectRatio="none"
      role="img"
      viewBox="0 0 50 70"
    >
      {renderPattern()}
    </svg>
  );
}

CardBack.defaultProps = {
  label: null,
};
