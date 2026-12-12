import { ANALYTICS_RELEASE_DATE } from "./analyticsRelease";

/*
 * The privacy policy's own version, stored with the answer given to it. A
 * policy that widens collection can then ask again for the part it added
 * without discarding the answer already given to the narrower one.
 */
export const PRIVACY_POLICY_VERSION: string = ANALYTICS_RELEASE_DATE;
