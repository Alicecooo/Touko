import { defineConfig } from "vitest/config";
import { forceRerunTriggers } from "../../vitest.shared.ts";

export default defineConfig({
  // The tsconfig extends what `electrobun prepare` generates, a 300MB download the tests have no
  // use for; these sources need none of it to be stripped of their types.
  oxc: { tsconfig: false },
  // `.hutch` holds Electrobun's own sources, tests included.
  test: {
    include: ["test/**/*.test.ts"],
    forceRerunTriggers,
    // Source hosts and compiled job fixtures compete for startup and filesystem resources.
    fileParallelism: false,
    // Real hosts and copied native binaries can take longer under Windows file scanning.
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
