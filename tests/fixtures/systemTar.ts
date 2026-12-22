// Git Bash tar parses absolute Windows drive letters as remote hosts.
export const systemTar =
  process.platform === "win32"
    ? process.env.SystemRoot + "/System32/tar.exe"
    : "tar";
