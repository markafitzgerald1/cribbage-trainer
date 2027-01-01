import { hasPracticeTiming, withoutPracticeTiming } from "./practiceLedger";
import type { StoredTally } from "./discardTally";
import { hasStoredTrainingConsent } from "./analyticsConsent";

export const withoutTiming = (tally: StoredTally): StoredTally =>
  tally.practice.some(hasPracticeTiming)
    ? { ...tally, practice: tally.practice.map(withoutPracticeTiming) }
    : tally;

export const withAllowedTiming = (tally: StoredTally): StoredTally =>
  hasStoredTrainingConsent() ? tally : withoutTiming(tally);
