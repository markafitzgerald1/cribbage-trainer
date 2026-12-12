import { PRIVACY_POLICY_VERSION } from "./privacyPolicyVersion";

export { PRIVACY_POLICY_VERSION };

export const DECISION_QUALITY_MEASUREMENT = "decisionQuality";
export const DISCARD_SORT_ORDER_MEASUREMENT = "discardSortOrder";

/*
 * Every measurement disclosed on its own, with the policy version that
 * introduced it. The invariant these exist to keep: a grant is recorded only
 * for a measurement the interaction actually disclosed. Deriving the gates
 * from one accepted version instead cannot represent selective answers — the
 * next additive update would revoke a measurement accepted earlier, or grant
 * one declined earlier, depending on which way the comparison ran.
 */
const gatedMeasurements = [
  { introducedIn: "2026-08-22", name: DECISION_QUALITY_MEASUREMENT },
  { introducedIn: "9999-12-31", name: DISCARD_SORT_ORDER_MEASUREMENT },
] as const;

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

export interface AnalyticsChoice {
  // Consent to analytics itself, which every event from #250 follows.
  readonly consented: boolean | null;
  // Consent to the decision-quality collection this policy version adds.
  readonly decisionQualityConsented: boolean;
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

const readGrantedMeasurements = (consented: boolean | null) =>
  consented === true
    ? readMeasurements(acceptedMeasurementsKey).filter((name) =>
        disclosedMeasurementNames.has(name),
      )
    : [];

export const readAnalyticsChoice = (): AnalyticsChoice => {
  const consented = readConsent();
  const accepted = readGrantedMeasurements(consented);
  return {
    consented,
    decisionQualityConsented: accepted.includes(DECISION_QUALITY_MEASUREMENT),
    discardSortOrderConsented: accepted.includes(
      DISCARD_SORT_ORDER_MEASUREMENT,
    ),
    needsPolicyUpdateChoice:
      consented === true &&
      localStorage.getItem(answeredPolicyVersionKey) !== PRIVACY_POLICY_VERSION,
  };
};

// Another same-origin document can withdraw the grant while this document is open.
export const hasCurrentDiscardSortOrderConsent = (choice: AnalyticsChoice) =>
  choice.discardSortOrderConsented &&
  readGrantedMeasurements(
    localStorage.getItem(analyticsConsentKey) === "true",
  ).includes(DISCARD_SORT_ORDER_MEASUREMENT);

export const storeAnalyticsChoice = (consented: boolean): AnalyticsChoice => {
  // Only a grant is skipped: a withdrawal that cannot be saved has to throw rather than look saved.
  if (consented && isStorageBlocked()) {
    return readAnalyticsChoice();
  }
  localStorage.setItem(analyticsConsentKey, JSON.stringify(consented));
  localStorage.setItem(answeredPolicyVersionKey, PRIVACY_POLICY_VERSION);
  if (consented) {
    /*
     * Turning analytics on accepts what this policy describes, except a
     * measurement the user has already declined on its own: that answer
     * stands until they revisit it in Analytics Settings, so toggling
     * analytics off and on cannot quietly undo it.
     */
    const declined = readMeasurements(declinedMeasurementsKey);
    recordMeasurementChoices(
      [...disclosedMeasurementNames].filter((name) => !declined.includes(name)),
      [],
    );
  }
  return readAnalyticsChoice();
};

/*
 * Answering the update answers what this policy version added, and nothing
 * else: analytics consent given under an earlier one keeps its own value, and
 * so does every measurement disclosed by an earlier policy.
 */
export const storePolicyUpdateChoice = (accepted: boolean): AnalyticsChoice => {
  /*
   * Read before the new answer is recorded, and compared against what this
   * browser last answered rather than against the newest release: a browser
   * that skipped a release entirely was never asked about what that release
   * introduced, and recording an answer to the current version would bury
   * the question for good. The comparison selects what to ask about; the
   * answer is still recorded against each measurement by name.
   */
  const previouslyAnswered =
    localStorage.getItem(answeredPolicyVersionKey) ?? "";
  localStorage.setItem(answeredPolicyVersionKey, PRIVACY_POLICY_VERSION);
  const added = disclosedMeasurements
    .filter(({ introducedIn }) => introducedIn > previouslyAnswered)
    .map(({ name }) => name);
  recordMeasurementChoices(accepted ? added : [], accepted ? [] : added);
  return readAnalyticsChoice();
};

// Accepting one measurement from Analytics Settings grants that measurement and no other.
export const storeMeasurementAccepted = (name: string): AnalyticsChoice => {
  if (disclosedMeasurementNames.has(name)) {
    recordMeasurementChoices([name], []);
  }
  return readAnalyticsChoice();
};

/*
 * Exported for the specs and stories that need a browser which has never
 * answered; the trainer itself only ever replaces a choice, never forgets one.
 */
export const clearAnalyticsChoice = () => {
  localStorage.removeItem(analyticsConsentKey);
  localStorage.removeItem(acceptedMeasurementsKey);
  localStorage.removeItem(declinedMeasurementsKey);
  localStorage.removeItem(answeredPolicyVersionKey);
};
