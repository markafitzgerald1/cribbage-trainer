import { deepStrictEqual, ok } from "node:assert/strict";
import { dirname } from "node:path";
import stylelint from "stylelint";
import { test } from "node:test";

const cwd = dirname(import.meta.dirname);
const moduleFile = "src/ui-react/Fixture.module.css";

async function lintRules(code, codeFilename = moduleFile) {
  const { results } = await stylelint.lint({ code, codeFilename, cwd });
  const [result] = results;
  ok(result && !result.ignored, `Stylelint skipped ${codeFilename}`);
  return result.warnings.map(({ severity, rule }) => [severity, rule]);
}

for (const selector of ["button + button", ".dialog, button + button"]) {
  test(`rejects the bare selector in ${selector}`, async () => {
    deepStrictEqual(await lintRules(`${selector} { margin: 0; }`), [
      ["error", "selector-disallowed-list"],
    ]);
  });
}

test("allows a list of scoped selectors", async () => {
  deepStrictEqual(
    await lintRules(".dialog, .panel > button + button { margin: 0; }"),
    [],
  );
});

test("allows root variables and keyframes", async () => {
  deepStrictEqual(
    await lintRules(`
    :root { --gap: 1px; }

    @keyframes fade {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes pulse {
      50% { opacity: 0.5; }
    }
  `),
    [],
  );
});

test("allows bare selectors outside CSS modules", async () => {
  deepStrictEqual(
    await lintRules("html, body { margin: 0; }", "src/styles.css"),
    [],
  );
});
