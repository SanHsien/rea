import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { expect, it, vi } from "vitest";

import { Deadline } from "../domain/deadline.js";
import type { KunaSelectedSpec } from "./KunaConfiguration.js";
import { identifyKunaExternalSpecs } from "./KunaSpecIdentity.js";
import { createTestTempDirectory } from "../../tests/fixtures/temporaryDirectory.js";

const ids = vi.hoisted(() => new Map<string, bigint>());

vi.mock("node:fs/promises", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...fs,
    async lstat(path: string, options?: { bigint?: boolean }) {
      const stats = await fs.lstat(path, options);
      const ino = ids.get(resolve(path));
      return ino === undefined
        ? stats
        : Object.assign(stats, {
            dev: options?.bigint ? 1n : 1,
            ino: options?.bigint ? ino : Number(ino),
          });
    },
  };
});

it("keeps adjacent NTFS directory IDs distinct beyond Number precision", async () => {
  const root = await createTestTempDirectory("rea-kuna-id-");
  await mkdir(join(root, "first"));
  await mkdir(join(root, "second"));

  const firstId = 9_007_199_254_740_992n;
  expect(Number(firstId)).toBe(Number(firstId + 1n));
  ids.set(resolve(root), 1n);
  ids.set(resolve(root, "first"), firstId);
  ids.set(resolve(root, "second"), firstId + 1n);

  const spec: KunaSelectedSpec = { variable: "KUNA_SPECS", path: root };
  const records = await identifyKunaExternalSpecs([spec], {
    operation: "test:kuna-spec-identity",
    deadline: {
      setting: "REA_KUNA_PROJECT_TIMEOUT_MS",
      ms: 5_000,
      source: "runtime",
    },
    budget: Deadline.after(5_000),
    platform: process.platform,
    retainFailedClose: () => {
      throw new Error("unexpected failed close");
    },
  });

  expect(records).toEqual([
    {
      variable: "KUNA_SPECS",
      path: root,
      status: "identified",
      sha256: expect.any(String),
    },
  ]);
});
