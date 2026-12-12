import { expect, test } from "@playwright/test";
import { openCardEntryDialog } from "./openCardEntryDialog";

// Clear disables itself, which drops focus to the body but not the browser's place in the dialog.
test("Tab carries on to the cards after Clear disables itself", async ({
  page,
}) => {
  await openCardEntryDialog(page);
  const dialog = page.getByRole("dialog", { name: "Enter cards" });
  await dialog.getByRole("button", { name: "Clear" }).press("Enter");
  // Browsers move focus off a disabled button a frame later, and some leave it there.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve));
      }),
  );

  await page.keyboard.press("Tab");

  await expect(
    dialog
      .getByRole("group", { name: "Card choices" })
      .getByRole("button")
      .first(),
  ).toBeFocused();
});
