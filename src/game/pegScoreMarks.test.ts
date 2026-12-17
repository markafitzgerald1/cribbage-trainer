import { after, ranks } from "./pegging.test.common";
import { describe, expect, it } from "@jest/globals";
import { describeScore, scoreEvents } from "./pegScoreMarks";

const eventsFor = (...[pone, dealer, plays]: Parameters<typeof after>) =>
  scoreEvents(
    after(pone, dealer, plays).steps,
    ranks(...plays.filter((play) => play !== null)),
  );

describe("pegging score attribution", () => {
  it("puts a score on the card that made it, at that count", () => {
    expect(eventsFor([6, 1], [7, 1], [6, 7])).toStrictEqual([
      { count: 15, play: 1, points: 2, reasons: ["fifteen"], seat: 1 },
    ]);
  });

  it("restarts the count after a reset", () => {
    expect(
      eventsFor([9, 9, 4], [9, 4], [9, 9, 9, null, null, 4, 4]).map(
        ({ count, play }) => [count, play],
      ),
    ).toStrictEqual([
      [20, 1],
      [30, 2],
      [30, 2],
      [10, 4],
    ]);
  });

  it("puts a go point on the last card played, not on the go", () => {
    expect(
      eventsFor([9, 12], [9, 11], [9, 9, 12, null, null]).at(-1),
    ).toStrictEqual({
      count: 30,
      play: 2,
      points: 1,
      reasons: ["go"],
      seat: 0,
    });
  });

  it.each([
    { count: 15, expected: "You 15 for 2", reasons: ["fifteen"] },
    { count: 31, expected: "You 31 for 2", reasons: ["thirty-one"] },
    { count: 9, expected: "You go for 2", reasons: ["go"] },
    { count: 9, expected: "You last card for 2", reasons: ["last card"] },
    { count: 9, expected: "You 9 for 2 (pair)", reasons: ["pair"] },
    {
      count: 9,
      expected: "You 9 for 2 (fifteen, pair)",
      reasons: ["fifteen", "pair"],
    },
    {
      count: 9,
      expected: "You 9 for 2 (fifteen, last card)",
      reasons: ["fifteen", "last card"],
    },
  ])("says $expected", ({ count, expected, reasons }) => {
    expect(describeScore({ count, points: 2, reasons }, "You")).toBe(expected);
  });
});
