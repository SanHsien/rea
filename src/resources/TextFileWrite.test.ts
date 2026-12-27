import * as fs from "node:fs/promises";
import { join } from "node:path";

import { expect, it, vi } from "vitest";

import { createTestTempDirectory } from "../../tests/fixtures/temporaryDirectory.js";
import { ArtifactResourceScope } from "./ArtifactResourceScope.js";
import { writeTextFile } from "./TextFileWrite.js";

// Adjacent NTFS file IDs that round to the same JavaScript number.
const TARGET_ID = 12947848935380747n;
const OUTPUT_ID = 12947848935380748n;

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    stat: async (...args: Parameters<typeof actual.stat>) => {
      const stats = await actual.stat(...args);
      const path = String(args[0]);
      const id = path.endsWith("target.bin")
        ? TARGET_ID
        : path.endsWith("output.txt")
          ? OUTPUT_ID
          : undefined;
      if (stats !== undefined && id !== undefined)
        stats.ino = typeof stats.ino === "bigint" ? id : Number(id);
      return stats;
    },
  };
});

it("does not mistake another file for the open target when IDs differ only beyond number precision", async () => {
  expect(Number(TARGET_ID)).toBe(Number(OUTPUT_ID));
  const directory = await createTestTempDirectory("rea-overwrite-id-");
  const target = join(directory, "target.bin");
  const output = join(directory, "output.txt");
  await fs.writeFile(target, "target");
  await fs.writeFile(output, "old");
  const resources = new ArtifactResourceScope();
  const overwrite = { exceptOpenTarget: [target] };

  expect(
    await writeTextFile("new", output, overwrite, resources),
  ).toMatchObject({ ok: true });
  expect(await fs.readFile(output, "utf8")).toBe("new");
  expect(
    await writeTextFile("new", target, overwrite, resources),
  ).toMatchObject({ ok: false });
  expect(await fs.readFile(target, "utf8")).toBe("target");
});
