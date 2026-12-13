import { type BotHandDeal, dealBotHand } from "../game/botHandDeal";
import { DEALER, GO, PONE, RESET, historyKey } from "../game/pegging";
import {
  POLICY_DENOMINATOR,
  type PolicyRow,
  type PolicyShard,
} from "../game/pegPolicyShard";
import { Rank, parseHand } from "../game/Card";
import {
  botHandDeal,
  botShard,
  emptyBotShard,
} from "../game/botHand.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { type BotShardLookup } from "../game/botHand";
import { PlayBotHand } from "./PlayBotHand";
import type { PlayEvent } from "../ui/trackEvent";

jest.mock("../game/botHandDeal");

const button = (name: string): HTMLButtonElement =>
  screen.getByRole("button", { name });
const click = (name: string) => fireEvent.click(button(name));
const listItemText = (list: HTMLElement) =>
  within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent);
const historyText = () =>
  listItemText(screen.getByRole("list", { name: "Pegging history" }));
const cut = () => {
  click("Discard 2 of hearts");
  click("Discard 3 of hearts");
  click("Discard and cut");
};
const cutAtQueen = () => jest.spyOn(Math, "random").mockReturnValue(26.5 / 40);
const recordPlayEvents = () =>
  jest.fn<(name: PlayEvent[0], parameters: PlayEvent[1]) => void>();

const policyShardFromRows = (
  rows: ReadonlyMap<number, PolicyRow>,
): PolicyShard => ({
  lookup: (key) => rows.get(key) ?? null,
  rowCount: rows.size,
});

const mount = (
  lookupShard: BotShardLookup,
  playerSeat: BotHandDeal["playerSeat"] = DEALER,
  deal: typeof dealBotHand = () =>
    Promise.resolve({ ...botHandDeal, playerSeat }),
) =>
  render(
    <PlayBotHand
      deal={deal}
      lookupShard={lookupShard}
      playerSeat={playerSeat}
    />,
  );

const openDeal = async () => {
  click("Deal");
  await screen.findByRole("group", { name: "Your deal" });
};

const openDealerPegging = async () => {
  await openDeal();
  cut();
  return screen.findByText(/^Your play\. Count 10\./u);
};

const finishDealerPegging = async () => {
  await screen.findByText(/^Your play\. Count 25\./u);
  click("Play 6 of hearts");
  await screen.findByText("Your play. Count 9. Pegging: you 2, bot 0.");
  click("Play K of clubs");
  await screen.findByText("Your play. Count 0. Pegging: you 2, bot 1.");
  click("Play J of hearts");
  return screen.findByRole("region", { name: "Hand complete" });
};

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
      {
        counts: [0, 0, 0, POLICY_DENOMINATOR],
        ranks: [Rank.EIGHT, Rank.NINE, Rank.QUEEN, Rank.KING],
        supported: true,
      },
    ],
    [
      historyKey(throughReset),
      {
        counts: [0, 0, POLICY_DENOMINATOR],
        ranks: [Rank.EIGHT, Rank.NINE, Rank.QUEEN],
        supported: true,
      },
    ],
    [
      historyKey([...throughReset, Rank.QUEEN, GO]),
      {
        counts: [0, POLICY_DENOMINATOR],
        ranks: [Rank.EIGHT, Rank.NINE],
        supported: true,
      },
    ],
  ]);
  const shard = policyShardFromRows(policyRows);
  const lookup = jest
    .fn<BotShardLookup>()
    .mockReturnValue(shard)
    .mockReturnValueOnce(shard)
    .mockRejectedValueOnce(new Error("shard failure"));
  const reportEvent = recordPlayEvents();
  render(
    <PlayBotHand
      deal={() => Promise.resolve(deal)}
      lookupShard={lookup}
      playerSeat={PONE}
      reportEvent={(...[name, parameters]) => reportEvent(name, parameters)}
    />,
  );
  return reportEvent;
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
    mount(lookup);

    const opening = await openDealerPegging();

    expect({
      cutDraws: random.mock.calls.length,
      opening: opening.textContent,
      starter: screen.getByText("Starter: Q♥. Heels: 0.").textContent,
    }).toStrictEqual({
      cutDraws: 1,
      opening: "Your play. Count 10. Pegging: you 0, bot 0.",
      starter: "Starter: Q♥. Heels: 0.",
    });
    expect(screen.queryByText(/Dealer crib/u)).toBeNull();

    click("Play K of hearts");
    await screen.findByText(/^Your play\. Count 25\./u);

    expect(button("Play K of clubs").disabled).toBe(true);
    expect(
      screen.queryByRole("button", { name: "Play K of hearts" }),
    ).toBeNull();

    const result = await finishDealerPegging();

    expect({
      history: historyText(),
      scores: listItemText(result),
      shardCalls: lookup.mock.calls,
    }).toStrictEqual({
      history: [
        "Bot played Q♣",
        "You played K♥",
        "Bot played 5♣",
        "You played 6♥",
        "Reset",
        "Bot played 9♣",
        "You played K♣",
        "Bot played 5♦",
        "Go",
        "Go",
        "Reset",
        "You played J♥",
      ],
      scores: [
        "Bot (pone): 5♣ 5♦ 9♣ Q♣ for 12. Pegging 1. Total 13.",
        "You (dealer): K♣ K♥ 6♥ J♥ for 9. Pegging 3. Total 24.",
        "Dealer crib: 2♥ 3♥ 4♥ 8♥ for 12.",
        "Dealer heels: 0.",
      ],
      shardCalls: [
        [PONE, "5_5_9_Q"],
        [PONE, "5_5_9_Q"],
        [PONE, "5_5_9_Q"],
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

    random.mockReturnValueOnce(0.5);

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
      focused: button("Discard K of clubs"),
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

  it("resumes a pone hand after a rejected lookup following a pegging reset", async () => {
    // The fifth remaining card in this deal is the jack of clubs.
    using random = jest.spyOn(Math, "random").mockReturnValue(4.5 / 40);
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

    expect(historyText().at(-1)).toBe("Reset");
    expect(screen.getByText("Starter: J♣. Heels: 2.")).toBeTruthy();

    click("Try again");
    const result = await screen.findByRole("region", { name: "Hand complete" });
    const events = reportEvent.mock.calls;
    const started = events.find(([name]) => name === "play_hand_started");

    expect(historyText()).toStrictEqual([
      "You played 10♣",
      "Bot played K♣",
      "You played 4♣",
      "Go",
      "You played 3♣",
      "Go",
      "You played 2♣",
      "Go",
      "Go",
      "Reset",
      "Bot played Q♣",
      "Go",
      "Bot played 9♣",
      "Go",
      "Bot played 8♣",
    ]);
    expect({
      completions: events
        .filter(([name]) => name === "play_hand_completed")
        .map(([, parameters]) => parameters),
      cutDraws: random.mock.calls.length,
      scores: listItemText(result),
    }).toStrictEqual({
      completions: [
        {
          botPeggingPoints: 1,
          playerPeggingPoints: 4,
          seat: "pone",
          tryId: started?.[1].tryId,
        },
      ],
      cutDraws: 1,
      scores: [
        "You (pone): 2♣ 3♣ 4♣ 10♣ for 12. Pegging 4. Total 16.",
        "Bot (dealer): 8♣ 9♣ Q♣ K♣ for 8. Pegging 1. Total 18.",
        "Dealer crib: 2♥ 3♥ 4♥ 8♥ for 7.",
        "Dealer heels: 2.",
      ],
    });
  });

  it("keeps the active deal and pegging seat when the requested seat changes", async () => {
    const deal = () => Promise.resolve(botHandDeal);
    const lookupShard = () => botShard;
    const { rerender } = mount(lookupShard, DEALER, deal);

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
    const poneDeal: BotHandDeal = {
      ...botHandDeal,
      playerCards: parseHand("KC,KH,6H,QH,2H,3H"),
      playerSeat: PONE,
    };
    mount(lookup, PONE, () => Promise.resolve(poneDeal));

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
    mount(lookup, DEALER, deal);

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
