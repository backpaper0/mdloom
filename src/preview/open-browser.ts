import { spawn } from "node:child_process";

/** Opens `url` in the default browser. Failure is only reported, never thrown. */
export function openBrowser(url: string, onFailure: () => void): void {
  const [command, args]: [string, string[]] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["rundll32", ["url.dll,FileProtocolHandler", url]]
        : ["xdg-open", [url]];

  const child = spawn(command, args, { stdio: "ignore", detached: true });
  // A command that can't be started raises "error" and never "exit".
  child.on("error", onFailure);
  child.on("exit", (code) => {
    if (code !== 0) {
      onFailure();
    }
  });
  child.unref();
}
