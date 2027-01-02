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

// Combined ranges from Dependabot #9, #12, #13, #25, #26, #39, #48 and #66-#69.
const vulnerableRanges = [
  { name: "minimatch", range: ">=7.0.0 <=11.0.7" },
  { name: "glob", range: "<15.0.14" },
  { name: "ws", range: ">=8.0.0 <8.23.4" },
  { name: "semver", range: "<5.7.3 || >=7.0.0 <7.8.6" },
] as const;

describe("dependency advisories", () => {
  it.each(vulnerableRanges)(
    "keeps every locked $name outside the advisory range $range",
    async ({ name, range }) => {
      const lock = JSON.parse(
        await readFile("package-lock.json", "utf8"),
      ) as Lockfile;
      const entries = installedEntries(lock, name);

      expect(entries.length).toBeGreaterThan(0);
      const vulnerable = entries.filter(([, version]) =>
        satisfies(version, range),
      );
      expect(vulnerable).toEqual([]);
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
