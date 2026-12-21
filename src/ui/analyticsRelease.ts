// Mark: replace this placeholder with the ISO ship date at merge, then freeze it for these grants.
export const ANALYTICS_RELEASE_DATE = "9999-12-30";

const practiceDisclosure =
  "Practice results include points lost, whatever you chose for discard quality.";
const whyDisclosure =
  "Why: to see where players lose points, whether practice helps and what breaks, so the trainer improves for you.";
const firstVisitWhy = "Why: to fix bugs and improve practice for you.";
const discardQualityRequirement =
  "Discard results, card sorting, timing and other-role loss need discard-quality permission.";

export const consentCopy = {
  additions: `Add decision time, sorting, other-role loss, practice retries, feature use, installed mode and load failures? ${discardQualityRequirement} ${practiceDisclosure}`,
  disabled: "Analytics is disabled on this page.",
  enable:
    "Turning it on allows cookies and measurements in this policy, except those you declined separately.",
  firstVisit: `Google Analytics stays off unless you accept. If you do, Google sets 13-month cookies and receives: the points each discard costs you (also in the other role), how long your first discard takes, sorting, practice results joined by a random ID, feature use, installed-app use and load errors. Practice results include points lost. ${firstVisitWhy} Your cards are never sent.`,
  update: `May Google Analytics also measure the points each discard costs you, how long your first discard takes, card and analysis sorting, loss in the other role, practice retries joined by a random ID, feature use, installed-app use and load errors? ${discardQualityRequirement} ${practiceDisclosure} ${whyDisclosure} Your cards are never sent. Declining keeps your earlier choices.`,
};

export const analyticsCopy = {
  changes:
    "This update adds decision time, card and analysis sorting, and the expected loss you would have had as dealer or pone. It also adds practice activity, practice retries, installed mode and load failures.",
  choice:
    "You can use the trainer without analytics. Google Analytics stays off until you accept or turn it on in Analytics Settings.",
  interactions:
    "We record when you start a hand, use Deal, select or deselect cards, and enter or leave a two-card discard selection. We report a drill hand or a restored hand whose drill status is unknown only while you allow practice tracking. This includes selections before you confirm a practice discard, even if the answers never appear. If you turn on analytics during a hand or allow practice tracking during a drill, we can report the hand already in progress and your interactions from that point on. We send a random ID for the hand (it does not identify you), how many cards are selected, and how many two-card selections have been counted in that hand, including any restored from a link or history. We report how the hand and analysis started. We say whether a seed generated the hand and whether you chose interactively before this hand's answers appeared in the current view. The analysis count can include earlier choices made before you gave permission.",
  measurements: [
    "We report how your cards were sorted when you finished a discard or opened a link with a discard selected. We also report how many expected points the same choice would cost if you had been the other of dealer and pone. We use this to see which sorts players choose, so the defaults can fit how people play.",
    "For your first unaided discard on a random deal, we measure how many milliseconds the page was visible before you chose. We send this time only if you had already allowed decision-time measurement when the hand appeared. Reloading a hand does not send its saved time. We use this to see how quickly players decide as they learn, so practice can target what is still slow.",
    "When you sort the analysis, we report the column and direction with the hand's random ID. We use this to see which analysis views players use, so the useful ones are easy to reach.",
    "When we report a hand starting, we include whether the browser shows the trainer in standalone mode, as in an installed app. We identify drill hands and manually entered hands by how they started. We use this to see how many people use the installed app, so we keep it working well.",
    "When the tally appears, we report the numbers of decisions and skipped hands. When you open Quality trend, we report the decision count and whether it is filtered to dealer, pone or both.",
    "We report when you open Enter cards or the Practice queue. For the queue we count the hands and how many you have mastered.",
    "We report when you request a practice hand from the chart. When you start a drill, we report whether you came from the chart or queue and the queue size.",
    "For a saved retry, we check practice permission when you commit the retry and when we send the result. We report the attempt number, success or failure and current success streak. This includes expected points lost and whether you chose a top discard, even if you declined discard quality for regular play.",
    "When we can identify first mastery of a practice record, we report the number of tries, the original discard's expected loss and the total expected loss on failed retries, even if you declined discard quality. We include seconds since the first try when known. The number of tries counts retries only. We use this and the practice reports above to see whether practice helps and where players give up, so practice can improve.",
    "A random ID for each practice record joins its retries and its mastery. When you turn analytics off, we try to remove this ID so later reports are not linked to earlier ones. Another copy of the trainer on this site, such as a preview, keeps its own tally and may still hold its ID. Practice counts, losses and elapsed times can include play and practice while analytics was off, or before you accepted these measurements.",
    "If data fails to load, we report which kind failed. The categories are scoring tables (discard and pegging), uncertainty estimates and opening plays. We use this to find and fix loading failures sooner, so the trainer works when you open it.",
    // Play a hand (#1043) can join this version only if its events and disclosure ship together.
  ],
  quality:
    "If you allow discard quality measurements, we can report your role (dealer or pone) and whether you chose a top discard. We include the expected points lost compared with the best discard and the measurement version. We report this when results appear.",
  scope: `If you accept the new measurements, Google Analytics may also receive the details below. ${discardQualityRequirement}`,
  storage:
    "Even with analytics off, we try to save your tally in this browser. It includes hands, discards, results, decision times, card sorting and dates of retries. While practice tracking is allowed, it also includes practice identifiers and dates of first attempts and mastery. We keep lifetime totals and up to 10,000 decisions, 10,000 skips, 10,000 practice records and details of 1,000 recent retries. If storage fills up, progress may be lost on reload. Turning analytics off keeps the tally. Clearing site data removes the stored tally and choices. Game links and browser history can still contain hands and discards. History entries can also indicate that a hand came from a drill and hold decision times, sorting choices, a random hand ID and permission flags.",
  updateChoice:
    "If you already use analytics, we ask about additions since your last answer. Declining keeps your earlier choices. You can allow the additions later in Analytics Settings. If you declined analytics, we leave it off.",
  withdrawal:
    "Use Disable analytics in Analytics Settings. We try to remove visible Google Analytics cookies and reload this page without analytics. Other open tabs with analytics loaded also reload when they detect the change in browser storage. If this tab cannot save your choice, it turns analytics off here and shows a notice. This does not delete data already received. Turning analytics back on can resume measurements you allowed before.",
};
