// Redirect only the fixture process's gh calls. Keep argv and subprocess options intact.
import child from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { promisify } from "node:util";
for (const key of ["execFile", "execFileSync"]) {
  const execute = child[key];
  const redirect =
    (execute) =>
    (file, args, ...options) =>
      file === "gh"
        ? execute(
            process.execPath,
            [process.env.REA_TEST_GH, ...args],
            ...options,
          )
        : execute(file, args, ...options);
  child[key] = redirect(execute);
  const custom = promisify.custom;
  if (execute[custom]) child[key][custom] = redirect(execute[custom]);
}
syncBuiltinESMExports();
