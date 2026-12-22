import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Windows cannot execute extensionless shebang scripts via execFile.
export function ghFixtureEnvironment(bin: string) {
  if (process.platform !== "win32") return {};
  const preload = fileURLToPath(new URL("./ghFixture.mjs", import.meta.url));
  return {
    NODE_OPTIONS: '--require "' + preload.replaceAll("\\", "/") + '"',
    REA_TEST_GH: join(bin, "gh"),
  };
}
