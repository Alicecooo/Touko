import type { HostProgram } from "./types";
import { statSync } from "node:fs";
import { posix, win32 } from "node:path";

const PROGRAM = "touko-host";

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

// A copy of the Windows environment is a plain object, so the casing of `Path` survives in it.
function pathVariable(
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
): string {
  if (platform !== "win32") return env.PATH ?? "";
  const name = Object.keys(env).find((key) => key.toUpperCase() === "PATH");
  return name === undefined ? "" : (env[name] ?? "");
}

/**
 * Where `touko-host` is: `TOUKO_HOST_BIN`, else `touko-host` on `PATH`, else `~/.touko/bin/touko-host`
 * (`touko-host.exe` on Windows). A non-empty `TOUKO_HOST_BIN` is the only place looked at: when it
 * names no file the answer is undefined, not a program found elsewhere.
 */
export function findHostProgram(options: {
  env: NodeJS.ProcessEnv;
  platform: NodeJS.Platform;
  home: string;
}): HostProgram | undefined {
  const { env, platform, home } = options;
  const pinned = env.TOUKO_HOST_BIN;
  if (pinned !== undefined && pinned !== "")
    return isFile(pinned) ? { command: pinned, args: [] } : undefined;
  const onPath = Bun.which(PROGRAM, { PATH: pathVariable(env, platform) });
  if (onPath !== null) return { command: onPath, args: [] };
  const path = platform === "win32" ? win32 : posix;
  const installed = path.join(
    home,
    ".touko",
    "bin",
    platform === "win32" ? `${PROGRAM}.exe` : PROGRAM,
  );
  return isFile(installed) ? { command: installed, args: [] } : undefined;
}
