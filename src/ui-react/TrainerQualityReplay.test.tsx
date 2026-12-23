import {
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import { type RenderResult, act, fireEvent } from "@testing-library/react";
import {
  SIX_HEARTS_HAND,
  clickTrainerButton,
  eventPayloads,
  renderCurrentTrainerWithTelemetry,
  setAnalysisTables,
} from "./Trainer.test.common";
import { describe, expect, it } from "@jest/globals";
import { completeDiscard } from "./TrainerSortOrderTelemetry.test.common";

const HISTORY_SETTLE_MS = 200;

const openSeededLink = () => {
  setAnalysisTables();
  window.history.replaceState(null, "", `?hand=${SIX_HEARTS_HAND}&role=dealer`);
  return renderCurrentTrainerWithTelemetry();
};

const discardBeforeAnsweringThenAccept = () => {
  clearAnalyticsChoice();
  const view = openSeededLink();
  completeDiscard(view);
  clickTrainerButton(/^Accept$/u);
  return view;
};

const goBack = () =>
  act(async () => {
    window.history.back();
    await new Promise((resolve) => {
      setTimeout(resolve, HISTORY_SETTLE_MS);
    });
  });

const leave = (view: RenderResult) => {
  view.unmount();
};

const leaveFromOlderEntry = (view: RenderResult) => {
  view.unmount();
  window.history.replaceState(
    { handScope: { generatedFromSeed: false, handId: "older-hand" } },
    "",
  );
};

const leaveFromEntryOfAnOldBuild = (view: RenderResult) => {
  view.unmount();
  window.history.replaceState({ previousUrl: "/" }, "");
};

const reload = () => {
  window.dataLayer = [];
  renderCurrentTrainerWithTelemetry();
};

const returnByBack = async (view: RenderResult) => {
  view
    .getAllByRole("checkbox")
    .slice(0, 2)
    .forEach((box) => fireEvent.click(box));
  window.dataLayer = [];
  await goBack();
};

const afterReload =
  (depart: (view: RenderResult) => void) => (view: RenderResult) => {
    depart(view);
    reload();
    return Promise.resolve();
  };

const discardWithQualityDeclinedThenGrant = () => {
  clearAnalyticsChoice();
  storeAnalyticsChoice(true);
  const everything = localStorage.getItem(acceptedMeasurementsKey) as string;
  localStorage.setItem(
    acceptedMeasurementsKey,
    everything.replace(DECISION_QUALITY_MEASUREMENT, "none"),
  );
  const view = openSeededLink();
  completeDiscard(view);
  localStorage.setItem(acceptedMeasurementsKey, everything);
  return view;
};

describe("a discard finished before points lost were permitted", () => {
  const unanswered = discardBeforeAnsweringThenAccept;

  it.each([
    { name: "after a reload", revisit: afterReload(leave), start: unanswered },
    {
      name: "from an entry that never recorded the permission",
      revisit: afterReload(leaveFromOlderEntry),
      start: unanswered,
    },
    {
      name: "from an entry that names no hand",
      revisit: afterReload(leaveFromEntryOfAnOldBuild),
      start: unanswered,
    },
    {
      name: "after going back to it",
      revisit: returnByBack,
      start: unanswered,
    },
    {
      name: "after only discard quality was granted",
      revisit: afterReload(leave),
      start: discardWithQualityDeclinedThenGrant,
    },
  ])("is not scored $name", async ({ revisit, start }) => {
    await revisit(start());

    expect(eventPayloads("analysis_shown")).toHaveLength(1);
    expect(eventPayloads("discard_scored")).toStrictEqual([]);
  });
});
