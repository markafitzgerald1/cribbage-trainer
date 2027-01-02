import { jest } from "@jest/globals";

// A browser blocking site data throws from the storage properties themselves, before any method is reached.
export async function withBlockedStorage<Result>(
  interact: () => Promise<Result> | Result,
): Promise<Result> {
  const spies = (["localStorage", "sessionStorage"] as const).map((name) =>
    jest.spyOn(window, name, "get").mockImplementation(() => {
      throw new DOMException("Access is denied.", "SecurityError");
    }),
  );
  try {
    return await interact();
  } finally {
    spies.forEach((spy) => spy.mockRestore());
  }
}

// Reads are answered from a copy taken first, so only the chosen ones fail.
export function whileReadsFail<Result>(
  fails: (key: string) => boolean,
  act: () => Result,
): Result {
  const stored = new Map<string, string>(Object.entries(localStorage));
  const spy = jest
    .spyOn(Storage.prototype, "getItem")
    .mockImplementation((key: string) => {
      if (fails(key)) {
        throw new Error("storage unavailable");
      }
      return stored.get(key) ?? null;
    });
  try {
    return act();
  } finally {
    spy.mockRestore();
  }
}

// Fails the reads of one key whose place in the sequence of its reads is chosen.
export const failingReads = (
  key: string,
  isFailing: (place: number) => boolean,
): ((read: string) => boolean) => {
  let place = 0;
  return (read) => {
    if (read !== key) {
      return false;
    }
    place += 1;
    return isFailing(place);
  };
};
