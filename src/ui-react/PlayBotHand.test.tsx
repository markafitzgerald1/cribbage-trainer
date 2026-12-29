import { type BotHandDeal, dealBotHand } from "../game/botHandDeal";
import { DEALER, GO, PONE, RESET, historyKey } from "../game/pegging";
import { Rank, parseHand } from "../game/Card";
import {
  botHandDeal,
  botShard,
  emptyBotShard,
  policyShardFromRows,
} from "../game/botHand.test.common";
import {
  button,
  click,
  countedRowText,
  cut,
  cutAtQueen,
  finishDealerPegging,
  historyText,
  mountCustomBotHandDeal,
  mountPlayBotHand,
  mountReportedHand,
  openDeal,
  openDealerPegging,
  recordPlayEvents,
  scoreLineText,
  scoreSummaryText,
  scoredCards,
  singlePickRow,
  starterRowText,
} from "./PlayBotHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { render, screen, within } from "@testing-library/react";
import { type BotShardLookup } from "../game/botHand";
import { PlayBotHand } from "./PlayBotHand";
import { type PolicyShard } from "../game/pegPolicyShard";

jest.mock("../game/botHandDeal");

// Both tests that use it cut to the jack of clubs, counting from the ace.
const cutAtRemaining = (index: number) =>
  jest.spyOn(Math, "random").mockReturnValue((index + 0.5) / 40);

const mountPoneHandWithRejectedLookup = () => {
  const deal: BotHandDeal = {
    ...botHandDeal,
    botKeep: parseHand("8C,9C,QC,KC"),
    playerCards: parseHand("2C,3C,4C,10C,2H,3H"),
    playerSeat: PONE,
  };
  const throughReset = [
    Rank.TEN,
    Rank.KING,
    Rank.FOUR,
    GO,
    Rank.THREE,
    GO,
    Rank.TWO,
    GO,
    GO,
    RESET,
  ] as const;
  const policyRows = new Map([
    [
      historyKey([Rank.TEN]),
      singlePickRow([Rank.EIGHT, Rank.NINE, Rank.QUEEN, Rank.KING], Rank.KING),
    ],
    [
      historyKey(throughReset),
      singlePickRow([Rank.EIGHT, Rank.NINE, Rank.QUEEN], Rank.QUEEN),
    ],
    [
      historyKey([...throughReset, Rank.QUEEN, GO]),
      singlePickRow([Rank.EIGHT, Rank.NINE], Rank.NINE),
    ],
  ]);
  const shard = policyShardFromRows(policyRows);
  const lookup = jest
    .fn<BotShardLookup>()
    .mockReturnValue(shard)
    .mockReturnValueOnce(shard)
    .mockRejectedValueOnce(new Error("shard failure"));
  return mountReportedHand(lookup, deal);
};

describe("play a hand against the bot", () => {
  it("commits exactly two discards before drawing the starter", async () => {
    using random = cutAtQueen();
    const defaultDeal = jest.mocked(dealBotHand).mockResolvedValue(botHandDeal);
    render(
      <PlayBotHand
        lookupShard={() => botShard}
        playerSeat={DEALER}
      />,
    );

    click("Deal");

    expect(screen.getByRole("status").textContent).toBe("Dealing…");

    await screen.findByRole("group", { name: "Your deal" });

    expect(defaultDeal).toHaveBeenCalledWith(DEALER);

    const requiresTwo = button("Discard and cut").disabled;
    click("Discard 2 of hearts");
    click("Discard 3 of hearts");
    const capped = button("Discard K of clubs").disabled;
    const pressed = button("Discard 2 of hearts").getAttribute("aria-pressed");
    click("Discard 2 of hearts");

    expect({
      capped,
      pressed,
      requiresTwo,
      selectionReopened: !button("Discard K of clubs").disabled,
      stillRequiresTwo: button("Discard and cut").disabled,
    }).toStrictEqual({
      capped: true,
      pressed: "true",
      requiresTwo: true,
      selectionReopened: true,
      stillRequiresTwo: true,
    });
    expect(random).not.toHaveBeenCalled();
  });

  it("plays the stored policy, plays by physical card rather than rank and counts the hand", async () => {
    using random = cutAtQueen();
    const lookup = jest.fn<BotShardLookup>().mockResolvedValue(botShard);
    mountPlayBotHand(lookup);

    const opening = await openDealerPegging();

    expect({
      countAtOpening: opening.textContent,
      cribHidden: screen.queryByText(/Dealer crib/u),
      cutDraws: random.mock.calls.length,
      scoresHidden: scoredCards(),
      starter: starterRowText(),
    }).toStrictEqual({
      countAtOpening: "Your play. Count 10. Pegging: you 0, bot 0.",
      cribHidden: null,
      cutDraws: 1,
      scoresHidden: [],
      starter: "Starter (cut)Q♥",
    });

    click("Play K of hearts");
    await screen.findByText(/^Your play\. Count 25\./u);

    expect({
      kingClubsDisabled: button("Play K of clubs").disabled,
      kingHeartsRemoved: within(
        screen.getByRole("group", { name: "Your remaining cards" }),
      ).queryByRole("button", { name: "Play K of hearts" }),
    }).toStrictEqual({
      kingClubsDisabled: true,
      kingHeartsRemoved: null,
    });

    const announcer = screen.getByRole("status");
    const result = await finishDealerPegging();

    expect({
      sameRegion: screen.getByRole("status") === announcer,
      text: announcer.textContent,
    }).toStrictEqual({
      sameRegion: true,
      text: "Hand complete. Totals: you 24, bot 13. You last card for 1.",
    });
    expect({
      history: historyText(),
      scoreLine: scoreLineText(),
      scoredCards: scoredCards(),
      scores: countedRowText(result),
      shardCalls: lookup.mock.calls,
      summary: scoreSummaryText(result),
    }).toStrictEqual({
      history: [
        "Bot played Q♣",
        "You played K♥",
        "Bot played 5♣",
        "You played 6♥+2",
        "Reset",
        "Bot played 9♣",
        "You played K♣",
        "Bot played 5♦+1",
        "You said go",
        "Bot said go",
        "Reset",
        "You played J♥+1",
      ],
      scoreLine: "You last card for 1",
      scoredCards: [
        "6 of hearts: You 31 for 2",
        "5 of diamonds: Count 24; Bot go for 1",
        "J of hearts: Count 10; You last card for 1",
      ],
      scores: [
        "Bot (pone): Q♣ Q♥ starter 9♣ 5♦ 5♣",
        "You (dealer): K♥ K♣ Q♥ starter J♥ 6♥",
        "Dealer crib: Q♥ starter 8♥ 4♥ 3♥ 2♥",
      ],
      shardCalls: [
        [PONE, "5_5_9_Q"],
        [PONE, "5_5_9_Q"],
        [PONE, "5_5_9_Q"],
        [DEALER, "6_J_K_K"],
      ],
      summary: [
        "You (dealer): 24.",
        "Bot (pone): 13.",
        "Your points: Pegging 3, Hand 9, Crib 12.",
        "Bot points: Pegging 1, Hand 12.",
      ],
    });
  });

  it("offers a focused Deal button after counting and clears discards for the next seat", async () => {
    using random = cutAtQueen();
    const lookupShard = () => botShard;
    const deal = jest.fn((playerSeat: BotHandDeal["playerSeat"]) =>
      Promise.resolve({ ...botHandDeal, playerSeat }),
    );
    const reportEvent = recordPlayEvents();
    const renderPlay = (report: typeof reportEvent) => (
      <PlayBotHand
        deal={deal}
        lookupShard={lookupShard}
        reportEvent={(...[name, parameters]) => report(name, parameters)}
      />
    );
    const { rerender } = render(renderPlay(reportEvent), {
      reactStrictMode: true,
    });
    const openingReports = [...reportEvent.mock.calls];
    random.mockReturnValueOnce(0);
    await openDealerPegging();
    click("Play K of hearts");
    await finishDealerPegging();

    const laterReport = recordPlayEvents();
    rerender(renderPlay(laterReport));

    expect(laterReport).not.toHaveBeenCalled();

    expect(document.activeElement).toBe(button("Deal"));

    await openDeal();

    const openingId = openingReports.at(0)?.[1].tryId;
    const secondId = laterReport.mock.calls.at(0)?.[1].tryId;

    expect({
      cutDisabled: button("Discard and cut").disabled,
      deals: deal.mock.calls,
      focused: document.activeElement,
      later: laterReport.mock.calls,
      opened: openingReports,
      secondTry: secondId !== reportEvent.mock.calls.at(1)?.[1].tryId,
    }).toStrictEqual({
      cutDisabled: true,
      deals: [[DEALER], [PONE]],
      focused: button("Discard K of hearts"),
      later: [
        [
          "play_hand_started",
          { seat: "pone", tryId: expect.stringMatching(/^[\da-f-]{36}$/u) },
        ],
      ],
      opened: [["play_opened", { source: "url", tryId: openingId }]],
      secondTry: true,
    });
  });

  it("gives heels to you when you deal and a jack is cut", async () => {
    using random = cutAtRemaining(8);
    mountPlayBotHand(jest.fn<BotShardLookup>().mockResolvedValue(botShard));
    await openDealerPegging();

    expect({
      cutDraws: random.mock.calls.length,
      starter: starterRowText(),
    }).toStrictEqual({
      cutDraws: 1,
      starter: "Starter (cut)J♣You heels for 2",
    });
  });

  it("resumes a pone hand after a rejected lookup following a pegging reset", async () => {
    using random = cutAtRemaining(4);
    const reportEvent = mountPoneHandWithRejectedLookup();

    await openDeal();
    cut();
    click("Play 10 of clubs");
    await screen.findByText(/^Your play\. Count 20\./u);
    click("Play 4 of clubs");
    await screen.findByText(/^Your play\. Count 24\./u);
    click("Play 3 of clubs");
    await screen.findByText(/^Your play\. Count 27\./u);
    click("Play 2 of clubs");
    await screen.findByRole("alert");

    expect([historyText().at(-1), scoreLineText()]).toStrictEqual([
      "Reset",
      "You go for 1",
    ]);
    expect(starterRowText()).toBe("Starter (cut)J♣Bot heels for 2");

    click("Try again");
    const result = await screen.findByRole("region", { name: "Hand complete" });
    const events = reportEvent.mock.calls;
    const started = events.find(([name]) => name === "play_hand_started");

    expect(historyText()).toStrictEqual([
      "You played 10♣",
      "Bot played K♣",
      "You played 4♣",
      "Bot said go",
      "You played 3♣",
      "Bot said go",
      "You played 2♣+4",
      "Bot said go",
      "You said go",
      "Reset",
      "Bot played Q♣",
      "You said go",
      "Bot played 9♣",
      "You said go",
      "Bot played 8♣+1",
    ]);
    expect({
      completions: events
        .filter(([name]) => name === "play_hand_completed")
        .map(([, parameters]) => parameters),
      cutDraws: random.mock.calls.length,
      scoreLine: scoreLineText(),
      scoredCards: scoredCards(),
      scores: countedRowText(result),
      summary: scoreSummaryText(result),
    }).toStrictEqual({
      completions: [
        {
          botPeggingPoints: 1,
          botTotalPoints: expect.any(Number) as unknown as number,
          playerPeggingPoints: 4,
          playerTotalPoints: expect.any(Number) as unknown as number,
          seat: "pone",
          tryId: started?.[1].tryId,
        },
      ],
      cutDraws: 1,
      scoreLine: "Bot last card for 1",
      scoredCards: [
        "2 of clubs: You 29 for 3 (run of 3); You go for 1",
        "8 of clubs: Count 27; Bot last card for 1",
      ],
      scores: [
        "You (pone): J♣ starter 10♣ 4♣ 3♣ 2♣",
        "Bot (dealer): K♣ Q♣ J♣ starter 9♣ 8♣",
        "Dealer crib: J♣ starter 8♥ 4♥ 3♥ 2♥",
      ],
      summary: [
        "You (pone): 16.",
        "Bot (dealer): 18.",
        "Your points: Pegging 4, Hand 12.",
        "Bot points: Pegging 1, Hand 8, Crib 7, Heels 2.",
      ],
    });
  });

  it("keeps the active deal and pegging seat when the requested seat changes", async () => {
    const deal = () => Promise.resolve(botHandDeal);
    const lookupShard = () => botShard;
    const { rerender } = mountPlayBotHand(lookupShard, DEALER, deal);

    click("Deal");
    rerender(
      <PlayBotHand
        deal={deal}
        lookupShard={lookupShard}
        playerSeat={PONE}
      />,
    );

    expect(screen.getByText("You are the dealer.")).toBeTruthy();

    await screen.findByRole("group", { name: "Your deal" });

    expect(screen.getByText("You are the dealer.")).toBeTruthy();

    cut();
    await screen.findByText(/^Your play\. Count 10\./u);

    expect(screen.getByText("You are the dealer.")).toBeTruthy();
  });

  it("locks play while the shard is pending and stops on a missing row", async () => {
    const delivery: { resolve?: (shard: PolicyShard | null) => void } = {};
    const pending = new Promise<PolicyShard | null>((resolve) => {
      delivery.resolve = resolve;
    });
    const lookup = jest.fn<BotShardLookup>().mockReturnValue(pending);
    mountCustomBotHandDeal(lookup, {
      ...botHandDeal,
      playerCards: parseHand("KC,KH,6H,QH,2H,3H"),
      playerSeat: PONE,
    });

    await openDeal();
    cut();

    expect(screen.getByText("You are the pone.")).toBeTruthy();

    click("Play K of clubs");

    expect({
      disabled: button("Play Q of hearts").disabled,
      status: screen.getByRole("status").textContent,
    }).toStrictEqual({
      disabled: true,
      status: "Resolving pegging. Count 10. Pegging: you 0, bot 0.",
    });
    expect(lookup).toHaveBeenCalledWith(DEALER, "5_5_9_Q");

    delivery.resolve!(emptyBotShard);
    const alert = await screen.findByRole("alert");

    expect(alert.textContent).toBe("Bot pegging policy is unavailable.");
    expect(
      screen.queryByRole("group", { name: "Your remaining cards" }),
    ).toBeNull();
  });

  it("reloads the page after a failed deal", async () => {
    // A reload request triggers jsdom's unimplemented navigation error.
    using navigation = jest.spyOn(console, "error").mockReturnValue();
    using randomUuid = jest.spyOn(crypto, "randomUUID");
    const deal = jest
      .fn<typeof dealBotHand>()
      .mockRejectedValue(new Error("table failure"));
    const reportEvent = recordPlayEvents();
    render(
      <PlayBotHand
        deal={deal}
        playerSeat={DEALER}
        reportEvent={(...event) => reportEvent(event[0], event[1])}
      />,
    );

    const idCountAtOpening = randomUuid.mock.calls.length;

    click("Deal");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Could not deal the hand.",
    );

    click("Reload page");

    expect(deal.mock.calls).toStrictEqual([[DEALER]]);

    const openingId = randomUuid.mock.results.at(0)?.value;
    const tryId = randomUuid.mock.results.at(1)?.value;

    const tryUuidCall = randomUuid.mock.invocationCallOrder.at(1) as number;
    const loadDealCall = deal.mock.invocationCallOrder.at(0) as number;

    expect({
      createdBeforeLoader: tryUuidCall < loadDealCall,
      idCountAfterFailedDeal: randomUuid.mock.calls.length,
      idCountAtOpening,
    }).toStrictEqual({
      createdBeforeLoader: true,
      idCountAfterFailedDeal: 2,
      idCountAtOpening: 1,
    });
    expect(reportEvent.mock.calls).toStrictEqual([
      ["play_opened", { source: "url", tryId: openingId }],
      ["play_hand_started", { seat: "dealer", tryId }],
      ["play_error", { stage: "deal", tryId }],
    ]);
    expect(navigation).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringMatching(/Not implemented: navigation/u),
      }),
    );
  });

  it("resumes an interrupted bot turn in the same hand", async () => {
    using random = cutAtQueen();
    const deal = jest.fn(() => Promise.resolve(botHandDeal));
    const lookup = jest
      .fn<BotShardLookup>()
      .mockResolvedValueOnce(botShard)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(botShard);
    mountPlayBotHand(lookup, DEALER, deal);

    await openDealerPegging();
    click("Play K of hearts");
    await screen.findByRole("alert");
    click("Try again");

    await screen.findByText("Your play. Count 25. Pegging: you 0, bot 0.");

    expect(historyText()).toStrictEqual([
      "Bot played Q♣",
      "You played K♥",
      "Bot played 5♣",
    ]);
    expect(lookup).toHaveBeenNthCalledWith(3, PONE, "5_5_9_Q");
    expect(deal).toHaveBeenCalledTimes(1);
    expect(random).toHaveBeenCalledTimes(1);
    expect(button("Play 6 of hearts")).toMatchObject({ disabled: false });
  });
});
