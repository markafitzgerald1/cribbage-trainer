import { describe, expect, it, jest } from "@jest/globals";
import {
  playLossesKey,
  readHandLosses,
  recordDiscardLoss,
  recordPeggingLoss,
  withHand,
} from "./playLosses";

const hand = (id: string, discard = 0, pegging: number | null = 0) => ({
  discard,
  id,
  pegging,
});
const store = (value: string) => {
  localStorage.setItem(playLossesKey, value);
};
const storeHands = (items: unknown, version = 2) => {
  store(JSON.stringify({ items, version }));
};
const readStored = () => localStorage.getItem(playLossesKey);

const LIMIT = 1000;

describe("losses kept for recent hands", () => {
  it("keeps the two losses and an id for each hand, oldest first", () => {
    localStorage.clear();
    using clock = jest.spyOn(Date, "now");
    clock.mockReturnValueOnce(1000).mockReturnValueOnce(2000);

    expect(readHandLosses()).toStrictEqual([]);

    recordDiscardLoss("a", 0.12);
    recordDiscardLoss("b", 0);
    recordPeggingLoss("a", 0.5);

    expect(readStored()).toBe(
      '{"items":[{"at":1000,"discard":0.12,"id":"a","pegging":0.5},{"at":2000,"discard":0,"id":"b","pegging":null}],"version":2}',
    );
  });

  it.each([
    { name: "a dated hand its first date", stored: { at: 1000 } },
    { name: "an undated hand undated", stored: {} },
  ])("leaves $name when it is rated or stored later", ({ stored }) => {
    storeHands([{ ...hand("a", 1, null), ...stored }]);
    recordDiscardLoss("a", 1);
    recordPeggingLoss("a", 2);
    recordDiscardLoss("b", 0);

    expect(readHandLosses()?.[0]).toStrictEqual({
      ...hand("a", 1, 2),
      ...stored,
    });
  });

  it("keeps a rating when the same hand is stored again", () => {
    storeHands([hand("a", 1, 2), hand("b")]);
    recordDiscardLoss("a", 1);

    expect(readHandLosses()).toStrictEqual([hand("a", 1, 2), hand("b")]);
  });

  it("keeps the date when a review's own figures replace a stored hand", () => {
    expect(
      withHand([{ ...hand("a", 1, null), at: 1000 }], hand("a", 1, 2)),
    ).toStrictEqual([{ ...hand("a", 1, 2), at: 1000 }]);
  });

  it("does not bring back a hand that newer ones pushed out", () => {
    storeHands([hand("b")]);
    recordPeggingLoss("a", 2);

    expect(readHandLosses()).toStrictEqual([hand("b")]);
  });

  it("drops the oldest hand past the limit", () => {
    storeHands(Array.from({ length: LIMIT }, (_, index) => hand(`${index}`)));
    recordDiscardLoss("latest", 0);

    expect(readHandLosses()?.map(({ id }) => id)).toStrictEqual([
      ...Array.from({ length: LIMIT - 1 }, (_, index) => `${index + 1}`),
      "latest",
    ]);
  });

  it("reads the hands an older build stored", () => {
    storeHands([hand("a", 1, 2)], 1);
    recordDiscardLoss("b", 0);

    expect(readHandLosses()).toHaveLength(2);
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
    recordDiscardLoss("a", 0);

    expect(readHandLosses()).toStrictEqual([
      { ...hand("a", 0, null), at: expect.any(Number) },
    ]);
  });

  it("leaves a newer build's figures untouched", () => {
    storeHands([hand("a")], 3);
    const before = readStored();
    recordDiscardLoss("b", 0);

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

      expect(() => recordDiscardLoss("a", 0)).not.toThrow();

      refused.mockRestore();

      expect(readStored()).toBeNull();
    },
  );
});
