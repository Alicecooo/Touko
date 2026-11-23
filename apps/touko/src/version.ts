/**
 * Which build this host is.
 *
 * `apps/touko/scripts/build-host.ts` puts the version and the commit in with `--define`; the
 * version is the one of the daemons it carries. Run from source there is no build, and the host
 * says `dev`, as the daemon does.
 */
import { MIN_DESKTOP } from "@touko/client-contracts/desktop";

declare const TOUKO_HOST_VERSION: string | undefined;
declare const TOUKO_HOST_COMMIT: string | undefined;

export const VERSION: string =
  typeof TOUKO_HOST_VERSION === "string" ? TOUKO_HOST_VERSION : "dev";

// A build outside a git checkout has no commit to name.
const COMMIT: string =
  typeof TOUKO_HOST_COMMIT === "string" ? TOUKO_HOST_COMMIT : "";

/** What `touko-host --version` prints: `touko-host 0.2.0 (37d8188c1234)`. */
export const VERSION_LINE =
  COMMIT === "" ? `touko-host ${VERSION}` : `touko-host ${VERSION} (${COMMIT})`;

/**
 * What `touko-host --version --json` prints. A release publishes it as `touko-host.json`, so the
 * desktop app can see which host it can run before downloading one (`@touko/client-contracts/desktop`).
 */
export const VERSION_JSON: string = JSON.stringify({
  version: VERSION,
  commit: COMMIT,
  minDesktop: MIN_DESKTOP,
});
