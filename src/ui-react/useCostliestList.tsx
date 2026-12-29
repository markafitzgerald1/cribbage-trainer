import * as classes from "./PlayBotHand.module.css";
import {
  type ReactNode,
  type SyntheticEvent,
  useCallback,
  useState,
} from "react";

const MAX_SHOWN = 20;

interface Costly {
  readonly cost: number;
}

interface CostliestList<Item extends Costly> {
  readonly empty: string;
  readonly isRefused: () => boolean;
  // Said above the closed entries, which cannot show it themselves.
  readonly note: (shown: readonly Item[]) => string | null;
  // Plural, as in "recorded plays".
  readonly noun: string;
  readonly read: () => readonly Item[] | null;
  readonly renderItem: (item: Item) => ReactNode;
  readonly scale: string;
  readonly title: string;
  readonly unsaved: string;
}

interface Recorded<Item> {
  readonly isUnsaved: boolean;
  readonly items: readonly Item[] | null;
}

// Among equal costs the newest comes first, as its hand is the freshest.
const costliest = <Item extends Costly>(items: readonly Item[]) =>
  [...items]
    .reverse()
    .sort((first, second) => second.cost - first.cost)
    .slice(0, MAX_SHOWN);

const renderList = <Item extends Costly>(
  { isUnsaved, items }: Recorded<Item>,
  { empty, note, noun, renderItem, scale, unsaved }: CostliestList<Item>,
) => {
  if (items === null) {
    return <p>Your recorded {noun} cannot be read in this browser.</p>;
  }
  const notice = isUnsaved ? <p>{unsaved}</p> : null;
  if (items.length === 0) {
    return notice ?? <p>{empty}</p>;
  }
  const shown = costliest(items);
  return (
    <>
      {notice}
      <p>
        {items.length > MAX_SHOWN
          ? `The ${MAX_SHOWN} costliest of ${items.length} recorded ${noun}. `
          : null}
        {scale}
        {note(shown)}
      </p>
      <ol className={classes.parts}>{shown.map(renderItem)}</ol>
    </>
  );
};

export function useCostliestList<Item extends Costly>(
  list: CostliestList<Item>,
) {
  const { isRefused, read, title } = list;
  const [recorded, setRecorded] = useState<Recorded<Item>>({
    isUnsaved: false,
    items: [],
  });
  // Read at each opening, so a hand reviewed since the last one is included.
  const handleToggle = useCallback(
    ({ currentTarget, target }: SyntheticEvent<HTMLDetailsElement>) => {
      // Opening an entry inside bubbles here, and must not reorder the list.
      if (target === currentTarget && currentTarget.open) {
        setRecorded({ isUnsaved: isRefused(), items: read() });
      }
    },
    [isRefused, read],
  );
  // It has no name, as sharing the score rows' own would close the review around it.
  return (
    <details
      className={`${classes.breakdown} ${classes.review}`}
      onToggle={handleToggle}
    >
      <summary>{title}</summary>
      <div className={classes.parts}>{renderList(recorded, list)}</div>
    </details>
  );
}
