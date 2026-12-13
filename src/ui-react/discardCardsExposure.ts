import {
  type AnalyticsChoice,
  hasCurrentDiscardCardsConsent,
} from "../ui/analyticsConsent";
import type { DealtCard } from "../game/DealtCard";
import type { HandStartSource } from "../ui/trackEvent";
import { serializeHand } from "../game/Card";

interface CardExposure {
  readonly generatedFromSeed: boolean;
  readonly handStartSource: HandStartSource;
  readonly pendingCards: readonly DealtCard[];
}

// Only an unaided choice on a hand the trainer dealt at random: typed, linked, seeded and drilled hands were picked by someone.
export const captureExposureCards = (
  choice: AnalyticsChoice,
  { generatedFromSeed, handStartSource, pendingCards }: CardExposure,
  isFirstAnalysis: boolean,
) =>
  isFirstAnalysis &&
  !generatedFromSeed &&
  (handStartSource === "initial" || handStartSource === "deal") &&
  hasCurrentDiscardCardsConsent(choice)
    ? {
        discardedCards: serializeHand(
          pendingCards.filter((dealtCard) => !dealtCard.kept),
        ),
        keptCards: serializeHand(
          pendingCards.filter((dealtCard) => dealtCard.kept),
        ),
      }
    : null;
