import "@testing-library/jest-dom";
/* jscpd:ignore-start */
import {
  ANALYSIS_SORT_MEASUREMENT,
  DECISION_QUALITY_MEASUREMENT,
  DISCARD_SORT_ORDER_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  storeMeasurementAccepted,
} from "../ui/analyticsConsent";
import {
  acceptFullPolicy,
  answerUpdate,
  completeDiscard,
  lastScore,
  prepareTelemetry,
  startWithDecisionQuality,
} from "./TrainerSortOrderTelemetry.test.common";
import {
  clickDeal,
  dealNonce,
  eventPayloads,
  renderCurrentTrainerWithTelemetry,
  sortButton,
  sortHeader,
  sortPayloads,
  tapCrib,
  tapHand,
  writeInSameOriginFrame,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Stand in for the batch release while exercising the real consent stores and sender.
jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => ({ PRIVACY_POLICY_VERSION: "9999-12-31" }),
);
/* jscpd:ignore-end */

const completeLink =
  "?hand=AD,10C,5D,9H,KC,AS&role=dealer&discard=AD,AS&analysis-sort=hand&analysis-order=ascending";

const renderAtPlannedPolicy = (answer: () => unknown) => {
  prepareTelemetry(answer);
  window.history.replaceState(null, "", completeLink);
  return { user: userEvent.setup(), view: renderCurrentTrainerWithTelemetry() };
};

describe("analysis sort telemetry at the planned policy version", () => {
  it("sends the resulting column and direction once per tap and stays silent on restore", async () => {
    const { user } = renderAtPlannedPolicy(answerUpdate(true));

    expect(sortHeader(/^Hand:/u)).toHaveAttribute("aria-sort", "ascending");
    expect(sortPayloads()).toStrictEqual([]);

    const handStart = eventPayloads("hand_started").at(0) as {
      readonly deal_nonce: string;
    };

    await tapHand(user);
    await tapHand(user);
    await user.click(sortButton(/^Crib:/u));
    await user.click(sortButton(/^H\+C:/u));
    await user.click(sortButton(/^Play:/u));
    await user.click(sortButton(/^Net:/u));

    window.history.back();
    await waitFor(() =>
      expect(sortHeader(/^Play:/u)).toHaveAttribute("aria-sort", "descending"),
    );
    window.history.forward();
    await waitFor(() =>
      expect(sortHeader(/^Net:/u)).toHaveAttribute("aria-sort", "descending"),
    );

    expect(sortPayloads()).toStrictEqual(
      [
        ["hand", "descending"],
        ["hand", "ascending"],
        ["crib", "descending"],
        ["show", "descending"],
        ["play", "descending"],
        ["net", "descending"],
      ].map(([analysisSort, analysisOrder]) => ({
        analysis_order: analysisOrder,
        analysis_sort: analysisSort,
        deal_nonce: handStart.deal_nonce,
      })),
    );
  });

  it("attributes a sort to the hand it was tapped on", async () => {
    const { user, view } = renderAtPlannedPolicy(acceptFullPolicy);
    await clickDeal(user);
    completeDiscard(view);
    await screen.findByRole("table", {}, { timeout: 8000 });
    await tapHand(user);

    expect(sortPayloads().map(dealNonce)).toStrictEqual(
      eventPayloads("hand_started").slice(-1).map(dealNonce),
    );
  });

  it("restores the sort on reload and measures only the next tap", async () => {
    const { user, view } = renderAtPlannedPolicy(answerUpdate(true));
    await tapHand(user);

    view.unmount();
    renderCurrentTrainerWithTelemetry();

    expect(sortHeader(/^Hand:/u)).toHaveAttribute("aria-sort", "descending");
    expect(sortPayloads()).toHaveLength(1);

    await tapHand(user);

    expect(sortPayloads()).toHaveLength(2);
    expect(sortPayloads().at(-1)).toMatchObject({
      analysis_order: "ascending",
      analysis_sort: "hand",
    });
  });

  it.each([
    { grant: "analytics", key: analyticsConsentKey, value: "false" },
    {
      grant: "analysis sort",
      key: acceptedMeasurementsKey,
      value: DECISION_QUALITY_MEASUREMENT,
    },
  ])(
    "keeps sorting without queuing events when another tab withdraws $grant",
    async ({ key, value }) => {
      const { user } = renderAtPlannedPolicy(answerUpdate(true));
      await tapHand(user);

      expect(sortPayloads()).toHaveLength(1);

      await writeInSameOriginFrame(key, value);

      await expect(tapCrib(user)).resolves.toStrictEqual(["descending", 1]);
    },
  );

  it("does not use another tab's grant before this document receives consent", async () => {
    const { user } = renderAtPlannedPolicy(answerUpdate(false));
    await writeInSameOriginFrame(
      acceptedMeasurementsKey,
      [DECISION_QUALITY_MEASUREMENT, ANALYSIS_SORT_MEASUREMENT].join(","),
    );

    await expect(tapCrib(user)).resolves.toStrictEqual(["descending", 0]);
  });

  it("still sorts and reports decision quality after the addition is declined", async () => {
    const { user } = renderAtPlannedPolicy(answerUpdate(false));
    const [direction, events] = await tapCrib(user);

    expect({ direction, events, scored: lastScore() }).toMatchObject({
      direction: "descending",
      events: 0,
      scored: { schema_version: 1 },
    });
  });

  it.each([
    { measurement: ANALYSIS_SORT_MEASUREMENT, sentCount: 1 },
    { measurement: DISCARD_SORT_ORDER_MEASUREMENT, sentCount: 0 },
  ])(
    "checks the independent analysis sort grant when only $measurement is added",
    async ({ measurement, sentCount }) => {
      const { user } = renderAtPlannedPolicy(() => {
        answerUpdate(false)();
        storeMeasurementAccepted(measurement);
      });

      await expect(tapCrib(user)).resolves.toStrictEqual([
        "descending",
        sentCount,
      ]);
    },
  );

  it("uses the live sort grant without replaying taps or requiring a quality grant", async () => {
    const { user } = renderAtPlannedPolicy(() => {
      startWithDecisionQuality();
      localStorage.removeItem(acceptedMeasurementsKey);
    });

    await user.click(sortButton(/^Crib:/u));
    await user.click(screen.getByRole("button", { name: "Accept" }));

    expect(sortPayloads()).toStrictEqual([]);

    await user.click(sortButton(/^Crib:/u));

    expect(eventPayloads("discard_scored")).toStrictEqual([]);
    expect(sortPayloads()).toStrictEqual([
      {
        analysis_order: "ascending",
        analysis_sort: "crib",
        deal_nonce: expect.any(String),
      },
    ]);
  });
});
