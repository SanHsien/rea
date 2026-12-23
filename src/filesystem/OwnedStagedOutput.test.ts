import * as fs from "node:fs/promises";
import { join } from "node:path";

import { expect, it, vi } from "vitest";

import { createTestTempDirectory } from "../../tests/fixtures/temporaryDirectory.js";
import { OwnedFileHandle } from "./OwnedFileHandle.js";
import { OwnedStagedOutput } from "./OwnedStagedOutput.js";

// Adjacent NTFS file IDs that round to the same JavaScript number.
const OWNED_ID = 12947848935380747n;
const FOREIGN_ID = 12947848935380748n;

const withId = <Stats extends { ino: number | bigint }>(
  stats: Stats,
  id: bigint,
): Stats => {
  stats.ino = typeof stats.ino === "bigint" ? id : Number(id);
  return stats;
};

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    lstat: async (...args: Parameters<typeof actual.lstat>) => {
      const stats = await actual.lstat(...args);
      return String(args[0]).endsWith("content")
        ? withId(stats, FOREIGN_ID)
        : stats;
    },
  };
});

it("keeps a foreign file whose ID differs only beyond number precision", async () => {
  expect(Number(OWNED_ID)).toBe(Number(FOREIGN_ID));
  const directory = join(
    await createTestTempDirectory("rea-staged-id-"),
    "stage",
  );
  await fs.mkdir(directory);
  const content = join(directory, "content");
  const handle = await fs.open(content, "wx");
  const stat = handle.stat.bind(handle) as (
    options?: object,
  ) => Promise<{ ino: number | bigint }>;
  handle.stat = (async (options?: object) =>
    withId(await stat(options), OWNED_ID)) as typeof handle.stat;
  const output = await OwnedStagedOutput.create(directory);
  output.setFile(new OwnedFileHandle(handle));

  await expect(output.close()).rejects.toMatchObject({
    code: "identity_changed",
  });
  await expect(fs.access(content)).resolves.toBeUndefined();
});

it("stays serializable while cleanup retains it", async () => {
  const directory = await createTestTempDirectory("rea-staged-json-");
  const output = await OwnedStagedOutput.create(directory);

  expect(JSON.parse(JSON.stringify(output))).toEqual({ directory });
  await output.close();
});
