import * as fs from "node:fs/promises";

import { expect, it, vi } from "vitest";

import { createTestTempDirectory } from "../../tests/fixtures/temporaryDirectory.js";
import { removeOwnedOutputDirectory } from "./AdbFileStaging.js";

// Adjacent NTFS file IDs that round to the same JavaScript number.
const OWNED_ID = 12947848935380747n;
const FOREIGN_ID = 12947848935380748n;

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    lstat: async (...args: Parameters<typeof actual.lstat>) => {
      const stats = await actual.lstat(...args);
      if (String(args[0]).includes("rea-adb-foreign-"))
        stats.ino =
          typeof stats.ino === "bigint" ? FOREIGN_ID : Number(FOREIGN_ID);
      return stats;
    },
  };
});

it("keeps a replaced folder whose ID differs only beyond number precision", async () => {
  expect(Number(OWNED_ID)).toBe(Number(FOREIGN_ID));
  const directory = await createTestTempDirectory("rea-adb-foreign-");
  const { dev, mode } = await fs.lstat(directory, { bigint: true });

  await expect(
    removeOwnedOutputDirectory(directory, { dev, ino: OWNED_ID, mode }),
  ).rejects.toThrow("refusing to remove");
  await expect(fs.access(directory)).resolves.toBeUndefined();

  await removeOwnedOutputDirectory(directory, { dev, ino: FOREIGN_ID, mode });
  await expect(fs.access(directory)).rejects.toMatchObject({ code: "ENOENT" });
});
