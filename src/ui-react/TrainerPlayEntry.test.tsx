import "@testing-library/jest-dom";
import {
  SIX_HEARTS_HAND,
  renderTrainerWithInitialProps,
} from "./Trainer.test.common";
import { botHandDeal, botShard } from "../game/botHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen, within } from "@testing-library/react";
import type { BotShardLookup } from "../game/botHand";
import { CribRole } from "../game/expectedCribPoints";
import { PONE } from "../game/pegging";
import { createPolicyShardLoader } from "../game/pegPolicyShardLoader";
import { dealBotHand } from "../game/botHandDeal";
import { parseHand } from "../game/Card";

jest.mock("../game/botHandDeal");
jest.mock("../game/pegPolicyShardLoader");

const openPlayEntry = async () => {
  const getShard = jest.fn<BotShardLookup>(() => botShard);
  const forHand = jest.fn<ReturnType<typeof createPolicyShardLoader>>(
    () => getShard,
  );
  jest.mocked(createPolicyShardLoader).mockReturnValue(forHand);
  jest.mocked(dealBotHand).mockResolvedValue(botHandDeal);
  renderTrainerWithInitialProps({
    initialCards: parseHand(SIX_HEARTS_HAND),
    initialCribRole: CribRole.Pone,
  });
  const play = within(
    await screen.findByRole("region", { name: "Play a hand" }),
  );
  fireEvent.click(play.getByRole("button", { name: "Deal" }));
  await play.findByRole("group", { name: "Your deal" });
  return { forHand, getShard, play };
};

const withPlayFlag = async (check: () => Promise<string>) => {
  window.history.replaceState(null, "", "/?seed=check&play=1");
  const random = jest.spyOn(Math, "random").mockReturnValue(0);
  try {
    return await check();
  } finally {
    random.mockRestore();
    window.history.replaceState(null, "", "/");
  }
};

describe("trainer play entry", () => {
  it("loads the bot lookup for the cut hand and returns to the normalized trainer URL", async () => {
    const returnedSearch = await withPlayFlag(async () => {
      const { forHand, getShard, play } = await openPlayEntry();

      expect(forHand).not.toHaveBeenCalled();

      fireEvent.click(
        play.getByRole("button", { name: "Discard 2 of hearts" }),
      );
      fireEvent.click(
        play.getByRole("button", { name: "Discard 3 of hearts" }),
      );
      fireEvent.click(play.getByRole("button", { name: "Discard and cut" }));
      await play.findByText(/^Your play\. Count 10\./u);

      expect(forHand).toHaveBeenCalledWith("5_5_9_Q", "6_J_K_K");
      expect(getShard).toHaveBeenCalledWith(PONE, "5_5_9_Q");

      fireEvent.click(play.getByRole("button", { name: "Back to trainer" }));

      expect(
        screen.getByRole("heading", { name: "Cribbage Trainer" }),
      ).toHaveFocus();

      return window.location.search;
    });

    expect(returnedSearch).toBe(
      `?seed=check&hand=${SIX_HEARTS_HAND}&role=pone&sort=descending&analysis-sort=net`,
    );
  });
});
