import { describe, expect, it } from "@jest/globals";
import { disableAnalyticsFromSettings } from "./Trainer.test.common";
import { storeAnalyticsChoice } from "../ui/analyticsConsent";

describe("trainer analytics opt-out", () => {
  it("opts a loaded Google tag out when analytics is disabled here", async () => {
    storeAnalyticsChoice(true);
    const script = document.createElement("script");
    script.src = "https://www.googletagmanager.com/gtag/js?id=G-LOADED";
    document.head.appendChild(script);

    const flagAtReload: unknown[] = [];

    await disableAnalyticsFromSettings(() => {
      flagAtReload.push(Reflect.get(window, "ga-disable-G-LOADED"));
    });
    script.remove();

    expect(flagAtReload).toStrictEqual([true]);
  });
});
