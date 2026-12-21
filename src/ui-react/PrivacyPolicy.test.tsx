import { describe, expect, it } from "@jest/globals";
import { PRIVACY_POLICY_VERSION } from "../ui/privacyPolicyVersion";
import { PrivacyPolicy } from "./PrivacyPolicy";
import { render } from "@testing-library/react";

describe("privacy policy component", () => {
  const renderPolicyText = () =>
    render(<PrivacyPolicy />).container.textContent?.toLocaleLowerCase();

  it.each([
    "Privacy Policy",
    "cookies",
    "independent developer in Canada",
    "operator is responsible for privacy",
    "mark.a.fitzgerald+cribbage.trainer@gmail.com",
    "legal basis",
    "international processing",
    "14 months",
    "BigQuery",
    "daily copy",
    "kept for the same 14 months",
    "13 months",
    "applicable rights",
    "Office of the Privacy Commissioner of Canada",
    "device",
    "Google Analytics",
    "IP address",
    "screen resolution",
    "URL query",
    `Effective date: ${PRIVACY_POLICY_VERSION}`,
    "how your cards were sorted",
    "the other of dealer and pone",
    "milliseconds the page was visible",
    "Reloading a hand does not send its saved time",
    "column and direction",
    "installed app",
    "We report a drill hand or a restored hand whose drill status is unknown only while you allow practice tracking",
    "manually entered hands",
    "decisions and skipped hands",
    "filtered to dealer, pone or both",
    "Enter cards or the Practice queue",
    "chart or queue",
    "current success streak",
    "the original discard's expected loss and the total expected loss on failed retries, even if you declined discard quality",
    "seconds since the first try",
    "we try to remove this ID",
    "such as a preview, keeps its own tally",
    "scoring tables (discard and pegging), uncertainty estimates and opening plays",
    "10,000 decisions",
    "1,000 recent retries",
    "or before you accepted these measurements",
    "browser history",
    "even if you declined discard quality",
    "when you commit the retry and when we send the result",
    "already in progress",
    "before you confirm a practice discard",
    "try to remove",
    "does not send card identities",
    "In short",
    "Every measurement, in detail",
    "What the trainer saves in your browser",
    "Earlier updates",
    "dealer (who owns the crib) or pone (who does not)",
    "why: to see where players lose points, which sorts they choose, whether practice helps, and what breaks, so the trainer gets better for you",
    "we use this to see which sorts players choose, so the defaults can fit how people play",
    "we use this to see how quickly players decide as they learn, so practice can target what is still slow",
    "we use this to see which analysis views players use, so the useful ones are easy to reach",
    "we use this to see how many people use the installed app, so we keep it working well",
    "to see whether practice helps and where players give up, so practice can improve",
    "we use this to find and fix loading failures sooner, so the trainer works when you open it",
  ])("contains the text %s", (substring) => {
    expect(renderPolicyText()).toContain(substring.toLocaleLowerCase());
  });

  it.each(["Mark Fitzgerald", "Ontario"])(
    "does not publish the personal detail %s",
    (substring) => {
      expect(renderPolicyText()).not.toContain(substring.toLocaleLowerCase());
    },
  );

  it("keeps the summary open and collapses the long sections", () => {
    const { container } = render(<PrivacyPolicy />);
    const collapsed = [...container.querySelectorAll("details")];
    const summary = [...container.querySelectorAll("h2")].find(
      (heading) => heading.textContent === "In short",
    );

    expect(collapsed.map((details) => details.open)).toStrictEqual([
      false,
      false,
      false,
    ]);
    expect(summary?.nextElementSibling?.closest("details")).toBeNull();
    expect(summary?.nextElementSibling?.textContent).toContain(
      "on your original discard the first time you master a hand, whatever you chose for discard quality",
    );
  });
});
