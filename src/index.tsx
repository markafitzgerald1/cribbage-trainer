import * as ReactDOMClient from "react-dom/client";
import { createGenerator, isSeededSession } from "./game/randomNumberGenerator";
import { StrictMode } from "react";
import { TrainerEntry } from "./ui-react/TrainerEntry";
import { getInitialProps } from "./ui/getInitialProps";
import { handleLoadGoogleAnalytics } from "./ui/handleLoadGoogleAnalytics";
import { trackEvent } from "./ui/trackEvent";

const {
  initialAnalysisOrder,
  initialCards,
  initialCribRole,
  initialDiscards,
  initialOwnHandId,
  initialScoreSortKey,
  initialSortOrder,
  seed,
} = getInitialProps(window.location.search);

// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
ReactDOMClient.createRoot(document.querySelector("#trainer")!).render(
  <StrictMode>
    <TrainerEntry
      generateRandomNumber={createGenerator(seed)}
      initialAnalysisOrder={initialAnalysisOrder}
      initialCards={initialCards}
      initialCribRole={initialCribRole}
      initialDiscards={initialDiscards}
      initialOwnHandId={initialOwnHandId}
      initialScoreSortKey={initialScoreSortKey}
      initialSortOrder={initialSortOrder}
      isSeededSession={isSeededSession(seed)}
      loadGoogleAnalytics={handleLoadGoogleAnalytics}
      trackEvent={trackEvent}
    />
  </StrictMode>,
);
