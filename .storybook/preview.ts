import "../src/styles.css";
import type { Preview } from "@storybook/react-vite";

// Pages serves stories on the trainer's origin.
// Another tab could see a fixture grant before teardown restores the player's answer.
const items = new Map<string, string>();
const storyStorage: Storage = {
  clear: () => items.clear(),
  getItem: (key: string) => items.get(key) ?? null,
  key: (index: number) =>
    index < 0 ? null : (Array.from(items.keys()).at(index) ?? null),
  get length() {
    return items.size;
  },
  removeItem: (key: string) => {
    items.delete(key);
  },
  setItem: (key: string, value: string) => {
    items.set(key, value);
  },
};

Object.defineProperty(window, "localStorage", {
  configurable: true,
  value: storyStorage,
});

const preview: Preview = {
  parameters: {
    actions: { argTypesRegex: "^on[A-Z].*" },
    controls: {
      matchers: {
        color: /(?<colorProperty>background|color)$/iu,
        date: /Date$/iu,
      },
    },
    // Some of the panel's snippets name story-only helpers and cannot be run.
    docs: { codePanel: false },
  },
};

export default preview;
