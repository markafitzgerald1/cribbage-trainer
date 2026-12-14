import { describe, expect, it, jest } from "@jest/globals";
import { use as mockUse } from "react";
import { returnFromPlayAfter } from "./Trainer.test.common";
import { screen } from "@testing-library/react";

const mockPendingChunk = new Promise<never>(jest.fn());

jest.mock<typeof import("./PlayBotHand")>("./PlayBotHand", () => ({
  PlayBotHand: Object.assign(() => mockUse(mockPendingChunk), {
    defaultProps: {
      deal: () => mockPendingChunk,
      initialSortOrder: null,
      lookupShard: null,
      onReturn: null,
      onSortOrderChange: () => null,
      playerSeat: null,
      reportEvent: () => null,
    },
  }),
}));

describe("stalled play chunk", () => {
  it("allows returning to the trainer while the module is loading", async () => {
    let statusText: string | null = null;
    const heading = await returnFromPlayAfter(async () => {
      const status = await screen.findByRole("status");
      statusText = status.textContent;
    });

    expect([statusText, document.activeElement === heading]).toStrictEqual([
      "Loading hand…",
      true,
    ]);
  });
});
