// The day this analytics release shipped. Frozen: stored grants are dated against it.
export const ANALYTICS_RELEASE_DATE = "2026-12-22";
// The day the Play a hand events were disclosed, frozen the same way.
export const PLAY_RELEASE_DATE = "2026-12-29";

const whyDisclosure =
  "Why: to see how well people discard and play and whether they improve, so we can improve the advice where players lose the most points. We may also show you how your results compare with combined results from other players, drawn from enough people that no individual can be picked out. We also see which features people use and which data fails to load.";
const firstVisitWhy =
  "Why: to help you discard and play better, see what gets used, and fix load errors.";
const discardQualityRequirement =
  "Expected points lost by discarding, top-discard choices and card sorting need discard-quality permission. Practice success or failure does not.";

export const consentCopy = {
  additions: `Allow whatever you have not already: sorting, other-role loss, practice retries, feature use, Play a hand, installed mode and load failures? ${discardQualityRequirement}`,
  disabled: "Analytics is disabled on this page.",
  enable:
    "Turning it on allows cookies and measurements in this policy, except those you declined separately.",
  firstVisit: `Google Analytics stays off unless you accept. If you do, Google sets 13-month cookies and receives: the expected points each discard costs you (also in the other role), sorting, practice results joined by a random ID, feature use, Play a hand use and results, installed-app use and load errors. ${firstVisitWhy} Google never gets cards.`,
  playUpdate:
    "May Google Analytics also measure how you use Play a hand, including when it fails to load, the points you and the bot score, and the expected points your pegging loses? If you allow discard quality, also the expected points your discards lose there. Google never gets cards. Declining keeps your earlier choices.",
  update: `May Google Analytics also measure the expected points each discard costs you, card and analysis sorting, loss in the other role, practice retries joined by a random ID, feature use, Play a hand use, scores and expected pegging points lost, installed-app use and load errors? ${discardQualityRequirement} ${whyDisclosure} Google never gets cards. Declining keeps your earlier choices.`,
};

export const analyticsCopy = {
  changes:
    "This update adds Play a hand: your steps through each hand, your seat, the points you and the bot score, and the expected points your discard and pegging lose.",
  choice:
    "You can use the trainer without analytics. Google Analytics stays off until you accept or turn it on in Analytics Settings.",
  interactions:
    "We record when you start a hand, use Deal or Exit drill, select or deselect cards, and enter or leave a two-card discard selection. We report a drill hand or a restored hand whose drill status is unknown only while you allow practice tracking. This includes selections before you confirm a practice discard, even if the answers never appear. If you turn on analytics during a hand or allow practice tracking during a drill, we can report the hand already in progress and your interactions from that point on. We send a random ID for the hand (it does not identify you), how many cards are selected, and how many two-card selections have been counted in that hand, including any restored from a link or history. We report how the hand and analysis started. We say whether a seed generated the hand and whether you chose interactively before this hand's answers appeared in the current view. The analysis count can include earlier choices made before you gave permission.",
  measurements: [
    "We report how your cards were sorted when you finished a discard or opened a link with a discard selected. We use this to see which sorting features people use. We also report how many expected points the same choice would cost if you had been the other of dealer and pone. We use this to see how often a costly discard may come from mixing up whose crib it is, and so whether to make that clearer in the trainer.",
    "When you sort the analysis, we report the column and direction with the hand's random ID. We use this to see which analysis features people use.",
    "When we report a hand starting, we include whether the browser shows the trainer in standalone mode, as in an installed app. We identify drill hands and manually entered hands by how they started. We use this to see how often people use the trainer as an installed app.",
    "When the tally appears, we report the numbers of decisions and skipped hands. When you open Quality trend, we report the decision count and whether it is filtered to dealer, pone or both.",
    "We report when you open Enter cards or the Practice queue. For the queue we count the hands and how many you have mastered.",
    "We report when you request a practice hand from the chart. When you start a drill, we report whether you came from the chart or queue and the queue size.",
    "For a saved retry, we check practice permission when you commit the retry and when we send the result. We report the attempt number, success or failure and current success streak. If you allow discard quality, this includes expected points lost and whether you chose a top discard.",
    "When we can identify first mastery of a practice record, we report the number of tries. If you allow discard quality, we add the original discard's expected loss and the total expected loss on failed retries. We include seconds since the first try when known. The number of tries counts retries only. We use this and the practice reports above to see how much people use practice.",
    "A random ID for each practice record joins its retries and its mastery. When you turn analytics off, we try to remove this ID so later reports are not linked to earlier ones. Another copy of the trainer on this site, such as a preview, keeps its own tally and may still hold its ID. Practice counts, losses and elapsed times can include play and practice while analytics was off, or before you accepted these measurements.",
    "If data fails to load, we report which kind failed. The categories are scoring tables (discard and pegging), the simulation uncertainty estimates (behind the ± figures and the “Within noise” label) and opening plays. We use this to find loading failures sooner.",
    "In Play a hand, we report when you open it, deal, discard and finish a hand, tap a card to see the count, and open the analysis or one of its discards in the trainer. We send whether you opened it with the button or a link, whether you're dealer or pone, a random ID for each opening and each hand, the pegging points and total points you and the bot scored, the expected points your pegging lost against the bot when every play can be rated, and whether dealing or the bot's play failed to load. If you allow discard quality, we also send the expected points your discard lost. Each figure for points lost carries a measurement version. We use this to see whether people finish hands, whether they check the count or open the analysis, and how well they discard and peg against the bot.",
  ],
  quality:
    "If you allow discard quality measurements, we can report your role (dealer or pone) and whether you chose a top discard. We include the expected points lost compared with the best discard and the measurement version. We report this when results appear.",
  scope: `Google Analytics may also receive the details below. Some were added on December 22 or December 29, 2026. If you accepted analytics before an addition, we send it only after you accept it too. ${discardQualityRequirement}`,
  storage:
    "Even with analytics off, we try to save your tally in this browser. It includes hands, discards, results, decision times, card sorting and dates of retries. While practice tracking is allowed, it also includes practice identifiers and dates of first attempts and mastery. We keep lifetime totals and up to 10,000 decisions, 10,000 skips, 10,000 practice records and details of 1,000 recent retries. Play a hand also keeps your plays and discards that cost points, with the cards involved, up to the newest 500 of each. Play a hand also keeps the points each finished hand lost, and when it was recorded, up to the newest 1,000. If storage fills up, progress may be lost on reload. Turning analytics off keeps the tally. Clearing site data removes the stored tally and choices. Game links and browser history can still contain hands and discards. History entries can also indicate that a hand came from a drill and hold decision times, sorting choices, a random hand ID and permission flags.",
  updateChoice:
    "If you already use analytics, we ask about additions since your last answer. Declining keeps your earlier choices. You can allow the additions later in Analytics Settings. If you declined analytics, we leave it off.",
  withdrawal:
    "Use Disable analytics in Analytics Settings. We try to remove visible Google Analytics cookies and reload this page without analytics. Other open tabs with analytics loaded also reload when they detect the change in browser storage. If this tab cannot save your choice, it turns analytics off here and shows a notice. This does not delete data already received. Turning analytics back on can resume measurements you allowed before.",
};
