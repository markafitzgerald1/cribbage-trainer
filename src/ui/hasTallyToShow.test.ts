import { describe, expect, it } from "@jest/globals";
import { EMPTY } from "./discardTally.test.common";
import { hasTallyCell } from "./hasTallyToShow";

describe("the tally's grid cell", () => {
  // Catches: a dismissed notice keeps reserving room for a tally with no figures.
  it("is given up once the notice is dismissed and no figures exist", () => {
    expect(
      [false, true].map((isNoticeDismissed) =>
        hasTallyCell({ ...EMPTY, isNoticeDismissed, isUnsaved: true }),
      ),
    ).toStrictEqual([true, false]);
  });
});
