import "@testing-library/jest-dom";
import {
  type RenderResult,
  act,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  SIX_SPADES_HAND,
  clickDeal,
  clickTrainerButton,
  completeDiscardsAndWait,
  mathRandom,
  mockThrowingRemoval,
  mockThrowingStorage,
  renderTrainerWithGenerator,
  renderTrainerWithInitialProps,
  setAnalysisTables,
} from "./Trainer.test.common";
import { describe, expect, it } from "@jest/globals";
import { formatOwnHand, ownHandKey } from "../ui/ownHandKey";
import { CribRole } from "../game/expectedCribPoints";
import { getInitialProps } from "../ui/getInitialProps";
import { parseHand } from "../game/Card";
import { readDiscardTally } from "../ui/discardTally";
import { toHandKey } from "../ui/handKey";
import userEvent from "@testing-library/user-event";

const playDiscards = async (
  props: Parameters<typeof renderTrainerWithInitialProps>[0],
) => {
  const user = userEvent.setup();
  const view = renderTrainerWithInitialProps(props);
  await completeDiscardsAndWait(view.getAllByRole, user);
};

const expectPracticePlay = async (
  props: Parameters<typeof renderTrainerWithInitialProps>[0],
  afterPlay: () => void = () => null,
) => {
  await playDiscards(props);
  afterPlay();

  expect(screen.queryByText("Avg recorded loss")).not.toBeInTheDocument();
};

const reloadFromUrl = () => {
  const { initialCards, initialCribRole, initialDiscards, initialOwnHandId } =
    getInitialProps(window.location.search);
  return renderTrainerWithInitialProps({
    generateRandomNumber: () => 0,
    initialCards,
    initialCribRole,
    initialDiscards,
    initialOwnHandId,
  });
};

const startWithNoHistory = () => {
  setAnalysisTables();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
};

const decideFreshDeal = async (beforeDecide: () => void = () => null) => {
  startWithNoHistory();
  const user = userEvent.setup();
  const view = renderTrainerWithGenerator(() => 0);
  beforeDecide();
  await completeDiscardsAndWait(view.getAllByRole, user);
  return { user, view };
};

const dealAwayAndCount = async (user: ReturnType<typeof userEvent.setup>) => {
  await clickDeal(user);
  return readDiscardTally(Date.now());
};

const SPADES_DEALER_KEY = toHandKey(
  parseHand(SIX_SPADES_HAND),
  CribRole.Dealer,
);

const decideOnReload = async () => {
  const reloaded = reloadFromUrl();
  await completeDiscardsAndWait(reloaded.getAllByRole, userEvent.setup());
  return readDiscardTally(Date.now());
};

// Deals in one tab, lets another tab do something with the same storage, then returns to the first tab's address.
const reloadAfterAnotherTab = (anotherTab: () => RenderResult) => {
  startWithNoHistory();
  renderTrainerWithGenerator(() => 0).unmount();
  const firstTabUrl = window.location.search;

  window.history.replaceState(null, "", "/");
  anotherTab().unmount();

  window.history.replaceState(null, "", `/${firstTabUrl}`);
};

const openSharedLink = () =>
  renderTrainerWithInitialProps({
    generateRandomNumber: () => 0,
    initialCards: parseHand(SIX_SPADES_HAND),
    initialCribRole: CribRole.Dealer,
  });

const dealInANewTab = () => renderTrainerWithGenerator(() => 0.5);

const dealAwayThenReturn = async () => {
  startWithNoHistory();
  const view = renderTrainerWithGenerator(mathRandom);
  const abandonedUrl = window.location.search;
  await clickDeal(userEvent.setup());
  view.unmount();
  window.history.replaceState(null, "", `/${abandonedUrl}`);
};

const goBack = async () => {
  const leftUrl = window.location.search;
  act(() => window.history.back());
  await waitFor(() => expect(window.location.search).not.toBe(leftUrl));
};

const leaveAPendingHandElsewhere = () => {
  startWithNoHistory();
  localStorage.setItem(ownHandKey, formatOwnHand("mine", SPADES_DEALER_KEY));
};

const visitALinkToAPendingHand = () => {
  leaveAPendingHandElsewhere();
  openSharedLink().unmount();
};

const typeInAPendingHand = () => {
  leaveAPendingHandElsewhere();
  const view = renderTrainerWithGenerator(() => 0);
  ["Enter cards", "Clear", "A♠", "2♠", "3♠", "4♠", "5♠", "6♠", "Use hand"]
    // Only the name is passed on, so the array index is not read as an option.
    .forEach((name) => clickTrainerButton(name));
  view.unmount();
};

describe("trainer deep-linked and reloaded hands", () => {
  it.each([
    { anotherTab: openSharedLink, description: "opens a shared link" },
    { anotherTab: dealInANewTab, description: "deals its own hand" },
  ])(
    "counts a reloaded own hand after another tab $description",
    async ({ anotherTab }) => {
      reloadAfterAnotherTab(anotherTab);

      await expect(decideOnReload()).resolves.toHaveProperty("decisions", 1);
    },
  );

  it("records a skip for a reloaded own hand dealt away after a shared-link visit", async () => {
    reloadAfterAnotherTab(openSharedLink);
    reloadFromUrl();
    const tally = await dealAwayAndCount(userEvent.setup());

    expect(tally.skippedHands).toBe(1);
  });

  it.each<{ arrange: () => unknown; description: string }>([
    { arrange: dealAwayThenReturn, description: "a hand dealt away" },
    {
      arrange: visitALinkToAPendingHand,
      description: "a link to a hand still undecided elsewhere",
    },
    {
      arrange: typeInAPendingHand,
      description: "a hand undecided elsewhere that was typed in here",
    },
  ])(
    "does not treat $description as the player's own on reload",
    async ({ arrange }) => {
      await arrange();

      await expect(decideOnReload()).resolves.toHaveProperty("decisions", 0);
    },
  );

  it("does not treat a hand left by Back as the player's own on reload", async () => {
    startWithNoHistory();
    const view = renderTrainerWithGenerator(mathRandom);
    await clickDeal(userEvent.setup());
    const secondUrl = window.location.search;
    await goBack();
    view.unmount();
    window.history.replaceState(null, "", `/${secondUrl}`);

    await expect(decideOnReload()).resolves.toHaveProperty("decisions", 0);
  });

  it("keeps a hand the player's own after a sort change, a reload and Back", async () => {
    startWithNoHistory();
    const view = renderTrainerWithGenerator(() => 0);
    await userEvent.setup().click(screen.getByLabelText("Ascending"));
    view.unmount();

    const reloaded = reloadFromUrl();
    await goBack();
    reloaded.unmount();

    await expect(decideOnReload()).resolves.toHaveProperty("decisions", 1);
  });

  it("counts a reloaded own hand as an authentic decision, not practice", async () => {
    startWithNoHistory();

    renderTrainerWithGenerator(() => 0).unmount();
    const reloaded = reloadFromUrl();
    await completeDiscardsAndWait(reloaded.getAllByRole, userEvent.setup());

    expect(screen.queryByText("Avg recorded loss")).toBeInTheDocument();
  });

  it("treats hand as deep-linked when localStorage throws", async () => {
    setAnalysisTables();
    const getItemSpy = mockThrowingStorage(ownHandKey);

    await expectPracticePlay(
      {
        initialCards: parseHand(SIX_SPADES_HAND),
        initialCribRole: CribRole.Dealer,
        initialOwnHandId: "any-id",
      },
      () => getItemSpy.mockRestore(),
    );
  });

  it("does not double count a reloaded already-decided own hand, clears ownHandKey, and records no skip on deal", async () => {
    const { user, view } = await decideFreshDeal();

    expect(screen.queryByText("Avg recorded loss")).toBeInTheDocument();

    view.unmount();
    reloadFromUrl();
    await waitFor(() =>
      expect(screen.getByRole("status")).not.toHaveTextContent(""),
    );

    expect(readDiscardTally(Date.now()).decisions).toBe(1);
    expect(localStorage.getItem(ownHandKey)).toBeNull();

    const tally = await dealAwayAndCount(user);

    expect(tally.skippedHands).toBe(0);
  });

  it("never writes the key during a seeded session or after a seeded deal", async () => {
    localStorage.clear();
    renderTrainerWithInitialProps({
      generateRandomNumber: () => 0,
      isSeededSession: true,
    });

    expect(localStorage.getItem(ownHandKey)).toBeNull();

    await clickDeal(userEvent.setup());

    expect(localStorage.getItem(ownHandKey)).toBeNull();
  });

  it.each([
    {
      description: "the same cards under the opposite role",
      id: "mine",
      role: CribRole.Pone,
    },
    {
      description: "a link to the identical hand and role carrying another id",
      id: "another-deal",
      role: CribRole.Dealer,
    },
    {
      description: "a link to the identical hand and role carrying no id",
      id: null,
      role: CribRole.Dealer,
    },
  ])("treats $description as a shared link", async ({ id, role }) => {
    startWithNoHistory();
    localStorage.setItem(ownHandKey, formatOwnHand("mine", SPADES_DEALER_KEY));

    await expectPracticePlay({
      generateRandomNumber: () => 0,
      initialCards: parseHand(SIX_SPADES_HAND),
      initialCribRole: role,
      initialOwnHandId: id,
    });
  });

  it("retires the own-hand marker once the hand is decided, so withdrawing a card and reloading records no skip", async () => {
    const { user, view } = await decideFreshDeal();
    await user.click(view.getAllByRole("checkbox")[0]!);

    expect(localStorage.getItem(ownHandKey)).toBeNull();

    view.unmount();
    reloadFromUrl();
    const tally = await dealAwayAndCount(user);

    expect(tally).toMatchObject({ decisions: 1, skippedHands: 0 });
  });

  it("keeps counting a decision when storage rejects retiring the marker", async () => {
    const removeItemSpy = mockThrowingRemoval(ownHandKey);
    try {
      await decideFreshDeal();
    } finally {
      removeItemSpy.mockRestore();
    }

    expect(readDiscardTally(Date.now()).decisions).toBe(1);
  });

  it("leaves another tab's own-hand marker alone when this tab decides its hand", async () => {
    const otherTabsMarker = formatOwnHand("tab-b", SPADES_DEALER_KEY);

    await decideFreshDeal(() =>
      localStorage.setItem(ownHandKey, otherTabsMarker),
    );

    expect(localStorage.getItem(ownHandKey)).toBe(otherTabsMarker);
  });
});
