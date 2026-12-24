import { describe, expect, it } from "@jest/globals";
import {
  formatOwnHand,
  ownHandKey,
  readOwnHandId,
  retireOwnHand,
  writeOwnHand,
} from "./ownHandKey";
import { mockThrowingStorage } from "../ui-react/Trainer.test.common";

const HAND_KEY = "AH,2H|Dealer";

describe("readOwnHandId", () => {
  it.each([
    { expected: "first-deal", queried: HAND_KEY, stored: HAND_KEY },
    { expected: null, queried: "AH,2H|Pone", stored: HAND_KEY },
  ])(
    "reads $expected when the marker names $stored and the hand is $queried",
    ({ expected, queried, stored }) => {
      localStorage.setItem(ownHandKey, formatOwnHand("first-deal", stored));

      expect(readOwnHandId(queried)).toBe(expected);
    },
  );

  it("reads nothing when no marker is stored", () => {
    localStorage.clear();

    expect(readOwnHandId(HAND_KEY)).toBeNull();
  });

  it("reads nothing when storage throws", () => {
    const spy = mockThrowingStorage(ownHandKey);
    const id = readOwnHandId(HAND_KEY);
    spy.mockRestore();

    expect(id).toBeNull();
  });
});

const handKeys = (count: number) =>
  Array.from({ length: count }, (_unused, index) => `hand-${index}|Dealer`);

describe("own-hand markers", () => {
  it("retires one hand's marker and keeps the others", () => {
    localStorage.clear();
    const [first, second] = handKeys(2) as [string, string];
    writeOwnHand(first);
    writeOwnHand(second);

    retireOwnHand(first);

    expect([readOwnHandId(first), readOwnHandId(second)]).toStrictEqual([
      null,
      expect.any(String),
    ]);
  });

  it("forgets only the oldest marker past twenty", () => {
    localStorage.clear();
    const keys = handKeys(21);

    keys.forEach(writeOwnHand);

    expect(keys.filter((key) => readOwnHandId(key) === null)).toStrictEqual([
      keys[0],
    ]);
  });
});
