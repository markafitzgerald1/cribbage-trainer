import { type Locator, expect, test } from "@playwright/test";
import { renderThenSelectTwoDiscards } from "./renderThenSelectTwoDiscards";

const CENTER = 0.5;

const expectSpeechOverValue = async (text: Locator) => {
  await expect(text).toBeAttached();
  await text.scrollIntoViewIfNeeded();
  const coversValue = await text.evaluate((element, half) => {
    const speech = element.getBoundingClientRect();
    const value = element.parentElement?.getBoundingClientRect();
    const borderTolerance = 2;
    // The sticky header may overlap a scrolled row, so it is left out.
    const hit = document
      .elementsFromPoint(
        speech.x + speech.width * half,
        speech.y + speech.height * half,
      )
      .find((candidate) => !candidate.closest("thead"));
    return (
      typeof value !== "undefined" &&
      speech.width >= value.width - borderTolerance &&
      speech.height >= value.height - borderTolerance &&
      hit === element
    );
  }, CENTER);

  expect(coversValue).toBe(true);
};

const openingExamples = [
  {
    role: "pone",
    sentence: /^You lead .* of hands,? and .* of hands\.$/u,
  },
  {
    role: "dealer",
    sentence: /^They lead .* of hands, and you reply .*$/u,
  },
] as const;

for (const { role, sentence } of openingExamples) {
  test(`analysis as ${role} puts spoken text over the visible values`, async ({
    page,
  }) => {
    await renderThenSelectTwoDiscards(
      page,
      `?hand=KH,QS,10D,9C,6S,5H&role=${role}&seed=e2e`,
    );
    const table = page.getByRole("table");
    const firstRow = table.locator("tbody tr").first();
    const handScore = firstRow.getByText(/^Expected hand points \d/u);
    const arrow = firstRow.getByRole("button", { name: /Expand analysis/u });

    await expect(arrow).toHaveAccessibleName(
      /^Option 1 of \d+\. Keep .+ net .+ points\. Expand analysis for discard /u,
    );
    // The whole option is under a finger on its cards; the arrow stays its own target.
    await expectSpeechOverValue(firstRow.getByText(/^Option 1 of \d+\./u));
    expect(
      await arrow.evaluate((button, half) => {
        const box = button.getBoundingClientRect();
        return (
          document.elementFromPoint(
            box.x + box.width * half,
            box.y + box.height * half,
          ) === button
        );
      }, CENTER),
    ).toBe(true);

    await expectSpeechOverValue(handScore);
    await handScore.locator("../..").click();

    const details = table.locator("tbody tr").nth(1);
    const handRuns = details.getByText("Hand, runs zero.");
    await expectSpeechOverValue(handRuns);

    await details.getByRole("button", { name: "Opening plays" }).click();
    const opening = details.getByText(sentence).first();
    await expectSpeechOverValue(opening);

    const tree = await details.ariaSnapshot();
    expect(tree).toMatch(/- text: [^\n]*Hand, runs zero\./u);
    expect(tree).toMatch(/- text: "?(?:You|They) lead /u);
    expect(tree).not.toMatch(/^\s*- (?:cell|group|list|listitem|table)\b/mu);
  });
}

test("keyboard focus on an option's arrow outlines its row", async ({
  page,
}) => {
  await renderThenSelectTwoDiscards(
    page,
    "?hand=KH,QS,10D,9C,6S,5H&role=pone&seed=e2e",
  );
  const firstRow = page.getByRole("table").locator("tbody tr").first();
  const arrow = firstRow.getByRole("button", { name: /Expand analysis/u });

  await expect(firstRow).toHaveCSS("outline-style", "none");
  // Tabbing away and back makes it keyboard focus in every engine.
  await arrow.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(arrow).toBeFocused();

  await expect(firstRow).toHaveCSS("outline-style", "solid");
});
