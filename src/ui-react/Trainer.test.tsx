/* jscpd:ignore-start */
import "@testing-library/jest-dom";
import * as cribLoader from "../game/expectedCribPointsTableLoader";
import { CARD_LABELS, Rank, type Suit, parseHand } from "../game/Card";
import { type ComparableCard, sortCards } from "../ui/sortCards";
import {
  CribRole,
  type ExpectedCribPointsTable,
} from "../game/expectedCribPoints";
import {
  DEALER_RANDOM_VALUE,
  PONE_RANDOM_VALUE,
  SIX_HEARTS_HAND,
  calculationsHeaderName,
  clickDeal,
  clickIndices,
  completeDiscardsAndWait,
  createRoleRandomValues,
  createSequenceGenerator,
  expectDealerRoleVisible,
  expectPoneRoleVisible,
  renderTrainer,
  renderTrainerShowingDealerRole,
  renderTrainerWithGenerator,
  renderTrainerWithInitialProps,
  setAnalysisTables,
  startTrainerWithEmptyTally,
} from "./Trainer.test.common";
import {
  analyticsConsentKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";
import { screen, waitFor } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { SortOrder } from "../ui/SortOrder";
import { getSortOrderName } from "../ui/SortOrderName";
import { readDiscardTally } from "../ui/discardTally";
/* jscpd:ignore-end */

const toggleCard = async (checkbox: HTMLElement, user: UserEvent) => {
  await user.click(checkbox);
};

const expectCalculationsAfterClicks = async (
  cardIndices: number[],
  calculationsExpected: boolean,
) => {
  const user = userEvent.setup();
  const { getAllByRole, queryByRole } = renderTrainer();

  await clickIndices(getAllByRole, cardIndices, user);

  expect(
    Boolean(queryByRole("columnheader", { name: calculationsHeaderName })),
  ).toBe(calculationsExpected);
};

const handTextToComparableCards = (
  initialDealtHand: string,
): ComparableCard[] => {
  const regex = /(?<rankLabel>10|[A2-9JQK])(?<suit>[♣♦♥♠])/gu;
  const matches = Array.from(initialDealtHand.matchAll(regex));

  return matches.map((match, index) => {
    const { rankLabel, suit } = match.groups!;

    return {
      dealOrder: index,
      rank: CARD_LABELS.indexOf(rankLabel!) as Rank,
      suit: suit as Suit,
    };
  });
};

function getSortInput(container: HTMLElement, sortOrder: SortOrder) {
  return container.querySelector(
    `input[value='${getSortOrderName(sortOrder)}']`,
  )!;
}

const setupTrainerUser = () => ({
  ...renderTrainer(),
  user: userEvent.setup(),
});

const completeTwoDiscards = async () => {
  const setup = setupTrainerUser();
  await clickIndices(setup.getAllByRole, [0, 1], setup.user);
  return setup;
};

const openCardEntry = (user: UserEvent) =>
  user.click(screen.getByRole("button", { name: "Enter cards" }));

const renderTrainerWithInitialHand = () =>
  renderTrainerWithInitialProps({
    initialCards: parseHand(SIX_HEARTS_HAND),
    initialCribRole: CribRole.Dealer,
  });

const REVISED_DISCARD_NOTE =
  "Your first discard counted. Changes now are practice.";

const queryRevisedNote = () => screen.queryByText(REVISED_DISCARD_NOTE);

const notCountedNoteText = () =>
  screen.queryByText(/^Not counted:/u)?.textContent ?? null;

describe("trainer component", () => {
  it("initially contains a sort in descending order radio input", () => {
    expect(renderTrainer().queryByLabelText("↓")).toBeTruthy();
  });

  it("contains a dealt hand", () => {
    expect(renderTrainer().queryByText("Hand")).toBeTruthy();
  });

  it("introduces the app with a title and purpose tagline", () => {
    renderTrainer();

    expect(
      screen.getByRole("heading", { level: 1, name: "Cribbage Trainer" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/expected-score analysis/u)).toBeInTheDocument();
  });

  it("shows the randomized dealer role", () => {
    renderTrainerShowingDealerRole();

    expectDealerRoleVisible();
  });

  it("randomizes the role on a new deal", async () => {
    const user = userEvent.setup();

    renderTrainerWithGenerator(
      createSequenceGenerator(
        createRoleRandomValues([DEALER_RANDOM_VALUE, PONE_RANDOM_VALUE]),
      ),
    );

    expectDealerRoleVisible();

    await clickDeal(user);

    expectPoneRoleVisible();
  });

  describe("hand points display", () => {
    it("contains hand points once two cards have been selected", async () => {
      await expectCalculationsAfterClicks([0, 1], true);
    });

    it("hides hand points once two cards have been selected and then one of them is unselected", async () => {
      await expectCalculationsAfterClicks([0, 1, 1], false);
    });

    it("hides hand points if more than two cards are selected", async () => {
      const moreThanTwo = 3;
      await expectCalculationsAfterClicks(
        [...Array(moreThanTwo).keys()],
        false,
      );
    });
  });

  describe("status live region", () => {
    it("mounts an empty live region before discard selection begins", () => {
      renderTrainer();

      const liveRegion = screen.getByRole("status");

      expect(liveRegion).toBeInTheDocument();
      expect(liveRegion).toHaveAttribute("aria-live", "polite");
      expect(liveRegion).toHaveTextContent("");
    });

    it("updates the persistent live region with the verdict when discards are complete and clears on reset", async () => {
      const { getAllByRole, user } = setupTrainerUser();
      const liveRegion = screen.getByRole("status");

      expect(liveRegion).toHaveTextContent("");

      await clickIndices(getAllByRole, [0, 1], user);
      await waitFor(() => {
        expect(liveRegion).not.toHaveTextContent("");
      });

      expect(liveRegion.textContent).toMatch(/Optimal discard|Sub-optimal/u);

      // Deselect a card so discards are no longer complete
      const firstCheckbox = getAllByRole("checkbox")[0]!;
      await toggleCard(firstCheckbox, user);

      await waitFor(() => {
        expect(liveRegion).toHaveTextContent("");
      });

      expect(liveRegion).toHaveTextContent("");
    });

    it("clears the live region when dealing a new hand after a completed discard", async () => {
      const { user } = await completeTwoDiscards();

      await waitFor(() => {
        expect(screen.getByRole("status")).not.toHaveTextContent("");
      });

      await clickDeal(user);

      await waitFor(() => {
        expect(screen.getByRole("status")).toHaveTextContent("");
      });

      expect(screen.getByRole("status")).toHaveTextContent("");
    });
  });

  it.each([SortOrder.Ascending, SortOrder.Descending])(
    "re-sorts the dealt hand when the sort order is changed to %s",
    async (newSortOrder) => {
      const { container, user } = setupTrainerUser();
      const sortInDealOrderInput = getSortInput(container, SortOrder.DealOrder);
      await user.click(sortInDealOrderInput);
      const expectedSortedCards = sortCards(
        handTextToComparableCards(container.querySelector("ul")!.textContent),
        newSortOrder,
      )
        .map((dealtCard) => `${CARD_LABELS[dealtCard.rank]}${dealtCard.suit}`)
        .join("");
      const newSortInput = getSortInput(container, newSortOrder);

      await user.click(newSortInput);

      expect(container.querySelector("ul")!.textContent).toBe(
        expectedSortedCards,
      );
    },
  );

  it.each([
    [true, "Accept"],
    [false, "Decline"],
  ])(
    "persists that analytics acceptance is %s when button %s is clicked",
    async (expectedConsent, buttonText) => {
      clearAnalyticsChoice();
      const user = userEvent.setup();
      renderTrainer();

      const button = screen.getByRole("button", { name: buttonText });

      await user.click(button);

      expect(localStorage.getItem(analyticsConsentKey)).toBe(
        expectedConsent.toString(),
      );
    },
  );

  it("shows persistent policy and analytics settings links when consent is stored", () => {
    storeAnalyticsChoice(true);
    const renderResult = renderTrainer();

    expect(renderResult.getByText("Privacy Policy")).toBeTruthy();
    expect(renderResult.getByText("Analytics Settings")).toBeTruthy();
    expect(
      renderResult.queryByText(/^Thank you! Your consent helps/u),
    ).toBeFalsy();
  });

  it("withdraws stored analytics consent and removes analytics cookies", async () => {
    storeAnalyticsChoice(true);
    document.cookie = "_ga=client-id; Path=/";
    const consoleErrorSpy = jest.spyOn(console, "error").mockReturnValue();
    const user = userEvent.setup();
    const renderResult = renderTrainer();

    await user.click(renderResult.getByText("Analytics Settings"));
    await user.click(renderResult.getByText("Disable analytics"));
    const reportedErrors = String(consoleErrorSpy.mock.calls);
    consoleErrorSpy.mockRestore();

    expect(reportedErrors).toContain("navigation");
    expect(localStorage.getItem(analyticsConsentKey)).toBe("false");
    expect(document.cookie).not.toContain("_ga");
  });

  it("removes an analytics cookie rewritten while a declined page loads", () => {
    storeAnalyticsChoice(false);
    document.cookie = "_ga_TEST=late-session-id; Path=/";

    renderTrainer();

    expect(document.cookie).not.toContain("_ga_TEST");
  });

  it("requires a new choice after the analytics policy changes", () => {
    clearAnalyticsChoice();
    localStorage.setItem("analyticsConsent", "true");

    const renderResult = renderTrainer();

    expect(
      renderResult.getByRole("button", { name: "Accept" }),
    ).toBeInTheDocument();
    expect(
      renderResult.getByRole("button", { name: "Decline" }),
    ).toBeInTheDocument();
    expect(localStorage.getItem("analyticsConsent")).toBeNull();
  });

  it("requires a new choice after removing malformed current consent", () => {
    localStorage.setItem(analyticsConsentKey, "granted");

    const renderResult = renderTrainer();

    expect(
      renderResult.getByRole("heading", { name: "Analytics Consent" }),
    ).toBeInTheDocument();
    expect(localStorage.getItem(analyticsConsentKey)).toBeNull();
  });

  it("deals new cards after a 'Deal' button click", async () => {
    const { container, user } = setupTrainerUser();
    const dealButton = screen.getByRole("button", { name: "Deal" });
    const initialDealtHand = container.querySelector("ul")!.textContent;

    await user.click(dealButton);

    expect(container.querySelector("ul")!.textContent).not.toBe(
      initialDealtHand,
    );
  });

  it("closes manual entry without changing the hand", async () => {
    const { container, user } = setupTrainerUser();
    const initialHand = container.querySelector("ul")!.textContent;

    await openCardEntry(user);
    await user.click(screen.getByRole("button", { name: "Close modal" }));

    expect(
      screen.queryByRole("heading", { name: "Enter cards" }),
    ).not.toBeInTheDocument();
    expect(container.querySelector("ul")!.textContent).toBe(initialHand);
  });

  it("renders the specified initialCards", () => {
    const { container } = renderTrainerWithInitialHand();

    expect(container.querySelector("ul")!.textContent).toBe("6♥5♥4♥3♥2♥A♥");
  });

  it.each([CribRole.Dealer, CribRole.Pone])(
    "analyzes a manually entered hand as %s",
    async (cribRole) => {
      const user = userEvent.setup();
      renderTrainerWithInitialHand();

      await openCardEntry(user);
      await user.click(screen.getByRole("button", { name: "A♥" }));
      await user.click(screen.getByRole("button", { name: "7♣" }));
      await user.click(screen.getByRole("radio", { name: cribRole }));
      await user.click(screen.getByRole("button", { name: "Use hand" }));
      await clickIndices(
        (role, options) => screen.getAllByRole(role, options),
        [0, 1],
        user,
      );

      await expect(
        screen.findByRole("columnheader", {
          name: calculationsHeaderName,
        }),
      ).resolves.toBeInTheDocument();
      expect(new URLSearchParams(window.location.search).get("hand")).toBe(
        "2H,3H,4H,5H,6H,7C",
      );
      expect(new URLSearchParams(window.location.search).get("role")).toBe(
        cribRole.toLowerCase(),
      );
    },
    15_000,
  );

  it("toggles card selection", async () => {
    const user = userEvent.setup();
    const { getAllByRole } = renderTrainer();
    const firstCheckbox = getAllByRole("checkbox")[0]!;

    expect(firstCheckbox).toBeChecked();

    await toggleCard(firstCheckbox, user);

    expect(firstCheckbox).not.toBeChecked();

    await toggleCard(firstCheckbox, user);

    expect(firstCheckbox).toBeChecked();
  });
});

const withPendingCribTable = async <Result,>(
  run: () => Promise<Result>,
): Promise<Result> => {
  const neverResolves = new Promise<ExpectedCribPointsTable>(() => {
    /* Pending forever. */
  });
  const spy = jest
    .spyOn(cribLoader, "loadTable")
    .mockReturnValue(neverResolves);
  try {
    cribLoader.setTableSync(null);
    return await run();
  } finally {
    spy.mockRestore();
    setAnalysisTables();
  }
};

const startRevisedHand = async (
  props: Parameters<typeof startTrainerWithEmptyTally>[0] = {},
) => {
  const { user, view } = startTrainerWithEmptyTally(props);
  await completeDiscardsAndWait(view.getAllByRole, user);
  await toggleCard(view.getAllByRole("checkbox")[0]!, user);
  return { user, view };
};

describe("post-count practice note", () => {
  it.each([
    ["selecting a different pair", 2],
    ["re-selecting the original counted pair", 0],
  ])(
    "notes that changes are practice after withdrawing a card and %s",
    async (_, secondIndex) => {
      const { user, view } = startTrainerWithEmptyTally({});
      await clickDeal(user);
      await completeDiscardsAndWait(view.getAllByRole, user);

      expect(queryRevisedNote()).toBeNull();

      await toggleCard(view.getAllByRole("checkbox")[0]!, user);

      expect(queryRevisedNote()).toHaveAttribute("role", "note");

      await toggleCard(view.getAllByRole("checkbox")[secondIndex]!, user);
      await screen.findByRole("table");
      await waitFor(() => {
        expect(
          new URLSearchParams(window.location.search).get("discard"),
        ).toContain(",");
      });

      expect(queryRevisedNote()).toHaveAttribute("role", "note");
      expect(readDiscardTally(Date.now())).toMatchObject({ decisions: 1 });
    },
  );

  it.each([
    {
      expectedNote: null,
      name: "deals a fresh hand",
      perform: async (user: UserEvent) => clickDeal(user),
    },
    {
      expectedNote: "Not counted: you entered these cards.",
      name: "submits manually entered cards",
      perform: async (user: UserEvent) => {
        await openCardEntry(user);
        await user.click(screen.getByRole("button", { name: "Use hand" }));
      },
    },
  ])(
    "clears the post-count note when the user $name",
    async ({ expectedNote, perform }) => {
      const { user } = await startRevisedHand();

      expect(queryRevisedNote()).not.toBeNull();

      await perform(user);

      expect(queryRevisedNote()).toBeNull();
      expect(notCountedNoteText()).toBe(expectedNote);
    },
  );

  it("keeps an existing uncounted note when changing selection on a linked hand", async () => {
    await startRevisedHand({
      initialCards: parseHand(SIX_HEARTS_HAND),
      initialCribRole: CribRole.Dealer,
    });

    expect(queryRevisedNote()).toBeNull();
    expect(
      screen.queryByText(
        "Not counted: this hand was opened from its web address.",
      ),
    ).not.toBeNull();
  });

  it("stays quiet when withdrawing a card before tables load", async () => {
    const { user, view } = startTrainerWithEmptyTally({
      initialSortOrder: SortOrder.Descending,
    });
    const note = await withPendingCribTable(async () => {
      await clickIndices(view.getAllByRole, [0, 1], user);

      expect(screen.queryByText("Loading analysis...")).not.toBeNull();

      await user.click(screen.getAllByRole("checkbox")[1]!);
      return queryRevisedNote();
    });

    expect(note).toBeNull();
  });
});
