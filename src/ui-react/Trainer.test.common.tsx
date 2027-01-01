import * as cribLoader from "../game/expectedCribPointsTableLoader";
import {
  type ByRoleMatcher,
  type ByRoleOptions,
  type RenderResult,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Trainer, type TrainerProps } from "./Trainer";
import {
  type TrainerEventName,
  trackEvent as sendTrainerEvent,
} from "../ui/trackEvent";
import {
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { expect, jest } from "@jest/globals";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import {
  validCribDocument,
  validPlayDocument,
} from "../game/uncertaintySidecar.test.common";
import { CARDS_PER_DEALT_HAND } from "../game/facts";
import { type ExpectedCribPointsTable } from "../game/expectedCribPoints";
import { type ExpectedPlayPointsTable } from "../game/expectedPlayPoints";
import { TrainerEntry } from "./TrainerEntry";
import { clearDiscardTally } from "../ui/discardTally";
import expectedCribPointsTableData from "../game/expectedCribPointsTable.json";
import expectedPlayPointsTableData from "../game/expectedPlayPointsTable.json";
import { getInitialProps } from "../ui/getInitialProps";
import { setCribUncertaintySync } from "../game/cribUncertaintyLoader";
import { setTableSync as setPlayTableSync } from "../game/expectedPlayPointsTableLoader";
import { setPlayUncertaintySync } from "../game/playUncertaintyLoader";

export const mathRandom = Math.random;

export async function withPlayFlag<Result>(
  check: () => Promise<Result>,
  search = "?seed=check&play=1",
) {
  window.history.replaceState(null, "", search);
  const random = jest.spyOn(Math, "random").mockReturnValue(0);
  try {
    return await check();
  } finally {
    random.mockRestore();
    window.history.replaceState(null, "", "/");
  }
}

export const eventPayloads = (eventName: string) =>
  (window.dataLayer ?? [])
    .map((entry) => Array.from(entry as ArrayLike<unknown>))
    .filter(([, name]) => name === eventName)
    .map(([, , payload]) => payload);

export const selectFirstTwoCards = () => {
  screen
    .getAllByRole("checkbox")
    .slice(0, 2)
    .forEach((card) => {
      fireEvent.click(card);
    });
};

const CARD_DRAW_RANDOM_VALUE = 0;
export const DEALER_RANDOM_VALUE = 0.49;
export const PONE_RANDOM_VALUE = 0.5;

/*
 * Analysis renders only with both tables loaded, and only a rendered analysis
 * ends first-instinct status. Both uncertainty sidecars are seeded too, with
 * the reader's own minimal fixtures rather than the shipped documents: no
 * Trainer case asserts a figure, and a synchronous seed keeps the deferred
 * loads from updating state after each test body has finished.
 */
export const setAnalysisTables = () => {
  cribLoader.setTableSync(
    expectedCribPointsTableData as unknown as ExpectedCribPointsTable,
  );
  setPlayTableSync(
    expectedPlayPointsTableData as unknown as ExpectedPlayPointsTable,
  );
  setCribUncertaintySync(validCribDocument());
  setPlayUncertaintySync(validPlayDocument());
};

export async function withHeldCribTable<Result>(
  interact: () => Promise<void> | void,
  readResult: () => Promise<Result>,
) {
  const held: { release?: () => void } = {};
  const heldCribTable = new Promise<ExpectedCribPointsTable>((resolve) => {
    held.release = () => {
      resolve(
        expectedCribPointsTableData as unknown as ExpectedCribPointsTable,
      );
    };
  });
  const spy = jest
    .spyOn(cribLoader, "loadTable")
    .mockReturnValue(heldCribTable);
  try {
    cribLoader.setTableSync(null);
    await interact();
    held.release?.();
    return await readResult();
  } finally {
    spy.mockRestore();
    setAnalysisTables();
  }
}

export const renderTrainerWithGenerator = (
  generateRandomNumber: () => number,
  trackEvent: TrainerProps["trackEvent"] = jest.fn(),
): RenderResult => {
  setAnalysisTables();

  return render(
    <Trainer
      generateRandomNumber={generateRandomNumber}
      loadGoogleAnalytics={jest.fn()}
      trackEvent={trackEvent}
    />,
  );
};

export const renderTrainer = (): RenderResult =>
  renderTrainerWithGenerator(mathRandom);

type InitialTrainerProps = Partial<
  Pick<
    TrainerProps,
    | "initialAnalysisOrder"
    | "generateRandomNumber"
    | "initialCards"
    | "initialCribRole"
    | "initialDiscards"
    | "initialOwnHandId"
    | "initialScoreSortKey"
    | "initialSortOrder"
    | "isSeededSession"
    | "loadGoogleAnalytics"
    | "trackEvent"
  >
>;

export const renderTrainerWithInitialProps = ({
  initialAnalysisOrder = null,
  generateRandomNumber = mathRandom,
  initialCards = null,
  initialCribRole = null,
  initialDiscards,
  initialOwnHandId = null,
  initialScoreSortKey = null,
  initialSortOrder = null,
  isSeededSession = false,
  loadGoogleAnalytics = jest.fn(),
  trackEvent = jest.fn(),
}: InitialTrainerProps): RenderResult =>
  render(
    <TrainerEntry
      generateRandomNumber={generateRandomNumber}
      initialAnalysisOrder={initialAnalysisOrder}
      initialCards={initialCards}
      initialCribRole={initialCribRole}
      initialDiscards={initialDiscards ?? null}
      initialOwnHandId={initialOwnHandId}
      initialScoreSortKey={initialScoreSortKey}
      initialSortOrder={initialSortOrder}
      isSeededSession={isSeededSession}
      loadGoogleAnalytics={loadGoogleAnalytics}
      trackEvent={trackEvent}
    />,
  );

export const clickBackToTrainer = () =>
  fireEvent.click(
    screen.getByRole("button", { name: "Back to discard trainer" }),
  );

export const returnFromPlayAfter = (
  waitForReady: () => Promise<void>,
): Promise<HTMLElement> =>
  withPlayFlag(async () => {
    renderTrainerWithInitialProps({ isSeededSession: true });
    await waitForReady();
    clickBackToTrainer();
    return screen.getByRole("heading", { name: "Cribbage Trainer" });
  }, "?play=1");

export const createSequenceGenerator = (values: number[]) =>
  jest.fn(() => values.shift() ?? 0);

const repeatedRandomValues = (value: number): number[] =>
  Array.from({ length: CARDS_PER_DEALT_HAND }, () => value);

export const createRoleRandomValues = (roleValues: readonly number[]) =>
  roleValues.flatMap((roleValue) => [
    ...repeatedRandomValues(CARD_DRAW_RANDOM_VALUE),
    roleValue,
  ]);

export const renderTrainerShowingDealerRole = (): RenderResult =>
  renderTrainerWithGenerator(
    createSequenceGenerator(createRoleRandomValues([DEALER_RANDOM_VALUE])),
  );

export const calculationsHeaderName = "Expected hand points";

// A fresh page with the tables loaded and an empty tally, so a spec reads only the decisions it makes.
export const startTrainerWithEmptyTally = (props: InitialTrainerProps) => {
  window.history.replaceState(null, "", "/");
  setAnalysisTables();
  clearDiscardTally();
  const user = userEvent.setup();
  const view = renderTrainerWithInitialProps(props);
  return { user, view };
};

export const clickIndices = (
  getAllByRole: (role: ByRoleMatcher, options?: ByRoleOptions) => HTMLElement[],
  indices: number[],
  user: UserEvent,
) =>
  indices.reduce(
    (previousClick, index) =>
      previousClick.then(() => user.click(getAllByRole("checkbox")[index]!)),
    Promise.resolve(),
  );

const isRoleLabelVisible = (roleName: string, roleContext: string) =>
  Boolean(screen.queryByText(roleName)) &&
  Boolean(screen.queryByText(roleContext));

export const expectDealerRoleVisible = () => {
  expect(isRoleLabelVisible("Dealer", "your crib")).toBe(true);
};

export const expectPoneRoleVisible = () => {
  expect(isRoleLabelVisible("Pone", "opponent crib")).toBe(true);
};

export const clickDeal = (user: UserEvent) =>
  user.click(screen.getByRole("button", { name: "Deal" }));

export const clickTrainerButton = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

export const getHandText = (container: HTMLElement) =>
  container.querySelector("ul")!.textContent;

export const SIX_HEARTS_HAND = "AH,2H,3H,4H,5H,6H";

export const SIX_SPADES_HAND = "AS,2S,3S,4S,5S,6S";

export const startTelemetryCapture = (consent: boolean | null) => {
  window.history.replaceState(null, "", "/");
  clearAnalyticsChoice();
  if (consent !== null) {
    storeAnalyticsChoice(consent);
  }
  return jest.fn<TrainerProps["trackEvent"]>();
};

export type TelemetryCapture = ReturnType<typeof startTelemetryCapture>;

// Filtered by name rather than taken from the end of the calls, because a rendered analysis reports its decision quality after the exposure that revealed it.
export const eventCalls = (
  trackEvent: TelemetryCapture,
  eventName: TrainerEventName,
) => trackEvent.mock.calls.filter(([, name]) => name === eventName);

export const lastEventParams = (
  trackEvent: TelemetryCapture,
  eventName: TrainerEventName,
) => eventCalls(trackEvent, eventName).at(-1)?.[2];

export const completeDiscardsAndWait = async (
  getAllByRole: (role: ByRoleMatcher, options?: ByRoleOptions) => HTMLElement[],
  user: UserEvent,
) => {
  const checkboxes = getAllByRole("checkbox");
  await user.click(checkboxes[0]!);
  await user.click(checkboxes[1]!);
  await waitFor(() => {
    expect(screen.getByRole("status").textContent).not.toBe("");
  });
};

const throwingStorageSpy =
  (method: "getItem" | "removeItem") => (keyToThrow: string) =>
    jest.spyOn(Storage.prototype, method).mockImplementation((key) => {
      if (key === keyToThrow) throw new Error("Access denied");
      return null;
    });

export const mockThrowingStorage = throwingStorageSpy("getItem");

export const mockThrowingRemoval = throwingStorageSpy("removeItem");

export const lastDiscardScorePayload = (): unknown =>
  window.dataLayer
    ?.map((entry) => Array.from(entry as ArrayLike<unknown>))
    .findLast(([, name]) => name === "discard_scored")
    ?.at(2);

export const renderCurrentTrainerWithTelemetry = () =>
  renderTrainerWithInitialProps({
    ...getInitialProps(window.location.search),
    trackEvent: sendTrainerEvent,
  });

export const writeInSameOriginFrame = async (key: string, value: string) => {
  const frame = document.createElement("iframe");
  document.body.append(frame);
  try {
    const withdrawal = new Promise<void>((resolve) => {
      window.addEventListener("storage", () => resolve(), { once: true });
    });
    frame.contentWindow!.localStorage.setItem(key, value);
    await withdrawal;
  } finally {
    frame.remove();
  }
};

export const sortPayloads = () => eventPayloads("analysis_sorted");

export const sortButton = (name: RegExp) =>
  screen.getByRole("button", { name });

export const sortHeader = (name: RegExp) => sortButton(name).parentElement;

export const tapHand = (user: UserEvent) => user.click(sortButton(/^Hand:/u));

export const tapCrib = async (user: UserEvent) => {
  const crib = sortButton(/^Crib:/u);
  await user.click(crib);
  return [crib.parentElement?.getAttribute("aria-sort"), sortPayloads().length];
};

export const dealNonce = (payload: unknown) =>
  (payload as { readonly deal_nonce: string }).deal_nonce;

export const disableAnalyticsFromSettings = async (
  onReload: () => void = () => null,
) => {
  // The reload after withdrawal is not implemented in jsdom, which logs it.
  const consoleErrorSpy = jest
    .spyOn(console, "error")
    .mockImplementation(onReload);
  const user = userEvent.setup();
  const renderResult = renderTrainer();

  await user.click(renderResult.getByText("Analytics Settings"));
  await user.click(
    renderResult.getByRole("button", { name: "Disable analytics" }),
  );
  const reportedErrors = String(consoleErrorSpy.mock.calls);
  consoleErrorSpy.mockRestore();
  return reportedErrors;
};

// Every text a live region goes on to hold, as a screen reader would meet them.
export const recordTexts = (region: Element) => {
  const texts: string[] = [];
  new MutationObserver(() => {
    texts.push(region.textContent ?? "");
  }).observe(region, { characterData: true, childList: true, subtree: true });
  return texts;
};
