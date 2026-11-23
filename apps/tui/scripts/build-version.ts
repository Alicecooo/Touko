/**
 * The version a build of `touko` carries: `TOUKO_TUI_VERSION`, else `TOUKO_DAEMON_VERSION` (the release
 * workflow sets it from the tag for every build), else `dev`. Blank values count as unset.
 */
export function buildVersion(env: NodeJS.ProcessEnv): string {
  return (
    env.TOUKO_TUI_VERSION?.trim() || env.TOUKO_DAEMON_VERSION?.trim() || "dev"
  );
}
