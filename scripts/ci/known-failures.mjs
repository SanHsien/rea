/**
 * Known Windows test failures. Every test still runs; a run passes only when
 * each failure it reports is already listed.
 *
 *   known-failures.mjs run [--report PATH] -- COMMAND...
 *   known-failures.mjs update [--allow-additions] REPORT...
 */
import { existsSync, realpathSync } from "node:fs";
import { appendFile, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { fileURLToPath } from "node:url";

import { spawn } from "cross-spawn";
import { z } from "zod";

export const KNOWN_FAILURES_PATH = fileURLToPath(
  new URL("./known-failures-windows.json", import.meta.url),
);
const REPORTER = "./scripts/ci/known-failures-reporter.mjs";

const namesByFile = z.record(z.string(), z.array(z.string()));
const knownSchema = z.strictObject({
  fileErrors: namesByFile,
  tests: namesByFile,
});
const outcomeSchema = z.object({
  version: z.literal(1),
  reason: z.string(),
  unhandledErrors: z.array(z.string()),
  files: z.array(
    z.object({
      name: z.string().min(1),
      state: z.string(),
      errorScopes: z.array(z.string()),
      tests: z.array(z.tuple([z.string(), z.string()])),
    }),
  ),
});

export const parseKnownFailures = (value) => knownSchema.parse(value);
export const parseTestOutcome = (value) => outcomeSchema.parse(value);

const escapePattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
// A path may appear with either separator, or JSON-escaped.
const pathPattern = (path) =>
  path
    .split(/[\\/]+/u)
    .map(escapePattern)
    .join(String.raw`[\\/]+`);
const temporaryDirectories = () => {
  const directory = tmpdir();
  try {
    return [...new Set([directory, realpathSync.native(directory)])];
  } catch {
    return [directory];
  }
};

/** Replace the parts of a test name that change between runs or checkouts. */
export const normalizeTestName = (name, root = process.cwd()) => {
  let normalized = name.replace(
    new RegExp(pathPattern(root), "giu"),
    () => "<root>",
  );
  for (const directory of [
    ...temporaryDirectories().map(pathPattern),
    String.raw`[A-Z]:[\\/]+Users[\\/]+[^\\/"']+[\\/]+AppData[\\/]+Local[\\/]+Temp`,
    String.raw`(?<![\w.])/tmp`,
  ])
    normalized = normalized.replace(
      new RegExp(String.raw`${directory}[\\/]+[^\\/"'\s]+`, "giu"),
      () => "<tmp>",
    );
  return normalized.replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/giu,
    "<uuid>",
  );
};

const tally = (values) => {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
};
const INCOMPLETE = new Set(["queued", "pending", "run"]);
const COVERAGE_FAILURE = /Coverage for .+ does not meet .*threshold/u;

/** Failures, file errors and listed entries that no longer fail, per file. */
const compareFile = (file, known, root) => {
  const tests = file.tests.map(([name, state]) => [
    normalizeTestName(name, root),
    state,
  ]);
  const compare = (observed, listed) => {
    const actual = tally(observed);
    const expected = tally(listed);
    const unlisted = [];
    let matched = 0;
    for (const [name, count] of actual) {
      matched += Math.min(count, expected.get(name) ?? 0);
      for (let extra = expected.get(name) ?? 0; extra < count; extra += 1)
        unlisted.push(name);
    }
    const absent = [];
    for (const [name, count] of expected)
      for (let extra = actual.get(name) ?? 0; extra < count; extra += 1)
        absent.push(name);
    return { matched, unlisted, absent };
  };
  const failed = tests.filter(([, state]) => state === "failed");
  return {
    tests,
    failures: compare(
      failed.map(([name]) => name),
      known.tests[file.name] ?? [],
    ),
    errors: compare(
      file.errorScopes.map((scope) => normalizeTestName(scope, root)),
      known.fileErrors[file.name] ?? [],
    ),
  };
};

const describeEntry = (file, name) =>
  name === "" ? `${file} (file level)` : `${file} > ${name}`;

/** Decide whether one finished test command is acceptable. */
export const judgeTestOutcome = ({
  outcome,
  known,
  exitCode = 0,
  coverageFailed = false,
  root = process.cwd(),
  exists = (file) => existsSync(resolve(root, file)),
}) => {
  const problems = [];
  const stale = [];
  let knownTests = 0;
  let knownFileErrors = 0;
  if (exitCode !== 0 && exitCode !== 1)
    problems.push(`Test command ended abnormally: ${String(exitCode)}`);
  if (coverageFailed) problems.push("Coverage thresholds were not met");
  if (outcome === undefined) {
    problems.push("The test command produced no report");
    return { ok: false, problems, stale, knownTests, knownFileErrors };
  }
  if (!["passed", "failed"].includes(outcome.reason))
    problems.push(`Test run did not finish: ${outcome.reason}`);
  if (outcome.files.every((file) => file.tests.length === 0))
    problems.push("The report contains no tests");
  for (const message of outcome.unhandledErrors)
    problems.push(`Unhandled error: ${message.split("\n")[0]}`);
  let failures = 0;
  const reported = new Set();
  for (const file of outcome.files) {
    reported.add(file.name);
    if (
      INCOMPLETE.has(file.state) ||
      file.tests.some(([, state]) => INCOMPLETE.has(state))
    )
      problems.push(`Unfinished test file: ${file.name}`);
    const result = compareFile(file, known, root);
    knownTests += result.failures.matched;
    knownFileErrors += result.errors.matched;
    const fileFailures =
      result.failures.matched +
      result.failures.unlisted.length +
      result.errors.matched +
      result.errors.unlisted.length;
    failures += fileFailures;
    if (file.state === "failed" && fileFailures === 0)
      problems.push(`Test file failed without a recorded cause: ${file.name}`);
    for (const name of result.failures.unlisted)
      problems.push(`New failure: ${describeEntry(file.name, name)}`);
    for (const scope of result.errors.unlisted)
      problems.push(`New file error: ${describeEntry(file.name, scope)}`);
    for (const name of result.failures.absent) {
      const states = result.tests
        .filter(([candidate]) => candidate === name)
        .map(([, state]) => state);
      // A file that failed to load or set up says nothing about its tests.
      if (file.errorScopes.length > 0 && !states.includes("passed")) continue;
      const status =
        states.length === 0
          ? "gone"
          : states.includes("passed")
            ? "passing"
            : "skipped";
      stale.push(`${status}: ${describeEntry(file.name, name)}`);
    }
    for (const scope of result.errors.absent)
      stale.push(`passing: ${describeEntry(file.name, scope)}`);
  }
  // A shard reports only its own files; a deleted file is never reported.
  for (const list of [known.tests, known.fileErrors])
    for (const file of Object.keys(list))
      if (!reported.has(file) && !exists(file)) stale.push(`gone: ${file}`);
  if (exitCode === 1 && failures === 0 && problems.length === 0)
    problems.push("Test command failed without a reported test failure");
  return {
    ok: problems.length === 0,
    problems,
    stale: [...new Set(stale)],
    knownTests,
    knownFileErrors,
  };
};

const sortedEntries = (map) =>
  Object.fromEntries(
    [...map]
      .filter(([, names]) => names.length > 0)
      .sort(([left], [right]) => (left < right ? -1 : 1))
      .map(([file, names]) => [file, names.sort()]),
  );

/**
 * Rebuild the list from CI reports. Entries are only removed unless additions
 * are explicitly allowed; files no report covers keep their entries.
 */
export const updateKnownFailures = ({
  outcomes,
  known,
  allowAdditions = false,
  root = process.cwd(),
  exists = (file) => existsSync(resolve(root, file)),
}) => {
  const results = new Map();
  for (const outcome of outcomes)
    for (const file of outcome.files) {
      const list = results.get(file.name) ?? [];
      list.push({ file, ...compareFile(file, known, root) });
      results.set(file.name, list);
    }
  const added = [];
  const removed = [];
  const refused = [];
  const rebuild = (section) => {
    const next = new Map();
    const names = new Set([...Object.keys(known[section]), ...results.keys()]);
    for (const name of names) {
      const listed = tally(known[section][name] ?? []);
      const reports = results.get(name) ?? [];
      const observed = new Map();
      for (const { file, tests } of reports) {
        const counts = tally(
          section === "tests"
            ? tests
                .filter(([, state]) => state === "failed")
                .map(([test]) => test)
            : file.errorScopes.map((scope) => normalizeTestName(scope, root)),
        );
        for (const [entry, count] of counts)
          observed.set(entry, Math.max(count, observed.get(entry) ?? 0));
      }
      const entries = [];
      for (const entry of new Set([...listed.keys(), ...observed.keys()])) {
        const before = listed.get(entry) ?? 0;
        const seen = observed.get(entry) ?? 0;
        // Without a report that could have run it, keep the entry unless its
        // file no longer exists.
        const covered =
          reports.length > 0 &&
          (section === "fileErrors" ||
            reports.some(
              ({ file, tests }) =>
                file.errorScopes.length === 0 ||
                tests.some(
                  ([test, state]) => test === entry && state === "passed",
                ),
            ));
        let after = covered ? Math.min(before, seen) : before;
        if (reports.length === 0 && !exists(name)) after = 0;
        if (seen > before) {
          if (allowAdditions) after = seen;
          for (let index = before; index < seen; index += 1)
            (allowAdditions ? added : refused).push(describeEntry(name, entry));
        }
        for (let index = after; index < before; index += 1)
          removed.push(describeEntry(name, entry));
        for (let index = 0; index < after; index += 1) entries.push(entry);
      }
      next.set(name, entries);
    }
    return sortedEntries(next);
  };
  const next = {
    fileErrors: rebuild("fileErrors"),
    tests: rebuild("tests"),
  };
  return { known: next, added, removed, refused };
};

export const serializeKnownFailures = (known) =>
  `${JSON.stringify(known, null, 2)}\n`;

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const countEntries = (list) =>
  Object.values(list).reduce((total, names) => total + names.length, 0);

const LIST_LIMIT = 50;
const bounded = (lines) => [
  ...lines.slice(0, LIST_LIMIT).map((line) => `  ${line}`),
  ...(lines.length > LIST_LIMIT
    ? [`  … ${String(lines.length - LIST_LIMIT)} more`]
    : []),
];

const runCommand = (command, environment) =>
  new Promise((resolveResult, reject) => {
    const child = spawn(command[0], command.slice(1), {
      stdio: ["inherit", "pipe", "pipe"],
      env: environment,
    });
    let coverageFailed = false;
    const forward = (source, destination) => {
      let pending = "";
      source.on("data", (chunk) => {
        destination.write(chunk);
        const lines = (pending + chunk.toString()).split("\n");
        pending = lines.pop() ?? "";
        coverageFailed ||= [...lines, pending].some((line) =>
          COVERAGE_FAILURE.test(stripVTControlCharacters(line)),
        );
      });
    };
    forward(child.stdout, process.stdout);
    forward(child.stderr, process.stderr);
    child.once("error", reject);
    child.once("close", (code, signal) => {
      resolveResult({ exitCode: code ?? signal, coverageFailed });
    });
  });

const run = async (arguments_) => {
  let report = "test-outcome.json";
  if (arguments_[0] === "--report") report = arguments_.splice(0, 2)[1];
  if (arguments_[0] === "--") arguments_.shift();
  if (report === undefined || arguments_.length === 0)
    throw new Error("Usage: run [--report PATH] -- COMMAND...");
  // npm consumes options that are not separated from the script name.
  if (arguments_[0] === "npm" && !arguments_.includes("--"))
    arguments_.push("--");
  const outcomePath = resolve(report);
  await rm(outcomePath, { force: true });
  const known = parseKnownFailures(await readJson(KNOWN_FAILURES_PATH));
  const { exitCode, coverageFailed } = await runCommand(
    [...arguments_, `--reporter=${REPORTER}`],
    { ...process.env, REA_TEST_OUTCOME_PATH: outcomePath },
  );
  let outcome;
  try {
    outcome = parseTestOutcome(await readJson(outcomePath));
  } catch (cause) {
    console.error(cause instanceof Error ? cause.message : String(cause));
  }
  const verdict = judgeTestOutcome({
    outcome,
    known,
    exitCode,
    coverageFailed,
  });
  const summary = [
    `Known failures: ${String(verdict.knownTests)} tests, ${String(verdict.knownFileErrors)} file errors.`,
    ...(verdict.stale.length
      ? [
          `Listed entries that no longer fail (remove them): ${String(verdict.stale.length)}`,
          ...bounded(verdict.stale),
        ]
      : []),
    ...(verdict.problems.length
      ? [
          `Not accepted: ${String(verdict.problems.length)}`,
          ...bounded(verdict.problems),
        ]
      : ["Accepted: no failure outside the list."]),
  ].join("\n");
  // Test names are repository-controlled text; keep them out of the workflow
  // command channel.
  console.log(summary.replaceAll("::", ": :"));
  if (process.env.GITHUB_STEP_SUMMARY)
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      `## Known-failure gate\n\n\`\`\`text\n${summary.replaceAll("```", "'''")}\n\`\`\`\n`,
    );
  process.exitCode = verdict.ok ? 0 : 1;
};

const update = async (arguments_) => {
  const allowAdditions = arguments_.includes("--allow-additions");
  const reports = arguments_.filter((value) => value !== "--allow-additions");
  if (reports.length === 0 || reports.some((value) => value.startsWith("-")))
    throw new Error("Usage: update [--allow-additions] REPORT...");
  const outcomes = [];
  for (const path of reports)
    outcomes.push(parseTestOutcome(await readJson(path)));
  const result = updateKnownFailures({
    outcomes,
    known: parseKnownFailures(await readJson(KNOWN_FAILURES_PATH)),
    allowAdditions,
  });
  await writeFile(
    KNOWN_FAILURES_PATH,
    serializeKnownFailures(result.known),
    "utf8",
  );
  console.log(
    [
      `Listed: ${String(countEntries(result.known.tests))} tests, ${String(countEntries(result.known.fileErrors))} file errors.`,
      `Removed: ${String(result.removed.length)}`,
      ...bounded(result.removed),
      `Added: ${String(result.added.length)}`,
      ...bounded(result.added),
      ...(result.refused.length
        ? [
            `Not added without --allow-additions: ${String(result.refused.length)}`,
            ...bounded(result.refused),
          ]
        : []),
    ].join("\n"),
  );
  if (result.refused.length) process.exitCode = 2;
};

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [mode, ...arguments_] = process.argv.slice(2);
  try {
    if (mode === "run") await run(arguments_);
    else if (mode === "update") await update(arguments_);
    else throw new Error("Expected run or update");
  } catch (cause) {
    console.error(cause instanceof Error ? cause.message : String(cause));
    process.exitCode = 1;
  }
}
