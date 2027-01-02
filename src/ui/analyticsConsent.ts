import {
  ANALYTICS_RELEASE_DATE,
  PLAY_RELEASE_DATE,
  consentCopy,
} from "./analyticsRelease";
import { PRIVACY_POLICY_VERSION } from "./privacyPolicyVersion";

export { PRIVACY_POLICY_VERSION };

export const ANALYSIS_SORT_MEASUREMENT = "analysisSort";
export const DECISION_QUALITY_MEASUREMENT = "decisionQuality";
export const DECISION_TIME_MEASUREMENT = "decisionTime";
export const DISCARD_CARDS_MEASUREMENT = "discardCards";
export const DISCARD_SORT_ORDER_MEASUREMENT = "discardSortOrder";
export const PLAY_EVENTS_MEASUREMENT = "playEvents";
export const TRAINING_MEASUREMENT = "training";

/*
 * Every measurement disclosed on its own, with the policy version that
 * introduced it. The invariant these exist to keep: a grant is recorded only
 * for a measurement the interaction actually disclosed. Deriving the gates
 * from one accepted version instead cannot represent selective answers — the
 * next additive update would revoke a measurement accepted earlier, or grant
 * one declined earlier, depending on which way the comparison ran.
 */
export const gatedMeasurements = [
  { introducedIn: "2026-08-22", name: DECISION_QUALITY_MEASUREMENT },
  {
    introducedIn: ANALYTICS_RELEASE_DATE,
    name: DISCARD_SORT_ORDER_MEASUREMENT,
  },
  { introducedIn: ANALYTICS_RELEASE_DATE, name: ANALYSIS_SORT_MEASUREMENT },
  { introducedIn: ANALYTICS_RELEASE_DATE, name: TRAINING_MEASUREMENT },
  { introducedIn: "9999-12-31", name: DECISION_TIME_MEASUREMENT },
  { introducedIn: PLAY_RELEASE_DATE, name: PLAY_EVENTS_MEASUREMENT },
  { introducedIn: "9999-12-31", name: DISCARD_CARDS_MEASUREMENT },
] as const;

// Granted only by name, so neither accepting analytics nor accepting a policy update ever sends cards.
const separateOptIns = new Set<string>([DISCARD_CARDS_MEASUREMENT]);

const disclosedMeasurements = gatedMeasurements.filter(
  ({ introducedIn }) => introducedIn <= PRIVACY_POLICY_VERSION,
);

const disclosedMeasurementNames = new Set<string>(
  disclosedMeasurements.map(({ name }) => name),
);

export const analyticsConsentKey = "analyticsConsent-2026-07-23";
const legacyAnalyticsConsentKey = "analyticsConsent";
export const acceptedMeasurementsKey = "analyticsAcceptedMeasurements";
export const declinedMeasurementsKey = "analyticsDeclinedMeasurements";
export const answeredPolicyVersionKey = "analyticsPolicyAnswered";

let withdrawalInMemory = false;

export interface AnalyticsChoice {
  readonly analysisSortConsented: boolean;
  // Consent to analytics itself, which every event from #250 follows.
  readonly consented: boolean | null;
  readonly decisionQualityConsented: boolean;
  readonly decisionTimeConsented: boolean;
  readonly discardCardsConsented: boolean;
  readonly discardSortOrderConsented: boolean;
  /*
   * True only when analytics is on under an answer given to an earlier
   * policy, which is the one case with something to ask about. An unanswered
   * browser is asked the whole question instead, and a browser that declined
   * analytics is asked nothing: the addition lives inside analytics, which is
   * already off, so there is nothing to disclose and nothing to collect — and
   * an Accept here would silently turn analytics itself back on.
   */
  readonly needsPolicyUpdateChoice: boolean;
  readonly playEventsConsented: boolean;
  // The version this tab's prompt was raised against. Present only while the prompt is owed.
  readonly answeredPolicyVersion?: string;
  readonly trainingConsented: boolean;
}

const isStorageBlocked = () => {
  try {
    localStorage.getItem(analyticsConsentKey);
    return false;
  } catch {
    return true;
  }
};

const readConsent = (): boolean | null => {
  if (withdrawalInMemory) {
    return false;
  }
  try {
    localStorage.removeItem(legacyAnalyticsConsentKey);
    const storedConsent = localStorage.getItem(analyticsConsentKey);
    if (storedConsent === "true") {
      return true;
    }
    if (storedConsent === "false") {
      return false;
    }
    localStorage.removeItem(analyticsConsentKey);
    return null;
  } catch {
    // The browser blocks storage and no answer could be kept, so analytics is off with nothing to ask.
    return false;
  }
};

const readMeasurements = (key: string): readonly string[] =>
  (localStorage.getItem(key) ?? "").split(",").filter(Boolean);

const writeMeasurements = (key: string, names: readonly string[]) => {
  localStorage.setItem(key, [...new Set(names)].join(","));
};

// A measurement moves between the two lists rather than appearing in both, so the latest answer about it is the one that counts.
const recordMeasurementChoices = (
  accepted: readonly string[],
  declined: readonly string[],
) => {
  writeMeasurements(acceptedMeasurementsKey, [
    ...readMeasurements(acceptedMeasurementsKey).filter(
      (name) => !declined.includes(name),
    ),
    ...accepted,
  ]);
  writeMeasurements(declinedMeasurementsKey, [
    ...readMeasurements(declinedMeasurementsKey).filter(
      (name) => !accepted.includes(name),
    ),
    ...declined,
  ]);
};

const addedSince = (answeredVersion: string) =>
  disclosedMeasurements
    .filter(({ introducedIn }) => introducedIn > answeredVersion)
    .map(({ name }): string => name);

const readAnsweredVersion = () => {
  const version = localStorage.getItem(answeredPolicyVersionKey) ?? "";
  // A preview shares production storage, but its placeholder sorts after the real release.
  return version >= "9999-12-30" && version > PRIVACY_POLICY_VERSION
    ? "2026-08-22"
    : version;
};

// An older build can leave newer grants in storage without an answer to their disclosure.
const readGrantedMeasurements = (consented: boolean | null) => {
  if (consented !== true) {
    return [];
  }
  const unanswered = addedSince(readAnsweredVersion());
  return readMeasurements(acceptedMeasurementsKey).filter(
    (name) => disclosedMeasurementNames.has(name) && !unanswered.includes(name),
  );
};

// Any bulk answer keeps a separate opt-in only if it is in effect now, so a grant that lapsed in storage never comes back unasked.
const forgetSeparateOptInsExcept = (inEffect: readonly string[]) => {
  const accepted = readMeasurements(acceptedMeasurementsKey);
  const kept = accepted.filter(
    (name) => !separateOptIns.has(name) || inEffect.includes(name),
  );
  if (kept.length < accepted.length) {
    writeMeasurements(acceptedMeasurementsKey, kept);
  }
};

// The withdrawal is already saved, and a failure here must not keep the page from acting on it.
const forgetSeparateOptInsAfterWithdrawal = () => {
  try {
    forgetSeparateOptInsExcept([]);
  } catch {
    // The next grant clears these again, because it starts from a withdrawn answer.
  }
};

export const readAnalyticsChoice = (): AnalyticsChoice => {
  const consented = readConsent();
  const accepted = readGrantedMeasurements(consented);
  // Read only for an accepted browser, so no other answer depends on this key.
  const answeredPolicyVersion =
    consented === true ? readAnsweredVersion() : PRIVACY_POLICY_VERSION;
  const needsPolicyUpdateChoice =
    answeredPolicyVersion !== PRIVACY_POLICY_VERSION;
  return {
    ...(needsPolicyUpdateChoice ? { answeredPolicyVersion } : {}),
    analysisSortConsented: accepted.includes(ANALYSIS_SORT_MEASUREMENT),
    consented,
    decisionQualityConsented: accepted.includes(DECISION_QUALITY_MEASUREMENT),
    decisionTimeConsented: accepted.includes(DECISION_TIME_MEASUREMENT),
    discardCardsConsented: accepted.includes(DISCARD_CARDS_MEASUREMENT),
    discardSortOrderConsented: accepted.includes(
      DISCARD_SORT_ORDER_MEASUREMENT,
    ),
    needsPolicyUpdateChoice,
    playEventsConsented: accepted.includes(PLAY_EVENTS_MEASUREMENT),
    trainingConsented: accepted.includes(TRAINING_MEASUREMENT),
  };
};

// Reload decisions use the shared value even when this document has withdrawn in memory.
export const hasPersistedAnalyticsConsent = (consented = true) => {
  try {
    return localStorage.getItem(analyticsConsentKey) === String(consented);
  } catch {
    return false;
  }
};

// A local withdrawal also blocks senders still holding a choice from an earlier render.
export const hasStoredAnalyticsConsent = () =>
  !withdrawalInMemory && hasPersistedAnalyticsConsent();

const isCurrentlyGranted = (measurement: string) => {
  try {
    return readGrantedMeasurements(hasStoredAnalyticsConsent()).includes(
      measurement,
    );
  } catch {
    return false;
  }
};

export const hasCurrentAnalysisSortConsent = (choice: AnalyticsChoice) =>
  choice.analysisSortConsented && isCurrentlyGranted(ANALYSIS_SORT_MEASUREMENT);

export const hasCurrentDiscardSortOrderConsent = (choice: AnalyticsChoice) =>
  choice.discardSortOrderConsented &&
  isCurrentlyGranted(DISCARD_SORT_ORDER_MEASUREMENT);

export const hasCurrentDecisionTimeConsent = (choice: AnalyticsChoice) =>
  choice.decisionTimeConsented && isCurrentlyGranted(DECISION_TIME_MEASUREMENT);

export const hasCurrentDiscardCardsConsent = (choice: AnalyticsChoice) =>
  choice.discardCardsConsented && isCurrentlyGranted(DISCARD_CARDS_MEASUREMENT);

export const isQualityGranted = (choice: AnalyticsChoice) =>
  choice.decisionQualityConsented &&
  isCurrentlyGranted(DECISION_QUALITY_MEASUREMENT);

// Storage alone, because another tab's grant reaches this document's cached choice only after a reload or an answer here.
export const readDecisionTimeConsent = () =>
  isCurrentlyGranted(DECISION_TIME_MEASUREMENT);

export const readPlayEventsConsent = () =>
  isCurrentlyGranted(PLAY_EVENTS_MEASUREMENT);

export const hasStoredTrainingConsent = (): boolean =>
  isCurrentlyGranted(TRAINING_MEASUREMENT);

export const hasCurrentTrainingConsent = (choice: AnalyticsChoice): boolean =>
  choice.trainingConsented && hasStoredTrainingConsent();

export const storeAnalyticsChoice = (consented: boolean): AnalyticsChoice => {
  // Only a grant is skipped: a withdrawal that cannot be saved has to throw rather than look saved.
  if (consented && isStorageBlocked()) {
    return readAnalyticsChoice();
  }
  // A grant clears lapsed opt-ins first, so a failed clear grants nothing.
  if (consented) {
    forgetSeparateOptInsExcept(readGrantedMeasurements(readConsent()));
  }
  localStorage.setItem(analyticsConsentKey, JSON.stringify(consented));
  // A saved denial needs no policy version. A second write could fail after the denial is already durable.
  if (consented) {
    localStorage.setItem(answeredPolicyVersionKey, PRIVACY_POLICY_VERSION);
    /*
     * Turning analytics on accepts what this policy describes, except a
     * measurement the user has already declined on its own: that answer
     * stands until they revisit it in Analytics Settings, so toggling
     * analytics off and on cannot quietly undo it.
     */
    const declined = readMeasurements(declinedMeasurementsKey);
    recordMeasurementChoices(
      [...disclosedMeasurementNames].filter(
        (name) => !declined.includes(name) && !separateOptIns.has(name),
      ),
      [],
    );
    withdrawalInMemory = false;
  } else {
    forgetSeparateOptInsAfterWithdrawal();
  }
  return readAnalyticsChoice();
};

export const withdrawAnalyticsConsent = () => {
  try {
    return { choice: storeAnalyticsChoice(false), result: "saved" } as const;
  } catch {
    withdrawalInMemory = true;
    try {
      // Deleting the old grant needs no extra quota and notifies other tabs.
      localStorage.removeItem(analyticsConsentKey);
      return { choice: readAnalyticsChoice(), result: "removed" } as const;
    } catch {
      return { choice: readAnalyticsChoice(), result: "in-memory" } as const;
    }
  }
};

/*
 * Answering the update answers what this policy version added, and nothing
 * else: analytics consent given under an earlier one keeps its own value, and
 * so does every measurement disclosed by an earlier policy.
 */
export const storePolicyUpdateChoice = (
  accepted: boolean,
  shown?: AnalyticsChoice,
): AnalyticsChoice => {
  // Another tab may have cleared consent or turned analytics off since this prompt was raised.
  const consented = readConsent();
  if (consented === null) {
    return readAnalyticsChoice();
  }
  const previouslyAnswered =
    shown?.answeredPolicyVersion ?? readAnsweredVersion();
  /*
   * The caller passes the choice its prompt was raised from, because another tab
   * may have answered since, and this Decline would then cover nothing. It is
   * compared with that rather than with the newest release: a browser
   * that skipped a release entirely was never asked about what that release
   * introduced, and recording an answer to the current version would bury
   * the question for good. The comparison selects what to ask about; the
   * answer is still recorded against each measurement by name.
   */
  const unanswered = addedSince(previouslyAnswered);
  forgetSeparateOptInsExcept(readGrantedMeasurements(consented));
  const added = unanswered.filter((name) => !separateOptIns.has(name));
  // An Accept never overturns a decline, nor grants anything while analytics is off.
  const declined = readMeasurements(declinedMeasurementsKey);
  recordMeasurementChoices(
    accepted && consented
      ? added.filter((name) => !declined.includes(name))
      : [],
    accepted ? [] : added,
  );
  // Publishing the date first would revive preview grants if saving Decline then failed.
  localStorage.setItem(answeredPolicyVersionKey, PRIVACY_POLICY_VERSION);
  return readAnalyticsChoice();
};

export const storeAdditionsAccepted = (): AnalyticsChoice => {
  const choice = readAnalyticsChoice();
  if (choice.consented === true && !choice.needsPolicyUpdateChoice) {
    const additions = disclosedMeasurements
      .filter(({ introducedIn }) =>
        [ANALYTICS_RELEASE_DATE, PLAY_RELEASE_DATE].includes(introducedIn),
      )
      .map(({ name }) => name);
    recordMeasurementChoices(additions, []);
  }
  return readAnalyticsChoice();
};

// A browser asked before the December release has not been told of that release either.
export const policyUpdateCopy = ({ answeredPolicyVersion }: AnalyticsChoice) =>
  (answeredPolicyVersion ?? "") >= ANALYTICS_RELEASE_DATE
    ? consentCopy.playUpdate
    : consentCopy.update;

// Accepting one measurement from Analytics Settings grants that measurement and no other.
export const storeMeasurementAccepted = (name: string): AnalyticsChoice => {
  if (
    disclosedMeasurementNames.has(name) &&
    (!separateOptIns.has(name) || readConsent() === true)
  ) {
    recordMeasurementChoices([name], []);
  }
  return readAnalyticsChoice();
};

/*
 * Exported for the specs and stories that need a browser which has never
 * answered. The trainer removes the base grant if storing a denial fails.
 */
export const clearAnalyticsChoice = () => {
  withdrawalInMemory = false;
  localStorage.removeItem(analyticsConsentKey);
  localStorage.removeItem(acceptedMeasurementsKey);
  localStorage.removeItem(declinedMeasurementsKey);
  localStorage.removeItem(answeredPolicyVersionKey);
};
