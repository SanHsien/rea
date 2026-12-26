import { execFile } from "node:child_process";
import {
  copyFile,
  mkdir,
  readFile,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { describe, expect, it } from "vitest";
import { parse } from "yaml";

import {
  judgeTestOutcome,
  KNOWN_FAILURES_PATH,
  normalizeTestName,
  parseKnownFailures,
  parseTestOutcome,
  serializeKnownFailures,
  updateKnownFailures,
  type KnownFailures,
  type TestOutcome,
} from "../../scripts/ci/known-failures.mjs";
import { createTestTempDirectory } from "../fixtures/temporaryDirectory.js";

const execute = promisify(execFile);
const repository = fileURLToPath(new URL("../../", import.meta.url));

const file = (
  name: string,
  tests: readonly (readonly [string, string])[],
  errorScopes: readonly string[] = [],
): TestOutcome["files"][number] => ({
  name,
  state:
    errorScopes.length > 0 || tests.some(([, state]) => state === "failed")
      ? "failed"
      : "passed",
  errorScopes,
  tests,
});
const outcome = (
  files: TestOutcome["files"],
  overrides: Partial<TestOutcome> = {},
): TestOutcome => ({
  version: 1,
  reason: files.some(({ state }) => state === "failed") ? "failed" : "passed",
  unhandledErrors: [],
  files,
  ...overrides,
});
const known: KnownFailures = {
  fileErrors: { "tests/setup.test.ts": [""] },
  tests: { "tests/a.test.ts": ["suite > listed"] },
};
const listedRun = outcome([
  file("tests/a.test.ts", [
    ["suite > listed", "failed"],
    ["suite > fine", "passed"],
  ]),
  file("tests/setup.test.ts", [["never ran", "skipped"]], [""]),
]);
const judge = (
  value: TestOutcome | undefined,
  input: { exitCode?: number | string; coverageFailed?: boolean } = {},
) =>
  judgeTestOutcome({
    outcome: value,
    known,
    exitCode: 1,
    exists: () => true,
    ...input,
  });

describe("known-failure verdict", () => {
  it("accepts a run whose failures and file errors are all listed", () => {
    expect(judge(listedRun)).toEqual({
      ok: true,
      problems: [],
      stale: [],
      knownTests: 1,
      knownFileErrors: 1,
    });
  });

  it.each([
    [
      "an unlisted failure",
      outcome([file("tests/a.test.ts", [["suite > new", "failed"]])]),
      {},
      "New failure: tests/a.test.ts > suite > new",
    ],
    [
      "a listed name failing in another file",
      outcome([file("tests/b.test.ts", [["suite > listed", "failed"]])]),
      {},
      "New failure: tests/b.test.ts > suite > listed",
    ],
    [
      "one more same-named failure than listed",
      outcome([
        file("tests/a.test.ts", [
          ["suite > listed", "failed"],
          ["suite > listed", "failed"],
        ]),
      ]),
      {},
      "New failure: tests/a.test.ts > suite > listed",
    ],
    [
      "an unlisted import or collection error",
      outcome([file("tests/a.test.ts", [], [""]), ...listedRun.files]),
      {},
      "New file error: tests/a.test.ts (file level)",
    ],
    [
      "an unlisted suite hook error in a listed file",
      outcome([
        file("tests/setup.test.ts", [["never ran", "skipped"]], ["suite"]),
      ]),
      {},
      "New file error: tests/setup.test.ts > suite",
    ],
    [
      "an unhandled error beside listed failures",
      outcome(listedRun.files, { unhandledErrors: ["boom\nstack"] }),
      {},
      "Unhandled error: boom",
    ],
    [
      "an interrupted run",
      outcome(listedRun.files, { reason: "interrupted" }),
      {},
      "Test run did not finish: interrupted",
    ],
    [
      "an unfinished test",
      outcome([file("tests/a.test.ts", [["suite > fine", "pending"]])]),
      {},
      "Unfinished test file: tests/a.test.ts",
    ],
    [
      "a failed file without a recorded cause",
      outcome([
        {
          name: "tests/a.test.ts",
          state: "failed",
          errorScopes: [],
          tests: [],
        },
        ...listedRun.files,
      ]),
      {},
      "Test file failed without a recorded cause: tests/a.test.ts",
    ],
    [
      "a report without files",
      outcome([]),
      { exitCode: 0 },
      "The report contains no tests",
    ],
    [
      "a report without tests",
      outcome([file("tests/a.test.ts", [])]),
      { exitCode: 0 },
      "The report contains no tests",
    ],
    ["a missing report", undefined, {}, "The test command produced no report"],
    [
      "a crashed test command",
      listedRun,
      { exitCode: 134 },
      "Test command ended abnormally: 134",
    ],
    [
      "a signalled test command",
      listedRun,
      { exitCode: "SIGKILL" },
      "Test command ended abnormally: SIGKILL",
    ],
    [
      "a failing command without a failing test",
      outcome([file("tests/a.test.ts", [["suite > fine", "passed"]])]),
      {},
      "Test command failed without a reported test failure",
    ],
    [
      "unmet coverage thresholds beside listed failures",
      listedRun,
      { coverageFailed: true },
      "Coverage thresholds were not met",
    ],
  ])("rejects %s", (_name, value, input, problem) => {
    const verdict = judge(value, input);
    expect(verdict.ok).toBe(false);
    expect(verdict.problems).toContain(problem);
  });

  it("reports listed entries that no longer fail without rejecting the run", () => {
    const verdict = judgeTestOutcome({
      outcome: outcome([
        file("tests/a.test.ts", [["suite > listed", "passed"]]),
        file("tests/setup.test.ts", [["ran", "passed"]]),
      ]),
      known: {
        fileErrors: known.fileErrors,
        tests: {
          "tests/a.test.ts": ["suite > listed", "suite > renamed"],
          "tests/deleted.test.ts": ["gone"],
          "tests/other-shard.test.ts": ["not reported here"],
        },
      },
      exists: (path) => path !== "tests/deleted.test.ts",
    });
    expect(verdict.ok).toBe(true);
    expect(verdict.stale).toEqual([
      "passing: tests/a.test.ts > suite > listed",
      "gone: tests/a.test.ts > suite > renamed",
      "passing: tests/setup.test.ts (file level)",
      "gone: tests/deleted.test.ts",
    ]);
  });
});

it("replaces checkout paths, temporary directories and UUIDs in test names", () => {
  const root = "D:\\a\\rea\\rea";
  expect(
    normalizeTestName(
      `reads D:/a/rea/rea/src and ${JSON.stringify("D:\\a\\rea\\rea\\dist")}`,
      root,
    ),
  ).toBe(String.raw`reads <root>/src and "<root>\\dist"`);
  expect(
    normalizeTestName(`writes ${join(tmpdir(), "rea-Ab12Cd")}/out`, root),
  ).toBe("writes <tmp>/out");
  expect(
    normalizeTestName(
      String.raw`C:\Users\runneradmin\AppData\Local\Temp\rea-x9 and /tmp/rea-y7`,
      root,
    ),
  ).toBe("<tmp> and <tmp>");
  expect(
    normalizeTestName("run 3f2504e0-4f89-11d3-9a0c-0305e82c3301", root),
  ).toBe("run <uuid>");
  const stable = "prints 9007199254740993.0 for /tmpfs and src/a.test.ts";
  expect(normalizeTestName(stable, root)).toBe(stable);
});

describe("known-failure list update", () => {
  const listed: KnownFailures = {
    fileErrors: {},
    tests: {
      "tests/a.test.ts": ["fixed", "still failing"],
      "tests/unreported.test.ts": ["kept"],
      "tests/deleted.test.ts": ["dropped"],
    },
  };
  const report = outcome([
    file("tests/a.test.ts", [
      ["fixed", "passed"],
      ["still failing", "failed"],
      ["new", "failed"],
    ]),
  ]);
  const update = (allowAdditions: boolean) =>
    updateKnownFailures({
      outcomes: [report],
      known: listed,
      allowAdditions,
      exists: (path) => path !== "tests/deleted.test.ts",
    });

  it("only removes entries unless additions are allowed", () => {
    const result = update(false);
    expect(result.known.tests).toEqual({
      "tests/a.test.ts": ["still failing"],
      "tests/unreported.test.ts": ["kept"],
    });
    expect(result.added).toEqual([]);
    expect(result.refused).toEqual(["tests/a.test.ts > new"]);
    expect(result.removed).toEqual([
      "tests/a.test.ts > fixed",
      "tests/deleted.test.ts > dropped",
    ]);
  });

  it("adds observed failures only when asked", () => {
    const result = update(true);
    expect(result.known.tests["tests/a.test.ts"]).toEqual([
      "new",
      "still failing",
    ]);
    expect(result.added).toEqual(["tests/a.test.ts > new"]);
    expect(result.refused).toEqual([]);
  });

  it("keeps an entry that any report still shows failing", () => {
    const other = outcome([file("tests/a.test.ts", [["fixed", "failed"]])]);
    expect(
      updateKnownFailures({
        outcomes: [report, other],
        known: listed,
        exists: () => true,
      }).known.tests["tests/a.test.ts"],
    ).toEqual(["fixed", "still failing"]);
  });

  it("keeps test entries of a file that failed to set up", () => {
    const result = updateKnownFailures({
      outcomes: [
        outcome([file("tests/a.test.ts", [["fixed", "skipped"]], [""])]),
      ],
      known: listed,
      allowAdditions: true,
      exists: () => true,
    });
    expect(result.known.tests["tests/a.test.ts"]).toEqual([
      "fixed",
      "still failing",
    ]);
    expect(result.known.fileErrors).toEqual({ "tests/a.test.ts": [""] });
  });
});

it("keeps the committed list parseable and sorted", async () => {
  const text = await readFile(KNOWN_FAILURES_PATH, "utf8");
  const list = parseKnownFailures(JSON.parse(text));
  const sorted = (section: KnownFailures["tests"]) =>
    Object.fromEntries(
      Object.keys(section)
        .sort()
        .map((name) => [name, [...section[name]!].sort()]),
    );
  expect(text.replaceAll("\r\n", "\n")).toBe(
    serializeKnownFailures({
      fileErrors: sorted(list.fileErrors),
      tests: sorted(list.tests),
    }),
  );
});

it("routes every CI test command on Windows through the gate", async () => {
  const workflow = parse(
    await readFile(join(repository, ".github/workflows/ci.yml"), "utf8"),
  ) as { jobs: Record<string, { steps?: { run?: string }[] }> };
  const testCommand =
    /npm run test:(?:fast|built|ci:|coverage)|(?:npx|npm exec --) vitest |scripts\/ci\/test-group\.mjs/u;
  const commands = Object.values(workflow.jobs)
    .flatMap((job) => job.steps ?? [])
    .map((step) => step.run?.replaceAll("\n", " ") ?? "")
    .filter((run) => testCommand.test(run));
  expect(commands.length).toBeGreaterThanOrEqual(9);
  for (const command of commands)
    expect(command).toContain("node scripts/ci/known-failures.mjs run ");
});

// The reporter is the only source of what the gate sees, so drive it with the
// installed Vitest rather than a hand-written module graph.
it("gates a real Vitest run with import, hook, test and unhandled failures", async () => {
  const root = await createTestTempDirectory("rea-known-failures-");
  const scripts = join(root, "scripts", "ci");
  await mkdir(scripts, { recursive: true });
  for (const name of ["known-failures.mjs", "known-failures-reporter.mjs"])
    await copyFile(join(repository, "scripts/ci", name), join(scripts, name));
  await symlink(
    join(repository, "node_modules"),
    join(root, "node_modules"),
    "junction",
  );
  // The junction shares the parent runner's node_modules/.vitest-cache. Without a
  // lockfile here, an enabled module cache would clear it under running tests.
  await writeFile(
    join(root, "vitest.config.mjs"),
    "export default { test: { fsModuleCache: false, globals: true, include: ['*.test.js'] } };\n",
  );
  await writeFile(
    join(root, "failing.test.js"),
    "describe('suite', () => { it('fails', () => expect(1).toBe(2)); it('passes', () => {}); });\n",
  );
  await writeFile(
    join(root, "hook.test.js"),
    "describe('setup', () => { beforeAll(() => { throw new Error('hook'); }); it('never', () => {}); });\n",
  );
  await writeFile(join(root, "import.test.js"), "throw new Error('load');\n");
  const list = join(scripts, "known-failures-windows.json");
  const gate = () =>
    execute(
      process.execPath,
      [
        join(scripts, "known-failures.mjs"),
        "run",
        "--report",
        "outcome.json",
        "--",
        process.execPath,
        join(root, "node_modules/vitest/vitest.mjs"),
        "run",
      ],
      { cwd: root, env: { ...process.env, GITHUB_STEP_SUMMARY: "" } },
    );
  await writeFile(list, serializeKnownFailures({ fileErrors: {}, tests: {} }));
  await expect(gate()).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringContaining("New failure: failing.test.js > suite"),
  });

  const report = parseTestOutcome(
    JSON.parse(await readFile(join(root, "outcome.json"), "utf8")),
  );
  const listed = updateKnownFailures({
    outcomes: [report],
    known: { fileErrors: {}, tests: {} },
    allowAdditions: true,
    root,
  }).known;
  expect(listed).toEqual({
    fileErrors: { "hook.test.js": ["setup"], "import.test.js": [""] },
    tests: { "failing.test.js": ["suite > fails"] },
  });
  await writeFile(list, serializeKnownFailures(listed));
  await expect(gate()).resolves.toMatchObject({
    stdout: expect.stringContaining("Known failures: 1 tests, 2 file errors."),
  });

  await writeFile(
    join(root, "unhandled.test.js"),
    "it('leaks', async () => { void Promise.reject(new Error('leaked')); await new Promise((r) => setTimeout(r, 20)); });\n",
  );
  await expect(gate()).rejects.toMatchObject({
    code: 1,
    stdout: expect.stringContaining("Unhandled error: leaked"),
  });
}, 120_000);
