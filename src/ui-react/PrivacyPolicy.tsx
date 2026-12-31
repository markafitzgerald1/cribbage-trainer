import * as classes from "./PrivacyPolicy.module.css";
import { PRIVACY_POLICY_VERSION } from "../ui/privacyPolicyVersion";
import { analyticsCopy } from "../ui/analyticsRelease";
import { forwardRef } from "react";

export const PrivacyPolicy = forwardRef<HTMLDivElement>((_, ref) => (
  <div
    className={classes.privacyPolicy}
    ref={ref}
  >
    <h1>Privacy Policy for Cribbage Trainer</h1>
    <p>Effective date: {PRIVACY_POLICY_VERSION}</p>

    <h2>Who is responsible</h2>
    <p>
      Cribbage Trainer is operated by an independent developer in Canada. The
      operator is responsible for privacy.
    </p>
    <p>
      Privacy questions and requests can be sent privately to{" "}
      <a href="mailto:mark.a.fitzgerald+cribbage.trainer@gmail.com">
        mark.a.fitzgerald+cribbage.trainer@gmail.com
      </a>
      . Please do not include sensitive personal information in a public GitHub
      issue.
    </p>

    <h2>Analytics is optional</h2>
    <p>{analyticsCopy.choice}</p>
    <p>
      If you accept, Google Analytics uses analytics cookies and receives the
      card-free measurements described below. Advertising storage, advertising
      user data, and advertising personalization remain disabled.
    </p>

    <h2>In short</h2>
    <ul>
      <li>
        Nothing goes to Google Analytics until you accept. You can turn it off
        again in Analytics Settings.
      </li>
      <li>
        If you accept, Google receives how you play: the expected points each
        discard costs you as dealer or pone, how you sort cards, your practice
        results, which features you open, whether the app runs as an installed
        app, and load errors. It also receives your device and browser details,
        your language, your approximate location (estimated from your IP
        address), and a random ID for each practice record.
      </li>
      <li>
        Why: to see how well people discard and play and whether they improve,
        so we can improve the advice where players lose the most points. We may
        also show you how your results compare with combined results from other
        players, drawn from enough people that no individual can be picked out.
        We also see which features people use and which data fails to load.
        Google may also receive device, language and approximate-location
        details with these events, and the random ID links one practice
        record&rsquo;s retries. Device and screen details help us decide which
        layouts to fix. Language and approximate location show us where the
        trainer is used.
      </li>
      <li>
        Expected points lost by discarding, in regular play, in practice and in
        Play a hand, are sent only if you allow discard quality. If you have
        declined discard quality, we still send practice success or failure,
        streaks and mastery, while you allow practice tracking. Anything added
        since you accepted is sent only once you accept it.
      </li>
      <li>
        In Play a hand, Google also receives your steps through each hand,
        whether you&rsquo;re dealer or pone, the pegging points and total points
        you and the bot score, the expected points your pegging loses, and load
        errors. If you allow discard quality, it also receives the expected
        points your discard loses there.
      </li>
      <li>Your cards, hands and discards are never sent to Google.</li>
      <li>
        Google’s cookies last about 13 months. Google keeps event data for 14
        months, and so does our own copy in BigQuery, in Canada.
      </li>
      <li>Advertising is off.</li>
    </ul>
    <p>
      When you play or review a hand against the bot, the trainer downloads
      strategy files from GitHub Pages, which hosts this site. Each request
      names the ranks of four kept cards, without suits, and whether that hand
      was dealer or pone: the bot&rsquo;s while you play, yours when you review.
      I can&rsquo;t see GitHub&rsquo;s logs of these requests.
    </p>
    <p>
      Play a hand also keeps lists of your costliest plays and discards, with
      the cards involved, in this browser. The lists are not sent anywhere.
    </p>

    <h2>Information collected after acceptance</h2>
    <details>
      <summary>Every measurement, in detail</summary>
      <p>After you accept analytics, Google Analytics may receive:</p>
      <ul>
        <li>
          The site origin and path, without URL query parameters or fragments,
          and the referring site’s origin. We leave game details out of these
          page addresses. We report some choices separately as described below.
        </li>
        <li>
          The page title, timestamp, browser, operating system, device type,
          language, and screen resolution.
        </li>
        <li>
          Approximate location derived from the connection’s IP address. Google
          necessarily receives the IP address during transmission but states
          that Google Analytics does not log or store it.
        </li>
        <li>{analyticsCopy.interactions}</li>
        <li>{analyticsCopy.quality}</li>
      </ul>
      <p>{analyticsCopy.scope}</p>
      <ul>
        {analyticsCopy.measurements.map((measurement) => (
          <li key={measurement}>{measurement}</li>
        ))}
      </ul>
    </details>
    <p>
      Cribbage Trainer does not send card identities, hand contents, discard
      contents, game links, or a cross-device user identifier to Google
      Analytics.
    </p>

    <h2>Purpose and legal basis</h2>
    <p>
      Analytics is used to understand aggregate site usage, improve the trainer,
      diagnose usability and reliability problems, and evaluate whether new
      features are useful. The legal basis for this processing is your consent.
      Analytics is not used for advertising, personalized advertising, or
      selling personal information.
    </p>

    <h2>Google Analytics and international processing</h2>
    <p>
      Google LLC processes analytics information on behalf of Cribbage Trainer
      to provide Google Analytics. Information may be processed in Canada, the
      United States, and other countries where Google or its service providers
      operate. Those countries may have privacy laws different from the laws
      where you live.
    </p>
    <p>
      Cribbage Trainer uses Google’s data-processing terms and applicable
      contractual transfer safeguards. Google’s optional products-and-services
      data sharing is disabled. For more information, see{" "}
      <a href="https://policies.google.com/technologies/partner-sites">
        how Google uses information from sites that use its services
      </a>
      .
    </p>

    <h2>Cookies, local storage, and retention</h2>
    <p>
      If you accept analytics, Google Analytics cookies may recognize the same
      browser on later visits. Analytics cookies are configured to expire after
      approximately 13 months without extending their lifetime on later
      activity.
    </p>
    <p>
      Google Analytics user-level and event-level data is retained for 14
      months. Aggregated reports that no longer identify an individual device
      may be retained longer.
    </p>
    <p>
      Cribbage Trainer also receives a daily copy of these analytics events in
      its own Google BigQuery dataset, hosted in Canada. That copy holds the
      same card-free information listed above, is used for the purposes above,
      and is kept for the same 14 months. It exists so those measurements can be
      analyzed in more detail than Google Analytics’ own reports allow.
    </p>
    <p>
      Cribbage Trainer uses local storage to remember your analytics choice and
      the version of this policy that choice answered. Both remain until you
      change the choice, clear site storage, or a future material privacy-policy
      update requires a new choice.
    </p>

    <details>
      <summary>What the trainer saves in your browser</summary>
      <p>{analyticsCopy.storage}</p>
    </details>

    <h2>Changing or withdrawing your choice</h2>
    <p>{analyticsCopy.withdrawal}</p>
    <p>
      You may also block analytics with browser privacy settings or extensions.
    </p>

    <h2>Privacy questions and applicable rights</h2>
    <p>
      Depending on applicable law, you may have rights to ask about, access,
      correct, delete, restrict, or object to processing of your personal
      information, and to withdraw consent. You can send a request to the
      privacy email address above. Cribbage Trainer will respond as applicable
      law requires. There is no Cribbage Trainer account or persistent app user
      ID, so it may not be possible to verify that a Google Analytics record
      relates to you or locate it in response to a request.
    </p>
    <p>
      Depending on applicable law, if a concern is not resolved, you may also
      have the right to complain to the{" "}
      <a href="https://www.priv.gc.ca/en/report-a-concern/">
        Office of the Privacy Commissioner of Canada
      </a>
      , your local data-protection authority, or, in the United Kingdom, the{" "}
      <a href="https://ico.org.uk/make-a-complaint/data-protection-complaints/">
        Information Commissioner’s Office
      </a>
      .
    </p>

    <h2>Changes to this policy</h2>
    <p>We describe material changes here.</p>
    <p>
      {PRIVACY_POLICY_VERSION} &mdash; {analyticsCopy.changes}
    </p>
    <p>{analyticsCopy.updateChoice}</p>
    <details>
      <summary>Earlier updates</summary>
      <p>
        The December 22, 2026 update added card and analysis sorting, the
        expected loss you would have had as dealer or pone, practice activity,
        practice retries, installed mode and load failures.
      </p>
      <p>
        The August 22, 2026 update added discard quality measurements to help
        report aggregate skill statistics. You can still allow these separately
        in Analytics Settings.
      </p>
      <p>
        The August 21, 2026 update disclosed that analytics events are also
        copied daily into Cribbage Trainer’s own BigQuery dataset in Canada and
        kept there for the same 14 months. What is collected, and how long it is
        kept, did not change.
      </p>
      <p>
        The July 23, 2026 update made analytics entirely opt-in, added
        persistent Analytics Settings, documented the operator and private
        contact, clarified legal basis, international processing, retention, and
        privacy rights, and preserved the card-free telemetry boundary. Choices
        saved under the earlier policy are not reused.
      </p>
    </details>
  </div>
));

PrivacyPolicy.displayName = "PrivacyPolicy";
