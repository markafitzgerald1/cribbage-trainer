import "../src/styles.css";
import type { Preview } from "@storybook/react-vite";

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
