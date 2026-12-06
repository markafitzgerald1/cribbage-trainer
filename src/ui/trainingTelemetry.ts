import { type LoadTarget, type TrainerEvent, trackEvent } from "./trackEvent";
import type { AnalyticsChoice } from "./analyticsConsent";

let documentChoice: AnalyticsChoice | null = null;

// Loaders share the mounted trainer's answer without joining its render tree.
export const bindTrainingChoice = (choice: AnalyticsChoice) => {
  documentChoice = choice;
  return () => {
    documentChoice = null;
  };
};

export const reportTraining = (...event: TrainerEvent) => {
  if (documentChoice !== null) trackEvent(documentChoice, ...event);
};

export const reportArtifactFailure = (target: LoadTarget) =>
  reportTraining("load_failed", { target });
export function watchTableLoad<Value>(load: Promise<Value>) {
  load.catch(() => reportArtifactFailure("tables"));
  return load;
}
