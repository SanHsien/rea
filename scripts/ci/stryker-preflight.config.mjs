/**
 * Windows preflight for `stryker.config.mjs`. Stryker's Vitest runner requires a
 * fully green dry run, so run the same suite through the known-failure gate.
 * Mutation targets and the TypeScript checker stay as configured.
 */
import base from "../../stryker.config.mjs";

// The Vitest runner plugin is not loaded here, so drop its options.
const options = { ...base };
delete options.vitest;

export default {
  ...options,
  testRunner: "command",
  commandRunner: {
    command:
      "node scripts/ci/known-failures.mjs run --report test-outcome-preflight.json -- npx vitest run --config vitest.reverse-tools.config.ts --reporter=default",
  },
  plugins: ["@stryker-mutator/typescript-checker"],
  coverageAnalysis: "off",
  dryRunTimeoutMinutes: 15,
};
