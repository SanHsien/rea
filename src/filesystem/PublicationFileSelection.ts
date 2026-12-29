import type { BigIntStats, Stats } from "node:fs";
import { lstat } from "node:fs/promises";
import { systemCodeFromError } from "../kernel/reportedSystemCode.js";
import { sameRegularFileState } from "./RegularFile.js";

/** Check the selected entry at its name without following a replacement symlink. */
export const publicationPathMatchesSelection = async (
  path: string,
  selected: Stats | BigIntStats | undefined,
): Promise<boolean> => {
  let named: Stats | BigIntStats;
  try {
    named = await lstat(path, { bigint: typeof selected?.ino === "bigint" });
  } catch (cause: unknown) {
    if (systemCodeFromError(cause) === "ENOENT") return selected === undefined;
    throw cause;
  }
  return (
    selected !== undefined &&
    !named.isSymbolicLink() &&
    sameRegularFileState(selected, named)
  );
};
