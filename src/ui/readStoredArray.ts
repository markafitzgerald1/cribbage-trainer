const parseArray = (stored: string): unknown[] => {
  try {
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

// Null when storage cannot be read, which no writer may take for an empty list.
export const readStoredArray = (key: string): unknown[] | null => {
  try {
    return parseArray(localStorage.getItem(key) ?? "[]");
  } catch {
    return null;
  }
};
