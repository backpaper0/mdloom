import {
  mkdir,
  mkdtemp,
  readdir,
  rename,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RenderOutputOptions } from "../output.js";
import { EVENTS_PATH, type PreviewState } from "./client-script.js";
import { type Preview, type PreviewOptions, startPreview } from "./server.js";

const PNG = Buffer.from("89504e470d0a1a0a", "hex");

describe("startPreview", () => {
  let dir: string;
  let input: string;
  let preview: Preview | undefined;
  const logger = { info: vi.fn(), error: vi.fn() };

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "mdloom-preview-"));
    input = join(dir, "doc.md");
    logger.info.mockClear();
    logger.error.mockClear();
  });

  afterEach(async () => {
    await preview?.close();
    preview = undefined;
    await rm(dir, { recursive: true, force: true });
  });

  async function start(
    output: Partial<RenderOutputOptions> = {},
    options: Partial<PreviewOptions> = {},
  ): Promise<void> {
    preview = await startPreview({
      output: { input, themeCss: "", ...output },
      host: "127.0.0.1",
      port: 0,
      logger,
      ...options,
    });
  }

  function get(
    path: string,
    headers: Record<string, string> = {},
    method = "GET",
  ): Promise<{ status: number; body: string }> {
    return new Promise((resolve, reject) => {
      const req = request(
        { host: "127.0.0.1", port: preview?.port, path, headers, method },
        (res) => {
          let body = "";
          res.setEncoding("utf-8");
          res.on("data", (chunk) => {
            body += chunk;
          });
          res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
        },
      );
      req.on("error", reject);
      req.end();
    });
  }

  /** The state a newly connected page receives. */
  async function state(): Promise<PreviewState> {
    const response = await fetch(
      `http://127.0.0.1:${preview?.port}${EVENTS_PATH}`,
    );
    const reader = response.body?.getReader();
    const { value } = (await reader?.read()) ?? {};
    await reader?.cancel();
    const data = new TextDecoder().decode(value).match(/^data: (.*)$/m)?.[1];
    return JSON.parse(data ?? "");
  }

  async function expectPage(text: string): Promise<void> {
    await vi.waitFor(
      async () => expect((await get("/")).body).toContain(text),
      { timeout: 3000 },
    );
  }

  async function expectError(text: string | null): Promise<void> {
    await vi.waitFor(
      async () => {
        const { error } = await state();
        if (text === null) {
          expect(error).toBeNull();
        } else {
          expect(error).toContain(text);
        }
      },
      { timeout: 3000 },
    );
  }

  it("serves the Output's HTML with the client script, and writes no file", async () => {
    await writeFile(input, "# Hello\n\n## Section\n");
    await start({ toc: true, themeCss: "body { color: teal; }" });

    const { status, body } = await get("/");

    expect(status).toBe(200);
    expect(body).toContain('<h1 id="hello">Hello</h1>');
    expect(body).toContain("mdloom-toc");
    expect(body).toContain("body { color: teal; }");
    expect(body).toContain((await state()).version);
    expect(await readdir(dir)).toEqual(["doc.md"]);
  });

  it("rebuilds and notifies an open page when the Document changes", async () => {
    await writeFile(input, "before\n");
    await start();
    const { version } = await state();
    const response = await fetch(
      `http://127.0.0.1:${preview?.port}${EVENTS_PATH}`,
    );
    const reader = response.body?.getReader();
    await reader?.read();

    await writeFile(input, "after\n");
    const { value } = (await reader?.read()) ?? {};

    expect(new TextDecoder().decode(value)).not.toContain(version);
    await expectPage("<p>after</p>");
    await reader?.cancel();
  });

  it("keeps following a Document that is saved by replacing the file", async () => {
    await writeFile(input, "one\n");
    await start();

    for (const text of ["two", "three"]) {
      await writeFile(join(dir, "tmp"), `${text}\n`);
      await rename(join(dir, "tmp"), input);
      await expectPage(`<p>${text}</p>`);
    }
  });

  it("follows a Document that is a symlink to another directory", async () => {
    await mkdir(join(dir, "real"));
    await writeFile(join(dir, "real", "doc.md"), "one\n");
    await symlink(join(dir, "real", "doc.md"), input);
    await start();

    await writeFile(join(dir, "real", "doc.md"), "two\n");

    await expectPage("<p>two</p>");
  });

  it("rebuilds when the --css or --font file changes", async () => {
    const cssPath = join(dir, "my.css");
    const fontPath = join(dir, "font.css");
    await writeFile(input, "text\n");
    await writeFile(cssPath, "/* css 1 */");
    await writeFile(fontPath, "/* font 1 */");
    await start({ cssPath, fontPath });

    await writeFile(cssPath, "/* css 2 */");
    await expectPage("/* css 2 */");
    await writeFile(fontPath, "/* font 2 */");
    await expectPage("/* font 2 */");
  });

  it("ignores unrelated files in the same directory", async () => {
    await writeFile(input, "text\n");
    await start();

    await writeFile(join(dir, "other.md"), "other\n");
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(logger.info).toHaveBeenCalledTimes(1);
  });

  it("recovers when missing Images appear, even in a missing directory", async () => {
    await writeFile(input, "![a](img/deep/a.png)\n\n![b](b.png)\n");
    await start();
    await expectError("a.png");

    await mkdir(join(dir, "img", "deep"), { recursive: true });
    await writeFile(join(dir, "img", "deep", "a.png"), PNG);
    await expectError("b.png");
    await writeFile(join(dir, "b.png"), PNG);

    await expectError(null);
    await expectPage("data:image/png;base64");
  });

  it("starts with an error page when the first conversion fails", async () => {
    await writeFile(input, "```vega\n{\n```\n");
    await start();

    expect((await get("/")).status).toBe(200);
    await expectError("JSON");
    expect(logger.error).toHaveBeenCalled();

    await writeFile(input, "fixed\n");
    await expectPage("<p>fixed</p>");
    await expectError(null);
  });

  it("keeps the last good page during an error, without a new version once fixed", async () => {
    await writeFile(input, "good\n");
    await start();
    const { version } = await state();

    await rm(input);
    await expectError("ENOENT");
    expect((await get("/")).body).toContain("<p>good</p>");

    await writeFile(input, "good\n");
    await expectError(null);
    expect((await state()).version).toBe(version);
  });

  it("rejects foreign Host headers on a loopback host", async () => {
    await writeFile(input, "secret\n");
    await start();

    for (const path of ["/", EVENTS_PATH]) {
      const { status, body } = await get(path, { Host: "evil.example:4000" });
      expect(status).toBe(403);
      expect(body).not.toContain("secret");
    }
    for (const host of ["localhost:4000", "127.0.0.1", "[::1]:4000"]) {
      expect((await get("/", { Host: host })).status).toBe(200);
    }
  });

  it("accepts any Host header when exposed with --host", async () => {
    await writeFile(input, "text\n");
    await start({}, { host: "0.0.0.0" });

    expect((await get("/", { Host: "my-machine:4000" })).status).toBe(200);
  });

  it("answers 404 for other paths and 405 for other methods", async () => {
    await writeFile(input, "text\n");
    await start();

    expect((await get("/doc.md")).status).toBe(404);
    expect((await get("/", {}, "POST")).status).toBe(405);
  });

  describe("when a port is taken", () => {
    let blocker: Server;

    beforeEach(async () => {
      blocker = createServer();
      await writeFile(input, "text\n");
    });

    afterEach(async () => {
      await new Promise((resolve) => blocker.close(resolve));
    });

    it("fails if the port was given explicitly", async () => {
      await new Promise<void>((resolve) =>
        blocker.listen(0, "127.0.0.1", resolve),
      );
      const { port } = blocker.address() as AddressInfo;

      await expect(start({}, { port })).rejects.toThrow("EADDRINUSE");
    });

    it("tries the next one if the port was omitted", async () => {
      // 4000 may already be taken on this machine, which serves just as well.
      await new Promise<void>((resolve) => {
        blocker.once("error", () => resolve());
        blocker.listen(4000, "127.0.0.1", resolve);
      });

      await start({}, { port: undefined });

      expect(preview?.port).toBeGreaterThan(4000);
    });
  });
});
