export const ownHandKey = `cribbage_trainer_own_hand${import.meta.env.BASE_URL}`;

export const formatOwnHand = (handId: string, handKey: string): string =>
  `${handId}|${handKey}`;

// One marker a line, newest last, so tabs on different deals do not overwrite each other.
const MAX_MARKERS = 20;

const namesHand = (marker: string, handKey: string): boolean =>
  marker.slice(marker.indexOf("|") + 1) === handKey;

const readMarkers = (): string[] =>
  localStorage.getItem(ownHandKey)?.split("\n") ?? [];

const storeMarkers = (markers: readonly string[]): void => {
  if (markers.length === 0) {
    localStorage.removeItem(ownHandKey);
  } else {
    localStorage.setItem(ownHandKey, markers.join("\n"));
  }
};

// The id that marks which dealt occurrence wrote the marker, or null when no marker names this hand.
export const readOwnHandId = (handKey: string): string | null => {
  try {
    const marker = readMarkers().find((stored) => namesHand(stored, handKey));
    return marker ? marker.slice(0, marker.indexOf("|")) : null;
  } catch {
    return null;
  }
};

// Marks a hand the app dealt as the player's own.
export const writeOwnHand = (handKey: string): void => {
  try {
    storeMarkers(
      [
        ...readMarkers().filter((marker) => !namesHand(marker, handKey)),
        formatOwnHand(crypto.randomUUID(), handKey),
      ].slice(-MAX_MARKERS),
    );
  } catch {
    // Storage errors are swallowed.
  }
};

// For a hand that is decided, left behind, or on screen as study; other hands keep their markers.
export const retireOwnHand = (handKey: string): void => {
  try {
    const markers = readMarkers();
    const kept = markers.filter((marker) => !namesHand(marker, handKey));
    if (kept.length < markers.length) {
      storeMarkers(kept);
    }
  } catch {
    // Storage errors are swallowed.
  }
};

export const retireOpenHand = (open: { readonly key: string } | null): void => {
  if (open !== null) {
    retireOwnHand(open.key);
  }
};
