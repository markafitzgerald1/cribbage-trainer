import {
  PRIVACY_POLICY_VERSION,
  analyticsConsentKey,
  answeredPolicyVersionKey,
} from "../src/ui/analyticsConsent";
import { type Page, expect, test } from "@playwright/test";
import {
  applyViewportSize,
  constantHandQuery,
  exactTextMatch,
  phoneLandscapeViewport,
  phonePortraitViewport,
  requireBoundingBox,
  rightEdge,
} from "./layoutMeasurements";
import {
  expectTallyAbovePrompt,
  openPolicyUpdateWithTally,
} from "./consentTally";
import { DISCARD_TALLY_KEY_PREFIX } from "../src/ui/discardTallyKeyPrefix";

const consentActionBottom = async (page: Page, name: string) => {
  const bounds = await requireBoundingBox(
    page.getByRole("button", { exact: true, name }),
  );
  return bounds.y + bounds.height;
};

// A short phone-landscape viewport makes the left grid column height-tightest.
// The header must not push its first-run consent controls out of view there.
test("first-run consent controls stay within the phone-landscape viewport", async ({
  page,
}) => {
  await applyViewportSize(page, phoneLandscapeViewport);
  await page.goto("/");

  expect(await consentActionBottom(page, "Accept")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
  expect(await consentActionBottom(page, "Decline")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
});

test("first-run consent actions fit below the seeded-hand notice in landscape", async ({
  page,
}) => {
  await applyViewportSize(page, phoneLandscapeViewport);
  await page.goto(`/${constantHandQuery}`);

  await expect(page.getByText(/hands from a seeded link/u)).toBeVisible();
  await Promise.all(
    ["Accept", "Decline"].map((name) =>
      expect(page.getByRole("button", { exact: true, name })).toBeInViewport({
        ratio: 1,
      }),
    ),
  );
});

/*
 * The policy update has its own disclosure. The first-run guard
 * opens an unanswered browser and never renders this path.
 */
test("policy update controls stay within the phone-landscape viewport", async ({
  page,
}) => {
  await applyViewportSize(page, phoneLandscapeViewport);
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, analyticsConsentKey);
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Analytics Consent Update" }),
  ).toBeVisible();
  expect(await consentActionBottom(page, "Accept")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
  expect(await consentActionBottom(page, "Decline")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
});

/*
 * An enlarged root font changes the height available for the disclosure
 * and actions. A passing result at the default root size cannot cover it.
 */
test("the policy update fits the phone-landscape viewport at an enlarged root font", async ({
  page,
}) => {
  await applyViewportSize(page, phoneLandscapeViewport);
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, analyticsConsentKey);
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 28px; }" });

  expect(await consentActionBottom(page, "Decline")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
});

/*
 * The settings panel is the tallest state this cell can hold — it adds the
 * two measurement offers above the analytics actions — and a phone reaches it
 * with one tap, so its own actions have to stay reachable too.
 */
test("analytics settings actions stay within the phone-landscape viewport", async ({
  page,
}) => {
  await applyViewportSize(page, phoneLandscapeViewport);
  await page.addInitScript(
    ([consentKey, answeredKey, version]) => {
      window.localStorage.setItem(String(consentKey), "true");
      window.localStorage.setItem(String(answeredKey), String(version));
    },
    [analyticsConsentKey, answeredPolicyVersionKey, PRIVACY_POLICY_VERSION],
  );
  await page.goto("/");

  await page.getByRole("button", { name: "Analytics Settings" }).click();

  await expect(
    page.getByRole("button", { name: "Allow decision-quality measurements" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Allow these additions" }),
  ).toBeVisible();
  expect(await consentActionBottom(page, "Close")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
});

/*
 * When the analytics settings panel opens inside a short viewport with an
 * enlarged root font, the controls extend past the bottom of .dynamic-ui.
 * Because the html/body/#trainer/.app chain sets fixed height: 100% to support
 * internal column scrolling, .dynamic-ui must act as its own scroll container
 * so overflowing controls remain reachable via scroll rather than spilling
 * past the page box out of reach.
 */
const shortStackedViewport = { height: 350, width: 380 };

test("gives dynamic-ui its own scroll when analytics settings overflow in stacked mode", async ({
  page,
}) => {
  await applyViewportSize(page, shortStackedViewport);
  await page.addInitScript(
    ([consentKey, answeredKey, version]) => {
      window.localStorage.setItem(String(consentKey), "true");
      window.localStorage.setItem(String(answeredKey), String(version));
    },
    [analyticsConsentKey, answeredPolicyVersionKey, PRIVACY_POLICY_VERSION],
  );
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 26px; }" });

  await page.getByRole("button", { name: "Analytics Settings" }).click();
  await expect(
    page.getByRole("button", { name: "Allow decision-quality measurements" }),
  ).toBeVisible();

  const dynamicUi = page.locator(".dynamic-ui, [class*='dynamic-ui']").first();
  const scrollState = await dynamicUi.evaluate((element) => ({
    canScroll: element.scrollHeight > element.clientHeight,
    clientHeight: element.clientHeight,
    overflowY: getComputedStyle(element).overflowY,
    scrollHeight: element.scrollHeight,
  }));
  expect(scrollState.overflowY).toBe("auto");
  expect(scrollState.canScroll).toBe(true);

  // Before scrolling, the Close action is below the viewport.
  const initialBottom = await consentActionBottom(page, "Close");
  expect(initialBottom).toBeGreaterThan(shortStackedViewport.height);

  // Scrolling the container brings the Close button into view.
  await dynamicUi.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const scrolledBottom = await consentActionBottom(page, "Close");
  expect(scrolledBottom).toBeLessThanOrEqual(shortStackedViewport.height);
});

test("keeps focus-ring clearance at both scroll edges in stacked mode", async ({
  page,
}) => {
  await applyViewportSize(page, shortStackedViewport);
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 28px; }" });
  const dynamicUi = page.locator("[class*='dynamic-ui']").first();
  const clearance = await dynamicUi.evaluate((element) => {
    const root = getComputedStyle(document.documentElement);
    const ring =
      parseFloat(root.getPropertyValue("--focus-ring")) +
      parseFloat(root.getPropertyValue("--focus-ring-offset"));
    const edges = () =>
      [...element.querySelectorAll("button, a[href], label")]
        .filter((control) => control.checkVisibility())
        .map((control) => control.getBoundingClientRect());
    const top = element.getBoundingClientRect().top + element.clientTop;
    element.scrollTop = 0;
    const above = Math.min(...edges().map((edge) => edge.top)) - ring - top;
    element.scrollTop = element.scrollHeight;
    const below =
      top +
      element.clientHeight -
      Math.max(...edges().map((edge) => edge.bottom)) -
      ring;
    return {
      above,
      below,
      controls: edges().length,
      scrolls: element.scrollHeight > element.clientHeight,
    };
  });
  expect(clearance.scrolls).toBe(true);
  expect(clearance.controls).toBeGreaterThan(0);
  expect(clearance.above).toBeGreaterThanOrEqual(0);
  expect(clearance.below).toBeGreaterThanOrEqual(0);
});

/*
 * When discards are chosen and both a tally and an open settings panel are
 * present in a short stacked viewport, the analysis table in track 2 must
 * retain a usable, content-derived height rather than collapsing to zero
 * against the trailing max-content rows.
 */
test("preserves usable analysis table height when controls overflow in stacked mode", async ({
  page,
}) => {
  await applyViewportSize(page, shortStackedViewport);
  await page.addInitScript(
    (stored: {
      readonly answeredKey: string;
      readonly consentKey: string;
      readonly tally: string;
      readonly tallyPrefix: string;
      readonly version: string;
    }) => {
      window.localStorage.setItem(stored.consentKey, "true");
      window.localStorage.setItem(stored.answeredKey, stored.version);
      window.localStorage.setItem(
        stored.tallyPrefix + new URL(document.baseURI).pathname,
        stored.tally,
      );
    },
    {
      answeredKey: answeredPolicyVersionKey,
      consentKey: analyticsConsentKey,
      tally: JSON.stringify({
        lifetime: {
          decisions: 128,
          expectedPointsLossTotal: 157.44,
          optimalDecisions: 61,
        },
        records: [],
        version: 1,
      }),
      tallyPrefix: DISCARD_TALLY_KEY_PREFIX,
      version: PRIVACY_POLICY_VERSION,
    },
  );
  await page.goto("/");
  await page.addStyleTag({ content: "html { font-size: 28px; }" });

  const checkboxes = page.getByRole("checkbox");
  await checkboxes.nth(0).click();
  await checkboxes.nth(1).click();
  await page.locator('text="Loading analysis..."').waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Analytics Settings" }).click();

  const dynamicUi = page.locator(".dynamic-ui, [class*='dynamic-ui']").first();
  const analysisElement = dynamicUi.locator(":scope > :nth-child(2)");
  const tableContainer = analysisElement.locator("[class*='table-container']");
  const header = tableContainer.locator("thead");
  const firstRow = tableContainer.locator("tbody tr").first();
  const [containerBounds, headerBounds, rowBounds] = await Promise.all([
    requireBoundingBox(tableContainer),
    requireBoundingBox(header),
    requireBoundingBox(firstRow),
  ]);
  const uncappedLargeRootMinHeight = 94;
  expect(containerBounds.height).toBeGreaterThanOrEqual(
    headerBounds.height + rowBounds.height,
  );
  expect(containerBounds.height).toBeLessThan(uncappedLargeRootMinHeight);
});

test("Privacy Policy link has a high-contrast color on the consent surface", async ({
  page,
}) => {
  await page.goto(`/${constantHandQuery}`);

  await expect(
    page.getByRole("button", { ...exactTextMatch, name: "Privacy Policy" }),
  ).toHaveCSS("color", "rgb(184, 229, 190)");
});

const minPrivacyPolicyFontSizePx = 16;

const openPrivacyPolicyModalPanel = async (page: Page) => {
  await page
    .getByRole("button", { ...exactTextMatch, name: "Privacy Policy" })
    .click();
  const panel = page.getByRole("button", { name: "Close modal" }).locator("..");
  await expect(panel).toBeVisible();
  return panel;
};

const privacyPolicyFontSizePx = async (
  page: Page,
  viewport: { height: number; width: number },
) => {
  await applyViewportSize(page, viewport);
  await page.goto(`/${constantHandQuery}`);
  const panel = await openPrivacyPolicyModalPanel(page);
  const fontSize = await panel.evaluate(
    (element) => globalThis.getComputedStyle(element).fontSize,
  );
  return Number.parseFloat(fontSize);
};

test("side-by-side privacy policy text scales with the viewport, not the compacted banner", async ({
  page,
}) => {
  const narrowSideBySide = await privacyPolicyFontSizePx(page, {
    height: 390,
    width: 844,
  });
  const wideSideBySide = await privacyPolicyFontSizePx(page, {
    height: 900,
    width: 1600,
  });

  // Side-by-side mode shrinks the consent banner the modal mounts inside to
  // 0.8rem (12.8px); the policy reads as a document and must not inherit it.
  expect(narrowSideBySide).toBeGreaterThanOrEqual(minPrivacyPolicyFontSizePx);
  // A wider viewport yields larger text, tracking the vw-scaled app chrome.
  expect(wideSideBySide).toBeGreaterThan(narrowSideBySide);
});

/*
 * Guards the close button visibility, collision-freedom, and dismissal across
 * the Privacy Policy modal's full scroll range. `Modal` anchors `.close` to the
 * non-scrolling `.content` panel so that reading long documents does not scroll
 * the dismiss control out of view or occlude the heading.
 */
test("the close button stays visible and clickable throughout the privacy policy scroll range", async ({
  page,
}) => {
  await applyViewportSize(page, phonePortraitViewport);
  await page.goto(`/${constantHandQuery}`);
  const panel = await openPrivacyPolicyModalPanel(page);

  const closeButton = page.getByRole("button", { name: "Close modal" });
  await expect(closeButton).toBeVisible();
  const initialCloseBox = await requireBoundingBox(closeButton);

  const heading = page.getByRole("heading", {
    name: "Privacy Policy for Cribbage Trainer",
  });
  await expect(heading).toBeVisible();
  const headingBox = await requireBoundingBox(heading);

  // The heading must not collide with or occlude the close button
  expect(rightEdge(headingBox)).toBeLessThanOrEqual(initialCloseBox.x);

  // Scroll the panel and its scrolling body container to the bottom
  await panel.evaluate((element) => {
    [element, ...element.querySelectorAll("div")].forEach((child) => {
      child.scrollTop = child.scrollHeight;
    });
  });

  // Verify close button position is unchanged after scrolling
  await expect(closeButton).toBeVisible();
  const scrolledCloseBox = await requireBoundingBox(closeButton);
  expect(scrolledCloseBox.y).toBeCloseTo(initialCloseBox.y, 0);
  expect(scrolledCloseBox.x).toBeCloseTo(initialCloseBox.x, 0);

  // Verify the close button remains clickable and dismisses the modal
  await closeButton.click();
  await expect(closeButton).toBeHidden();
  await expect(heading).toBeHidden();
});

test("the close button stays visible and clickable throughout the privacy policy scroll range at an enlarged root font", async ({
  page,
}) => {
  await applyViewportSize(page, phonePortraitViewport);
  await page.goto(`/${constantHandQuery}`);
  await page.addStyleTag({ content: "html { font-size: 28px; }" });
  const panel = await openPrivacyPolicyModalPanel(page);

  const closeButton = page.getByRole("button", { name: "Close modal" });
  await expect(closeButton).toBeVisible();
  const initialCloseBox = await requireBoundingBox(closeButton);

  const heading = page.getByRole("heading", {
    name: "Privacy Policy for Cribbage Trainer",
  });
  await expect(heading).toBeVisible();
  const headingBox = await requireBoundingBox(heading);

  // At enlarged font the heading wraps cleanly without occluding the close button
  expect(rightEdge(headingBox)).toBeLessThanOrEqual(initialCloseBox.x);

  await panel.evaluate((element) => {
    [element, ...element.querySelectorAll("div")].forEach((child) => {
      child.scrollTop = child.scrollHeight;
    });
  });

  await expect(closeButton).toBeVisible();
  const scrolledCloseBox = await requireBoundingBox(closeButton);
  expect(scrolledCloseBox.y).toBeCloseTo(initialCloseBox.y, 0);
  expect(scrolledCloseBox.x).toBeCloseTo(initialCloseBox.x, 0);

  await closeButton.click();
  await expect(closeButton).toBeHidden();
  await expect(heading).toBeHidden();
});

test("the privacy policy modal can be closed via the Escape key", async ({
  page,
}) => {
  await page.goto(`/${constantHandQuery}`);
  await openPrivacyPolicyModalPanel(page);

  const closeButton = page.getByRole("button", { name: "Close modal" });
  await expect(closeButton).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(closeButton).toBeHidden();
});

/*
 * A returning player can have a tally in column two. The disclosure needs
 * room below both columns while keeping the tally and actions visible.
 */
test("the policy update fits beside a tally at an enlarged root font", async ({
  page,
}) => {
  await applyViewportSize(page, phoneLandscapeViewport);
  await openPolicyUpdateWithTally(page);
  await page.addStyleTag({ content: "html { font-size: 28px; }" });

  await expect(
    page.getByText("Avg recorded loss", { exact: true }),
  ).toBeVisible();
  expect(await consentActionBottom(page, "Accept")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
  expect(await consentActionBottom(page, "Decline")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
  await expectTallyAbovePrompt(page, false);
  await expectTallyAbovePrompt(page, true);
});

test("expanded tally actions stay above the policy update at 1024 by 480", async ({
  page,
}) => {
  await applyViewportSize(page, { height: 480, width: 1024 });
  await openPolicyUpdateWithTally(page);
  await expectTallyAbovePrompt(page, true);
});

test("the privacy policy keeps its own spacing inside the landscape consent prompt", async ({
  page,
}) => {
  await applyViewportSize(page, phoneLandscapeViewport);
  await page.goto("/");
  const panel = await openPrivacyPolicyModalPanel(page);
  const heading = panel.getByRole("heading", { name: "Who is responsible" });
  const paragraph = panel.locator("p").first();
  await expect(heading).toHaveCSS("margin-top", "15px");
  await expect(heading).toHaveCSS("margin-bottom", "10px");
  await expect(paragraph).toHaveCSS("margin-top", "10px");
  await expect(paragraph).toHaveCSS("margin-bottom", "5px");
});

/*
 * A first visit can produce a tally before consent is answered: the banner
 * does not block play, and the tally is local data consent never gated. The
 * banner, the analysis and the tally therefore render together, which is a
 * different set of grid children from every case above.
 */
test("first-run consent controls stay in view once a tally exists", async ({
  page,
}) => {
  await applyViewportSize(page, phoneLandscapeViewport);
  await page.goto("/");
  const checkboxes = page.getByRole("checkbox");
  await checkboxes.nth(0).click();
  await checkboxes.nth(1).click();
  await page.locator('text="Loading analysis..."').waitFor({ state: "hidden" });
  await expect(
    page.getByText("Avg recorded loss", { exact: true }),
  ).toBeVisible();

  expect(await consentActionBottom(page, "Accept")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
  expect(await consentActionBottom(page, "Decline")).toBeLessThanOrEqual(
    phoneLandscapeViewport.height,
  );
});
