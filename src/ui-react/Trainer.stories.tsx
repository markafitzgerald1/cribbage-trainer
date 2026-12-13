import {
  DECISION_QUALITY_MEASUREMENT,
  PRIVACY_POLICY_VERSION,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  declinedMeasurementsKey,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import {
  type Meta,
  SORT_ORDER_NAMES,
  SortOrder,
  createArgTypes,
  playToggle,
} from "./stories.common";
import { Rank, Suit, createCard } from "../game/Card";
import {
  clearDiscardTally,
  discardTallyKey,
  readTallyForDisplay,
} from "../ui/discardTally";
import { expect, fireEvent, waitFor, within } from "storybook/test";
import mistakeFixtures, {
  DRILLED_HAND_KEY,
  STRAY_HAND_KEY,
} from "./MistakeQueueDialog.test.common";
import { CribRole } from "../game/expectedCribPoints";
import { SCORE_COLUMN_NAMES } from "./analysisSpeech";
import { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";
import { Trainer } from "./Trainer";
import { clearStoredSortOrder } from "../ui/sortOrderPreference";
import { createGenerator } from "../game/randomNumberGenerator";
import { getSortOrderName } from "../ui/SortOrderName";

const SEED = "1";

const meta = {
  argTypes: createArgTypes("sortOrder", SORT_ORDER_NAMES),
  args: {
    generateRandomNumber: createGenerator(SEED),
    loadGoogleAnalytics: () => null,
    trackEvent: () => null,
  },
  beforeEach: () => () => {
    clearAnalyticsChoice();
    clearStoredSortOrder();
  },
  component: Trainer,
  parameters: {
    layout: "fullscreen",
  },
  tags: ["autodocs"],
  title: "Trainer",
} satisfies Meta<typeof Trainer>;

export default meta;

const getButton = (canvasElement: HTMLElement, buttonText: string) =>
  within(canvasElement).getByRole("button", { name: buttonText });

const expectColumnHeaders = async (
  canvasElement: HTMLElement,
  columnHeaders: readonly string[],
) => {
  await waitFor(
    async () => {
      await expect(
        within(canvasElement).queryByText("Loading analysis..."),
      ).toBeNull();
    },
    { timeout: 10000 },
  );

  await Promise.all(
    columnHeaders.map(
      async (columnHeader) =>
        await expect(
          within(canvasElement).getByRole("columnheader", {
            name: columnHeader,
          }),
        ).toBeVisible(),
    ),
  );
};

export const AnalyticsAccepted = {
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const acceptButton = getButton(canvasElement, "Accept");

    await fireEvent.click(acceptButton);

    await expect(canvasElement).toHaveTextContent(
      "Thank you! Analytics cookies and card-free interaction measurements help us improve the site. For more details, please see our Privacy Policy.",
    );
  },
};

export const AnalyticsDisabled = {
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const declineButton = getButton(canvasElement, "Decline");

    await fireEvent.click(declineButton);

    await expect(canvasElement).toHaveTextContent(
      "Analytics is disabled. Nothing is sent to Google Analytics. You can find more information in our Privacy Policy.",
    );
  },
};

type StoryPlay = (args: { canvasElement: HTMLElement }) => Promise<void>;

// The choice has to be stored while the story renders, since the trainer reads it once on mount.
const createStoredChoiceStory = (storeChoice: () => void, play: StoryPlay) => ({
  play,
  render: ({
    generateRandomNumber,
    loadGoogleAnalytics,
    trackEvent,
  }: Parameters<typeof Trainer>[0]) => {
    storeChoice();

    return (
      <Trainer
        generateRandomNumber={generateRandomNumber}
        loadGoogleAnalytics={loadGoogleAnalytics}
        trackEvent={trackEvent}
      />
    );
  },
});

export const StoredConsentGiven = createStoredChoiceStory(
  () => storeAnalyticsChoice(true),
  async ({ canvasElement }) => {
    // When consent is already stored, only the persistent settings links are shown.
    // Wait for fade-in animation to complete before checking visibility
    await waitFor(
      async () => {
        await expect(
          within(canvasElement).getByText("Privacy Policy"),
        ).toBeVisible();
      },
      { timeout: 1000 },
    );

    await expect(
      within(canvasElement).queryByText("Thank you!"),
    ).not.toBeInTheDocument();
    await expect(
      within(canvasElement).getByRole("button", {
        name: "Analytics Settings",
      }),
    ).toBeVisible();
  },
);

// A browser that answered the policy in force before decision-quality collection existed is asked about the addition alone.
const seedConsentPredatingThePolicy = () => {
  localStorage.setItem(analyticsConsentKey, "true");
};

export const StoredConsentPredatingThePolicy = createStoredChoiceStory(
  seedConsentPredatingThePolicy,
  async ({ canvasElement }) => {
    await expect(canvasElement).toHaveTextContent("Analytics Consent Update");

    await fireEvent.click(getButton(canvasElement, "Decline"));

    await expect(canvasElement).not.toHaveTextContent(
      "Analytics Consent Update",
    );
    await expect(localStorage.getItem(analyticsConsentKey)).toBe("true");
  },
);

const grantedMeasurements = () =>
  localStorage.getItem(acceptedMeasurementsKey) ?? "";

// Accepting the update grants the measurement it asked about, without re-answering analytics itself.
export const StoredConsentAcceptingTheUpdate = createStoredChoiceStory(
  seedConsentPredatingThePolicy,
  async ({ canvasElement }) => {
    await fireEvent.click(getButton(canvasElement, "Accept"));

    await expect(grantedMeasurements()).toContain(DECISION_QUALITY_MEASUREMENT);
    await expect(canvasElement).not.toHaveTextContent(
      "Analytics Consent Update",
    );
  },
);

// A browser that declined the addition can still turn it on from Analytics Settings.
export const DecisionQualityAllowedFromSettings = createStoredChoiceStory(
  () => {
    localStorage.setItem(analyticsConsentKey, "true");
    localStorage.setItem(answeredPolicyVersionKey, PRIVACY_POLICY_VERSION);
    localStorage.setItem(declinedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);
  },
  async ({ canvasElement }) => {
    await fireEvent.click(getButton(canvasElement, "Analytics Settings"));
    await fireEvent.click(
      getButton(canvasElement, "Allow decision-quality measurements"),
    );

    await expect(grantedMeasurements()).toContain(DECISION_QUALITY_MEASUREMENT);
  },
);

export const DealNewHandReplacesCards = {
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const dealButton = getButton(canvasElement, "Deal");
    const initialHandText = canvasElement.textContent;

    await fireEvent.click(dealButton);

    await expect(canvasElement.textContent).not.toEqual(initialHandText);
  },
};

const expectAnalysisColumnHeaders = (canvasElement: HTMLElement) =>
  expectColumnHeaders(canvasElement, Object.values(SCORE_COLUMN_NAMES));
const clickFirstTwoCheckboxes = async (canvasElement: HTMLElement) => {
  const checkboxes = within(canvasElement).getAllByRole("checkbox");
  await fireEvent.click(checkboxes[0]!);
  await fireEvent.click(checkboxes[1]!);
};

export const DiscardShowsScoredPossibilities = {
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await clickFirstTwoCheckboxes(canvasElement);

    await expectAnalysisColumnHeaders(canvasElement);
  },
};

const playTrainerToggle =
  (toggleStarterDetails = false) =>
  async (context: { canvasElement: HTMLElement }) => {
    await DiscardShowsScoredPossibilities.play(context);
    await playToggle(context, { toggleStarterDetails });
  };

export const Expanded = {
  ...DiscardShowsScoredPossibilities,
  play: playTrainerToggle(),
};

export const DoubleExpanded = {
  ...DiscardShowsScoredPossibilities,
  play: playTrainerToggle(true),
};

const createPlay =
  (radioButtonValue: SortOrder) =>
  async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const radioButtons = within(canvasElement).getAllByRole("radio");
    const dealOrderRadioButton = radioButtons.find(
      (radioButton) =>
        radioButton.getAttribute("value") ===
        getSortOrderName(radioButtonValue),
    )!;
    const initialCanvasElementTextContent = canvasElement.textContent;

    await fireEvent.click(dealOrderRadioButton);

    await expect(canvasElement.textContent).not.toEqual(
      initialCanvasElementTextContent,
    );

    clearStoredSortOrder();
  };

export const SortHandInDealOrder = {
  play: createPlay(SortOrder.DealOrder),
};

export const SortHandInAscendingOrder = {
  play: createPlay(SortOrder.Ascending),
};

const SIX_OF_SPADES = createCard(Rank.SIX, Suit.SPADES);
const FIVE_OF_HEARTS = createCard(Rank.FIVE, Suit.HEARTS);

export const DeepLinkedAnalysisState = {
  args: {
    initialCards: [
      createCard(Rank.KING, Suit.HEARTS),
      createCard(Rank.QUEEN, Suit.SPADES),
      createCard(Rank.TEN, Suit.DIAMONDS),
      createCard(Rank.NINE, Suit.CLUBS),
      SIX_OF_SPADES,
      FIVE_OF_HEARTS,
    ],
    initialCribRole: CribRole.Pone,
    initialDiscards: [SIX_OF_SPADES, FIVE_OF_HEARTS],
    initialScoreSortKey: ScoredKeepDiscardSortKey.ExpectedHandPoints,
    initialSortOrder: SortOrder.DealOrder,
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await expect(within(canvasElement).getByText("Pone")).toBeVisible();

    await expectAnalysisColumnHeaders(canvasElement);

    const handHeader = within(canvasElement).getByRole("columnheader", {
      name: "Expected hand points",
    });

    await expect(handHeader).toHaveAttribute("aria-sort", "descending");
  },
};

export const SortAnalysisByPlayPoints = {
  play: async (context: { canvasElement: HTMLElement }) => {
    await DiscardShowsScoredPossibilities.play(context);
    const playHeaderButton = within(context.canvasElement).getByRole("button", {
      name: /^Play:/u,
    });

    await fireEvent.click(playHeaderButton);

    const playHeader = within(context.canvasElement).getByRole("columnheader", {
      name: "Expected pegging-point difference",
    });

    await expect(playHeader).toHaveAttribute("aria-sort", "descending");
  },
};

export const WithInitialCards = {
  args: {
    initialCards: [
      createCard(Rank.ACE, Suit.SPADES),
      createCard(Rank.TWO, Suit.HEARTS),
      createCard(Rank.THREE, Suit.DIAMONDS),
      createCard(Rank.FOUR, Suit.CLUBS),
      createCard(Rank.FIVE, Suit.SPADES),
      createCard(Rank.SIX, Suit.HEARTS),
    ],
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const handCardLabels = within(canvasElement)
      .getAllByRole("checkbox")
      .map((checkbox) => checkbox.closest("label")?.textContent);

    await expect(handCardLabels).toEqual(["6♥", "5♠", "4♣", "3♦", "2♥", "A♠"]);
  },
};

const createManualEntryPlay =
  (replacement?: readonly [string, string]) =>
  async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(getButton(canvasElement, "Enter cards"));
    if (replacement) {
      await fireEvent.click(
        canvas.getByRole("button", {
          name: replacement[0],
          pressed: true,
        }),
      );
      await fireEvent.click(
        canvas.getByRole("button", { name: replacement[1] }),
      );
    }
    await fireEvent.click(getButton(canvasElement, "Use hand"));

    await expect(
      canvas.queryByRole("heading", { name: "Enter cards" }),
    ).not.toBeInTheDocument();
  };

export const UnchangedManualEntryCloses = {
  args: WithInitialCards.args,
  play: createManualEntryPlay(),
};

export const ChangedManualEntryApplies = {
  args: WithInitialCards.args,
  play: createManualEntryPlay(["A♠", "A♣"]),
};

// Seeds a stored tally for the story and clears it afterwards; Storybook runs the returned teardown after play.
const seedStoredTally = (createTally: () => unknown) => () => {
  localStorage.setItem(discardTallyKey, JSON.stringify(createTally()));
  return () => localStorage.removeItem(discardTallyKey);
};

export const RecoverUnfinishedDecisions = {
  beforeEach: seedStoredTally(() => {
    const tally = mistakeFixtures.createSampleMistakeTally();
    return {
      ...tally,
      records: tally.records.map((record) => ({
        ...record,
        recordedAdmission: "pending",
      })),
    };
  }),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await waitFor(async () => {
      await expect(
        readTallyForDisplay().records.map((record) => record.recordedAdmission),
      ).toEqual([
        ...Array.from({ length: 3 }, () => ({
          basis: "exact-fallback-v1",
          eligible: true,
        })),
        { basis: "exact-v1", eligible: false },
      ]);
    });

    await fireEvent.click(getButton(canvasElement, "Practice queue"));

    await expect(
      within(canvasElement).getByRole("heading", { name: "Practice queue" }),
    ).toBeVisible();
  },
};

export const PracticeDrillFromMistakeQueue = {
  beforeEach: seedStoredTally(mistakeFixtures.createSampleMistakeTally),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await fireEvent.click(getButton(canvasElement, "Practice queue"));
    const canvas = within(canvasElement);
    await fireEvent.click(
      canvas.getAllByRole("button", { name: "Practice this" })[0]!,
    );

    await clickFirstTwoCheckboxes(canvasElement);
    await fireEvent.click(getButton(canvasElement, "Check discard"));

    await expect(
      await canvas.findByRole("button", { name: "Draw another" }),
    ).toBeVisible();

    const latest = readTallyForDisplay().practice.at(-1);

    await expect(latest).toMatchObject({
      attempts: 1,
      consecutiveSuccesses: 1,
    });
    await expect(latest).not.toHaveProperty("firstAttemptAt");

    await fireEvent.click(getButton(canvasElement, "Draw another"));

    await expect(canvas.getByLabelText("Practice drill")).toBeVisible();

    // Exit deals a fresh authentic hand: the panel goes away and normal play resumes.
    await fireEvent.click(getButton(canvasElement, "Exit drill"));

    await expect(canvas.queryByLabelText("Practice drill")).toBeNull();
    await expect(getButton(canvasElement, "Deal")).toBeVisible();
    await expect(
      canvas.getByText("Practice ended — fresh hand dealt."),
    ).toBeVisible();
  },
};

/*
 * Nothing on screen changes for this fixture, so the assertion is against
 * storage. That is a property of the fixture and not of the sweep: at the
 * record cap, dropping a stray takes `tally.records.length` back under
 * `MAX_RECORDS`, and `computeDiscardQualityTrend` reads that length without
 * excluding practice rows, so the trend dialog's cap notice can disappear.
 * A capped fixture would therefore have a visible effect worth asserting on
 * screen; this one does not. The write is forced by completing
 * a discard, because the sweep filters on read and persists at the next
 * write that lands.
 */
export const SweepsStrayDrillRowsOnWrite = {
  beforeEach: seedStoredTally(mistakeFixtures.createStraySweepTally),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    // Asserted before the write, or a fixture that never carried a stray would pass this story vacuously.
    await expect(localStorage.getItem(discardTallyKey)).toContain(
      STRAY_HAND_KEY,
    );

    await clickFirstTwoCheckboxes(canvasElement);
    await within(canvasElement).findByRole("table");

    const swept = localStorage.getItem(discardTallyKey) ?? "";

    await expect(swept).not.toContain(STRAY_HAND_KEY);
    await expect(swept).toContain(DRILLED_HAND_KEY);
  },
};

const REVISED_NOTE = "Your first discard counted. Changes now are practice.";

const clickHandCheckbox = (canvasElement: HTMLElement, index: number) =>
  fireEvent.click(within(canvasElement).getAllByRole("checkbox")[index]!);

const expectRevisedNoteVisibility = (
  canvasElement: HTMLElement,
  visible: boolean,
) =>
  expect(within(canvasElement).queryByText(REVISED_NOTE) !== null).toBe(
    visible,
  );

export const ReviseCountedDiscardNote = {
  beforeEach: () => {
    clearDiscardTally();
    return clearDiscardTally;
  },
  play: async (context: { canvasElement: HTMLElement }) => {
    const { canvasElement } = context;
    await DiscardShowsScoredPossibilities.play(context);
    await expectRevisedNoteVisibility(canvasElement, false);
    await clickHandCheckbox(canvasElement, 0);
    await expectRevisedNoteVisibility(canvasElement, true);
    await clickHandCheckbox(canvasElement, 2);
    await expectAnalysisColumnHeaders(canvasElement);
    await expectRevisedNoteVisibility(canvasElement, true);
    await fireEvent.click(getButton(canvasElement, "Deal"));
    await expectRevisedNoteVisibility(canvasElement, false);
  },
};
