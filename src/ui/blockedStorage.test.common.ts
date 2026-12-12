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
