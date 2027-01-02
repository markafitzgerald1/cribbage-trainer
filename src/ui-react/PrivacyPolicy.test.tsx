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
    "column and direction",
    "installed app",
    "We report a drill hand or a restored hand whose drill status is unknown only while you allow practice tracking",
    "manually entered hands",
    "decisions and skipped hands",
    "filtered to dealer, pone or both",
    "Enter cards or the Practice queue",
    "chart or queue",
    "current success streak",
    "if you allow discard quality, we add the original discard's expected loss and the total expected loss on failed retries",
    "seconds since the first try",
    "we try to remove this ID",
    "such as a preview, keeps its own tally",
    "scoring tables (discard and pegging), the simulation uncertainty estimates (behind the ± figures and the “Within noise” label) and opening plays",
    "10,000 decisions",
    "1,000 recent retries",
    "or before you accepted these measurements",
    "browser history",
    "if you allow discard quality, this includes expected points lost",
    "mixing up whose crib it is, and so whether to make that clearer",
    "when you commit the retry and when we send the result",
    "already in progress",
    "before you confirm a practice discard",
    "try to remove",
    "does not send card identities",
    "In short",
    "never sent to Google",
    "Each request names the ranks of four kept cards, without suits, and whether that hand was dealer or pone",
    "while you play, yours for the review shown when the hand ends",
    "opening or reloading it sends that hand, and any discard in the address, to GitHub too",
    "logs of these requests",
    "Play a hand also keeps your plays and discards that cost points, with the cards involved, up to the newest 500 of each",
    "Play a hand also keeps the points each finished hand lost, and when it was recorded, up to the newest 1,000.",
    "Every measurement, in detail",
    "What the trainer saves in your browser",
    "Earlier updates",
    "costs you as dealer or pone",
    "google may also receive device, language and approximate-location details with these events",
    "the random id links one practice record",
    "device and screen details help us decide which layouts to fix. language and approximate location show us where the trainer is used",
    "why: to see how well people discard and play and whether they improve, so we can improve the advice where players lose the most points. We may also show you how your results compare with combined results from other players, drawn from enough people that no individual can be picked out. We also see which features people use and which data fails to load",
    "we use this to see which sorting features people use",
    "we use this to see which analysis features people use",
    "we use this to see how often people use the trainer as an installed app",
    "to see how much people use practice",
    "we use this to find loading failures sooner",
  ])("contains the text %s", (substring) => {
    expect(renderPolicyText()).toContain(substring.toLocaleLowerCase());
  });

  it.each([
    "Mark Fitzgerald",
    "Ontario",
    "milliseconds the page was visible",
    "how long your first discard takes",
  ])("does not publish %s", (substring) => {
    expect(renderPolicyText()).not.toContain(substring.toLocaleLowerCase());
  });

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
      "Expected points lost by discarding, in regular play, in practice and in Play a hand, are sent only if you allow discard quality. If you have declined discard quality, we still send practice success or failure, streaks and mastery, while you allow practice tracking. Anything added since you accepted is sent only once you accept it",
    );
  });
});
