/** Native test programs for paths that execute a downloaded or copied binary directly. */
import { Buffer } from "node:buffer";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

/** Reuse builds within a test file; the caller releases them in afterAll. */
export function executableFixture() {
  let dir: string | undefined;
  const builds = new Map<string, string>();
  const recent = new Map<string, Buffer>();
  return {
    build(source: string): Buffer {
      // POSIX can execute a Bun script directly; Windows needs a native PE executable.
      if (process.platform !== "win32")
        return Buffer.from(`#!/usr/bin/env bun\n${source}`);
      const key = createHash("sha256").update(source).digest("hex");
      const cached = recent.get(key);
      if (cached !== undefined) return cached;
      dir ??= mkdtempSync(join(tmpdir(), "touko test executable-"));
      const entry = join(dir, `${key}.ts`);
      const program = join(
        dir,
        `${key}${process.platform === "win32" ? ".exe" : ""}`,
      );
      if (!builds.has(key)) {
        writeFileSync(entry, source);
        execFileSync(
          "bun",
          ["build", "--compile", "--target=bun", entry, "--outfile", program],
          {
            timeout: 60_000,
            stdio: "pipe",
          },
        );
        builds.set(key, program);
      }
      const bytes = readFileSync(program);
      // Each compiled Bun carries its runtime; keep only two in memory at a time.
      if (recent.size >= 2) recent.delete(recent.keys().next().value!);
      recent.set(key, bytes);
      return bytes;
    },
    close(): void {
      builds.clear();
      recent.clear();
      if (dir !== undefined) {
        rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
        dir = undefined;
      }
    },
  };
}
