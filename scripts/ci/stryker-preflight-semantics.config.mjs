/** Windows preflight for `stryker.semantics.config.mjs` behind the same gate. */
import base from "../../stryker.semantics.config.mjs";

export default {
  ...base,
  commandRunner: {
    command:
      "node scripts/ci/known-failures.mjs run --report test-outcome-preflight.json -- npx vitest run --config vitest.reverse-tools-semantics.config.ts --reporter=default",
  },
  dryRunTimeoutMinutes: 15,
};
