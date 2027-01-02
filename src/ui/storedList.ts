import { isObject } from "./isObject";

type Fields<Item> = Readonly<Record<keyof Item, unknown>>;

interface StoredListRules<Item> {
  readonly isItem: (fields: Fields<Item>) => boolean;
  readonly key: string;
  readonly limit: number;
  // Raise it when an older build would damage the list by writing it.
  readonly version?: number;
}

const parseJson = (stored: string): unknown => {
  try {
    return JSON.parse(stored) as unknown;
  } catch {
    return null;
  }
};

/*
 * A short list kept in this browser, newest last. The oldest items go once it
 * passes its limit, so it cannot grow into the space other stored data needs.
 * An older build carries through fields added to an item, but not ones added
 * beside the list, so those need a new version.
 */
export function createStoredList<Item>({
  isItem,
  key,
  limit,
  version: ownVersion = 1,
}: StoredListRules<Item>) {
  const isStoredItem = (value: unknown): value is Item =>
    isObject(value) && isItem(value as Fields<Item>);

  // Null when nothing here may be written: storage is blocked, or holds data this build cannot read.
  const read = (): readonly Item[] | null => {
    try {
      const stored = localStorage.getItem(key);
      const parsed = stored === null ? null : parseJson(stored);
      if (!isObject(parsed)) {
        return [];
      }
      const { items, version } = parsed as Record<string, unknown>;
      // A newer build's list is left as it is for that build to read.
      if (typeof version === "number" && version > ownVersion) {
        return null;
      }
      // Every earlier version holds items of the same shape.
      return typeof version === "number" && version >= 1 && Array.isArray(items)
        ? items.filter(isStoredItem)
        : [];
    } catch {
      return null;
    }
  };

  let isRefused = false;

  const newest = (items: readonly Item[]) => items.slice(-limit);

  // Returning the same list from `change` writes nothing.
  const update = (
    change: (items: readonly Item[]) => readonly Item[],
  ): void => {
    const items = read();
    if (items === null) {
      return;
    }
    const next = change(items);
    if (next === items) {
      return;
    }
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ items: newest(next), version: ownVersion }),
      );
      isRefused = false;
    } catch {
      // A refused write leaves the old list, and everything else stored, as it was.
      isRefused = true;
    }
  };

  // Whether the last write failed, such as when storage is full.
  const wasRefused = () => isRefused;

  return { newest, read, update, wasRefused };
}
