import { readFile } from "node:fs/promises";

import { satisfies } from "semver";
import { describe, expect, it } from "vitest";

interface LockPackage {
  readonly version?: string;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly optionalDependencies?: Readonly<Record<string, string>>;
}

interface Lockfile {
  readonly packages: Readonly<Record<string, LockPackage>>;
}

const installedEntries = (
  lock: Lockfile,
  name: string,
): (readonly [string, string])[] =>
  Object.entries(lock.packages)
    .filter(
      ([path]) =>
        path === `node_modules/${name}` ||
        path.endsWith(`/node_modules/${name}`),
    )
    .flatMap(([path, entry]) =>
      entry.version === undefined ? [] : [[path, entry.version] as const],
    );

const installedVersions = (lock: Lockfile, name: string): string[] =>
  installedEntries(lock, name).map(([, version]) => version);

/** Lock paths whose `name` dependency resolves to the copy at `target`. */
const dependentsOf = (lock: Lockfile, name: string, target: string): string[] =>
  Object.entries(lock.packages)
    .filter(
      ([, entry]) =>
        entry.dependencies?.[name] !== undefined ||
        entry.optionalDependencies?.[name] !== undefined,
    )
    .map(([path]) => path)
    .filter((path) => {
      // Node resolution: the nearest node_modules/<name> at or above the dependent.
      for (let base = path; ;) {
        const candidate = `${base === "" ? "" : `${base}/`}node_modules/${name}`;
        if (lock.packages[candidate] !== undefined) return candidate === target;
        if (base === "") return false;
        const index = base.lastIndexOf("/node_modules/");
        base = index === -1 ? "" : base.slice(0, index);
      }
    })
    .sort();

// Combined ranges from Dependabot #9, #12, #13, #25, #26, #39 and #48.
const vulnerableRanges = [
  { name: "minimatch", range: ">=7.0.0 <=11.0.7" },
  { name: "glob", range: "<=14.0.5" },
  { name: "ws", range: ">=8.0.0 <8.23.0" },
  { name: "semver", range: "<5.7.3 || >=7.0.0 <7.8.6" },
] as const;

/**
 * Accepted exception (docs/DECISIONS.md 2026-11-24): #9 and #25 in the
 * minimatch copy that only frida uses. frida (optional runtime dependency, still
 * `minimatch ^10.0.1` in 17.32.1) calls minimatch only in Device.getProcess(name),
 * and src never calls getProcess. A runtime override cannot fix it because
 * scripts/lib/plugin-package.mjs rejects runtime overrides. The exception holds
 * only while frida is the sole dependent of that copy, and must be removed once
 * frida no longer needs minimatch 10 (ROADMAP.md).
 */
const acceptedExceptions = [
  {
    name: "minimatch",
    path: "node_modules/minimatch",
    dependents: ["node_modules/frida"],
  },
] as const;

const isAccepted = (name: string, path: string): boolean =>
  acceptedExceptions.some(
    (exception) => exception.name === name && exception.path === path,
  );

describe("dependency advisories", () => {
  it.each(vulnerableRanges)(
    "keeps every locked $name outside the advisory range $range",
    async ({ name, range }) => {
      const lock = JSON.parse(
        await readFile("package-lock.json", "utf8"),
      ) as Lockfile;
      const entries = installedEntries(lock, name);

      expect(entries.length).toBeGreaterThan(0);
      const vulnerable = entries.filter(
        ([path, version]) =>
          satisfies(version, range) && !isAccepted(name, path),
      );
      expect(vulnerable).toEqual([]);
    },
  );

  it.each(acceptedExceptions)(
    "limits the accepted $name exception at $path to $dependents and expires it once unneeded",
    async ({ name, path, dependents }) => {
      const lock = JSON.parse(
        await readFile("package-lock.json", "utf8"),
      ) as Lockfile;
      const range = vulnerableRanges.find((entry) => entry.name === name)!;
      const version = lock.packages[path]?.version;

      // Still needed: the copy exists and is inside the advisory range.
      expect(version).toBeDefined();
      expect(satisfies(version!, range.range)).toBe(true);
      // Still contained: nothing besides the recorded dependents reaches it.
      expect(dependentsOf(lock, name, path)).toEqual([...dependents]);
    },
  );

  it("keeps every locked @isaacs/nonrecursive-glob-match within what minimatch 11.0.19 accepts (^1.1.8)", async () => {
    const lock = JSON.parse(
      await readFile("package-lock.json", "utf8"),
    ) as Lockfile;
    const versions = installedVersions(lock, "@isaacs/nonrecursive-glob-match");

    expect(versions.length).toBeGreaterThan(0);
    const outOfRange = versions.filter(
      (version) => !satisfies(version, "^1.1.8"),
    );
    expect(outOfRange).toEqual([]);
  });
});
