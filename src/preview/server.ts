import { randomUUID } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { type RenderOutputOptions, renderOutput } from "../output.js";
import {
  buildClientScript,
  EVENTS_PATH,
  type PreviewState,
} from "./client-script.js";
import { DependencyWatcher } from "./dependency-watcher.js";

export const DEFAULT_HOST = "localhost";
export const DEFAULT_PORT = 4000;
/** How many ports to try from `DEFAULT_PORT` when `--port` isn't given. */
const PORT_ATTEMPTS = 100;

const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "::1"];

export interface PreviewLogger {
  info(message: string): void;
  error(message: string): void;
}

export interface PreviewOptions {
  readonly output: Omit<RenderOutputOptions, "onDependency">;
  readonly host?: string;
  /** Used as is, failing if taken. If omitted, the first free port from 4000. */
  readonly port?: number;
  readonly logger: PreviewLogger;
}

export interface Preview {
  readonly port: number;
  close(): Promise<void>;
}

export function isLoopbackHost(host: string): boolean {
  return LOOPBACK_HOSTS.includes(host.toLowerCase());
}

/**
 * Serves the Document as it would look in the Output, and keeps open pages in
 * step with it. Conversion errors don't stop the Preview: pages keep showing
 * the last good result with the error on top.
 */
export async function startPreview({
  output,
  host = DEFAULT_HOST,
  port,
  logger,
}: PreviewOptions): Promise<Preview> {
  const session = randomUUID();
  let revision = 0;
  let html: string | undefined;
  let error: string | null = null;
  const subscribers = new Set<ServerResponse>();

  const version = () => `${session}:${revision}`;
  const stateMessage = () => {
    const state: PreviewState = { version: version(), error };
    return `data: ${JSON.stringify(state)}\n\n`;
  };

  const watcher = new DependencyWatcher(
    () => void rebuild(),
    (message) => logger.error(`mdloom: warning: ${message}`),
  );

  async function build(): Promise<void> {
    const startedAt = performance.now();
    watcher.beginRead();
    try {
      const next = await renderOutput({
        ...output,
        onDependency: (path) => watcher.add(path),
      });
      if (next !== html) {
        html = next;
        revision++;
      }
      error = null;
      const elapsed = Math.round(performance.now() - startedAt);
      logger.info(`[${timestamp()}] updated (${elapsed} ms)`);
    } catch (cause) {
      error = errorMessage(cause);
      logger.error(`[${timestamp()}] mdloom: ${error}`);
    }
    for (const subscriber of subscribers) {
      subscriber.write(stateMessage());
    }
  }

  let building = false;
  let changedWhileBuilding = false;
  /** Never runs two builds at once; changes during one lead to one more. */
  async function rebuild(): Promise<void> {
    if (building) {
      changedWhileBuilding = true;
      return;
    }
    building = true;
    do {
      changedWhileBuilding = false;
      await build();
      watcher.endRead(error === null);
    } while (changedWhileBuilding);
    building = false;
  }

  function handle(request: IncomingMessage, response: ServerResponse): void {
    // Without this, a website could point its own domain at 127.0.0.1 and
    // read the Document through the visitor's browser (DNS rebinding).
    if (isLoopbackHost(host) && !hasLoopbackHostHeader(request)) {
      respond(
        response,
        403,
        "mdloom: this host name is not allowed; use localhost or --host\n",
      );
      return;
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      respond(response, 405, "mdloom: method not allowed\n");
      return;
    }

    const path = request.url?.split("?")[0];
    if (path === "/") {
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      response.end(injectScript(html ?? EMPTY_PAGE, version()));
    } else if (path === EVENTS_PATH && request.method === "GET") {
      response.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
      });
      response.write(`retry: 1000\n${stateMessage()}`);
      subscribers.add(response);
      response.on("close", () => subscribers.delete(response));
    } else {
      respond(response, 404, "mdloom: not found\n");
    }
  }

  // A page reconnecting after a restart may arrive before the first build is
  // done. Making it wait avoids a detour via the empty page, which would lose
  // its scroll position.
  const firstBuild = Promise.withResolvers<void>();
  const server = createServer((request, response) => {
    void firstBuild.promise.then(() => handle(request, response));
  });
  try {
    await listen(server, host, port);
    await rebuild();
    firstBuild.resolve();
  } catch (cause) {
    watcher.close();
    server.close();
    throw cause;
  }

  return {
    port: (server.address() as AddressInfo).port,
    close: () =>
      new Promise((resolve) => {
        watcher.close();
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

/** Shown until the Document converts for the first time. */
const EMPTY_PAGE = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<title>mdloom preview</title>
</head>
<body>
</body>
</html>
`;

function injectScript(html: string, version: string): string {
  const end = html.lastIndexOf("</body>");
  return `${html.slice(0, end)}<script>\n${buildClientScript(version)}\n</script>\n${html.slice(end)}`;
}

function respond(response: ServerResponse, status: number, body: string): void {
  response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(body);
}

function hasLoopbackHostHeader(request: IncomingMessage): boolean {
  const name = (request.headers.host ?? "")
    .replace(/:\d+$/, "")
    .replace(/^\[(.*)\]$/, "$1");
  return isLoopbackHost(name);
}

async function listen(
  server: Server,
  host: string,
  port: number | undefined,
): Promise<void> {
  if (port !== undefined) {
    await listenOnce(server, host, port);
    return;
  }
  const last = DEFAULT_PORT + PORT_ATTEMPTS - 1;
  for (let candidate = DEFAULT_PORT; candidate <= last; candidate++) {
    try {
      await listenOnce(server, host, candidate);
      return;
    } catch (cause) {
      if (
        (cause as NodeJS.ErrnoException).code !== "EADDRINUSE" ||
        candidate === last
      ) {
        throw cause;
      }
    }
  }
}

function listenOnce(server: Server, host: string, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve();
    });
  });
}

function errorMessage(cause: unknown): string {
  const message = cause instanceof Error ? cause.message : String(cause);
  return message.replace(/^mdloom: /, "");
}

function timestamp(): string {
  return new Date().toTimeString().slice(0, 8);
}
