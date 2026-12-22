import { writeFile } from "node:fs/promises";
import { relative, sep } from "node:path";

/**
 * Record every test outcome for the known-failure gate. `known-failures.mjs`
 * sets the destination and judges the result after the run.
 *
 * @implements {import("vitest/node").Reporter}
 */
export default class KnownFailuresReporter {
  /**
   * @param {ReadonlyArray<import("vitest/node").TestModule>} modules
   * @param {ReadonlyArray<import("vitest/node").SerializedError>} errors
   * @param {import("vitest/node").TestRunEndReason} reason
   */
  async onTestRunEnd(modules, errors, reason) {
    const files = modules.map((module) => {
      // Import, collection and hook failures do not belong to any test case.
      const scopes = new Set();
      if (module.errors().length > 0) scopes.add("");
      for (const suite of module.children.allSuites())
        if (suite.errors().length > 0) scopes.add(suite.fullName);
      return {
        name: relative(process.cwd(), module.moduleId).split(sep).join("/"),
        state: module.state(),
        errorScopes: [...scopes],
        tests: [...module.children.allTests()].map((test) => [
          test.fullName,
          test.result().state,
        ]),
      };
    });
    await writeFile(
      process.env.REA_TEST_OUTCOME_PATH ?? "test-outcome.json",
      JSON.stringify({
        version: 1,
        reason,
        unhandledErrors: errors.map((error) => String(error.message)),
        files,
      }),
    );
  }
}
