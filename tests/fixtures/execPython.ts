import {
  execFileSync,
  type ExecFileSyncOptionsWithStringEncoding,
} from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createTestTempDirectory } from "./temporaryDirectory.js";

/** Keep the exported Python helpers out of the host command-line size limit. */
export const execPython = async (
  args: string[],
  options: ExecFileSyncOptionsWithStringEncoding,
): Promise<string> => {
  const directory = await createTestTempDirectory("rea-export-python-");
  const script = join(directory, "fixture.py");
  const codeIndex = args.indexOf("-c");
  const program = args[codeIndex + 1];
  if (codeIndex < 0 || program === undefined)
    throw new Error("Python fixture requires -c and a program");
  await writeFile(script, program, "utf8");
  return execFileSync(
    process.platform === "win32" ? "python" : "python3",
    [
      "-X",
      "utf8",
      ...args.slice(0, codeIndex),
      script,
      ...args.slice(codeIndex + 2),
    ],
    options,
  );
};
