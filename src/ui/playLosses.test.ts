import { describe, expect, it, jest } from "@jest/globals";
import { playLossesKey, readHandLosses, recordHandLosses } from "./playLosses";

const hand = (id: string, discard = 0, pegging: number | null = 0) => ({
  discard,
  id,
  pegging,
});
const store = (value: string) => {
  localStorage.setItem(playLossesKey, value);
};
const storeHands = (items: unknown, version = 1) => {
  store(JSON.stringify({ items, version }));
};
const readStored = () => localStorage.getItem(playLossesKey);

const LIMIT = 20;

describe("losses kept for recent hands", () => {
  it("keeps the two losses and an id for each hand, oldest first", () => {
    localStorage.clear();

    expect(readHandLosses()).toStrictEqual([]);

    recordHandLosses(hand("a", 0.12, 0.5));
    recordHandLosses(hand("b", 0, null));

    expect(readStored()).toBe(
      '{"items":[{"discard":0.12,"id":"a","pegging":0.5},{"discard":0,"id":"b","pegging":null}],"version":1}',
    );
  });

  it("replaces a hand whose pegging was rated on a retry", () => {
    localStorage.clear();
    recordHandLosses(hand("a", 1, null));
    recordHandLosses(hand("a", 1, 2));

    expect(readHandLosses()).toStrictEqual([hand("a", 1, 2)]);
  });

  it("drops the oldest hand past the limit", () => {
    storeHands(Array.from({ length: LIMIT }, (_, index) => hand(`${index}`)));
    recordHandLosses(hand("latest"));

    expect(readHandLosses()?.map(({ id }) => id)).toStrictEqual([
      ...Array.from({ length: LIMIT - 1 }, (_, index) => `${index + 1}`),
      "latest",
    ]);
  });

  it("skips entries it cannot read and keeps the rest", () => {
    storeHands([
      null,
      hand("negative", -1),
      { ...hand("text"), pegging: "0" },
      { ...hand("no id"), id: 1 },
      { discard: 0, id: "no pegging" },
      hand("good", 1, 2),
    ]);

    expect(readHandLosses()).toStrictEqual([hand("good", 1, 2)]);
  });

  it.each([
    "{",
    "null",
    "{}",
    "[]",
    '{"items":3,"version":1}',
    ...[{ version: "1" }, { version: 0 }, { version: null }, {}].map(
      (version) =>
        JSON.stringify({ items: [hand("a"), hand("b")], ...version }),
    ),
  ])("starts again from the damaged value %s", (value) => {
    store(value);
    recordHandLosses(hand("a"));

    expect(readHandLosses()).toStrictEqual([hand("a")]);
  });

  it("leaves a newer build's figures untouched", () => {
    storeHands([hand("a")], 2);
    const before = readStored();
    recordHandLosses(hand("b"));

    expect(readHandLosses()).toBeNull();
    expect(readStored()).toBe(before);
  });

  it.each(["getItem", "setItem"] as const)(
    "carries on when %s is refused",
    (method) => {
      localStorage.clear();
      using refused = jest.spyOn(Storage.prototype, method);
      refused.mockImplementation(() => {
        throw new DOMException("Refused", "QuotaExceededError");
      });

      expect(() => recordHandLosses(hand("a"))).not.toThrow();

      refused.mockRestore();

      expect(readStored()).toBeNull();
    },
  );
});
