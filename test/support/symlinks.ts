import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

export const directoryLinkType =
  process.platform === "win32" ? "junction" : "dir";

/** File symlinks on Windows require Developer Mode or elevated privileges. */
export function canSymlinkFiles(): boolean {
  const dir = mkdtempSync(join(tmpdir(), "touko-symlink-probe-"));
  try {
    writeFileSync(join(dir, "target"), "");
    symlinkSync(join(dir, "target"), join(dir, "link"), "file");
    return true;
  } catch (error) {
    if (
      ["EPERM", "EACCES", "ENOSYS"].includes(
        (error as NodeJS.ErrnoException).code ?? "",
      )
    )
      return false;
    throw error;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
