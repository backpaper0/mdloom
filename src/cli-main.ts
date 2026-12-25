import { readFile, writeFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { parseArgs } from "node:util";
import { type RenderOutputOptions, renderOutput } from "./output.js";
import {
  DEFAULT_HOST,
  isLoopbackHost,
  openBrowser,
  type Preview,
  startPreview,
} from "./preview/index.js";
import { DEFAULT_THEME_CSS, getThemeCss, listThemeNames } from "./theme.js";

const USAGE = `usage: mdloom <input.md> -o <output.html> [--theme <name>] [--css <path>] [--font <path>] [--toc]
       mdloom preview <input.md> [--theme <name>] [--css <path>] [--font <path>] [--toc] [--port <number>] [--host <address>] [--open]
       mdloom theme list
       mdloom theme css [name]`;

/** 未知のTheme名を指定された際のエラーメッセージを組み立てる。 */
function unknownThemeError(name: string): string {
  return `mdloom: unknown theme "${name}" (available: ${listThemeNames().join(", ")})`;
}

/** `mdloom theme list` / `mdloom theme css [name]` サブコマンドを処理する。 */
function runTheme(argv: readonly string[]): number {
  const [subcommand, name] = argv;

  if (subcommand === "list") {
    process.stdout.write(`${listThemeNames().join("\n")}\n`);
    return 0;
  }

  if (subcommand === "css") {
    const themeName = name ?? "default";
    const css = getThemeCss(themeName);
    if (css === undefined) {
      console.error(unknownThemeError(themeName));
      return 1;
    }
    process.stdout.write(css);
    return 0;
  }

  console.error(USAGE);
  return 1;
}

/** 変換とPreviewで共通の、Outputの内容を決めるオプション。 */
const OUTPUT_OPTIONS = {
  theme: { type: "string" },
  css: { type: "string" },
  font: { type: "string" },
  toc: { type: "boolean" },
  help: { type: "boolean", short: "h" },
} as const;

/** `--theme`と`--css`を検証し、使うThemeのCSSを返す。誤りがあれば例外を投げる。 */
function resolveThemeCss(values: { theme?: string; css?: string }): string {
  if (values.theme === undefined) {
    return DEFAULT_THEME_CSS;
  }
  if (values.css !== undefined) {
    throw new Error("mdloom: --theme and --css cannot be used together");
  }
  const css = getThemeCss(values.theme);
  if (css === undefined) {
    throw new Error(unknownThemeError(values.theme));
  }
  return css;
}

/** `--port`の値を検証する。0は「空いているポートを使う」を表す。 */
function parsePort(value: string): number {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port > 65535) {
    throw new Error(`mdloom: invalid port "${value}"`);
  }
  return port;
}

/** `mdloom preview`サブコマンドを処理する。SIGINTかSIGTERMを受けるまで終了しない。 */
async function runPreview(argv: readonly string[]): Promise<number> {
  let parsed: ReturnType<typeof parsePreviewArgs>;
  try {
    parsed = parsePreviewArgs(argv);
  } catch (error) {
    console.error(`mdloom: ${(error as Error).message}\n${USAGE}`);
    return 1;
  }
  const { values, positionals } = parsed;

  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }

  const input = positionals[0];
  if (!input || positionals.length > 1) {
    console.error(USAGE);
    return 1;
  }

  let output: RenderOutputOptions;
  let port: number | undefined;
  try {
    output = {
      input,
      themeCss: resolveThemeCss(values),
      cssPath: values.css,
      fontPath: values.font,
      toc: values.toc,
    };
    port = values.port === undefined ? undefined : parsePort(values.port);
  } catch (error) {
    console.error((error as Error).message);
    return 1;
  }

  const host = values.host ?? DEFAULT_HOST;
  let preview: Preview;
  try {
    // 指定ミスは待っても直らないため、変換エラーと違ってここで終了する。
    for (const path of [input, values.css, values.font]) {
      if (path) {
        await readFile(path);
      }
    }
    preview = await startPreview({
      output,
      host,
      port,
      logger: {
        info: (message) => process.stdout.write(`${message}\n`),
        error: (message) => console.error(message),
      },
    });
  } catch (error) {
    console.error(`mdloom: ${(error as Error).message}`);
    return 1;
  }

  const stopped = new Promise<void>((resolve) => {
    process.once("SIGINT", resolve);
    process.once("SIGTERM", resolve);
  });

  const [url, ...otherUrls] = previewUrls(host, preview.port);
  process.stdout.write(`Preview: ${url}\n`);
  for (const other of otherUrls) {
    process.stdout.write(`         ${other}\n`);
  }
  if (!isLoopbackHost(host)) {
    console.error(
      "mdloom: warning: the Preview is reachable from other machines on the network",
    );
  }
  if (values.open) {
    openBrowser(url, () => {
      console.error("mdloom: warning: could not open a browser");
    });
  }

  await stopped;
  await preview.close();
  return 0;
}

function parsePreviewArgs(argv: readonly string[]) {
  return parseArgs({
    args: argv as string[],
    options: {
      ...OUTPUT_OPTIONS,
      port: { type: "string" },
      host: { type: "string" },
      open: { type: "boolean" },
    },
    allowPositionals: true,
  });
}

/** Previewを開けるURL。全アドレスで待ち受ける場合は、他のマシン向けのURLも含める。 */
function previewUrls(host: string, port: number): [string, ...string[]] {
  if (host !== "0.0.0.0" && host !== "::") {
    return [`http://${host.includes(":") ? `[${host}]` : host}:${port}/`];
  }
  const addresses = Object.values(networkInterfaces())
    .flatMap((entries) => entries ?? [])
    .filter(({ family, internal }) => family === "IPv4" && !internal);
  return [
    `http://localhost:${port}/`,
    ...addresses.map(({ address }) => `http://${address}:${port}/`),
  ];
}

/**
 * Runs the mdloom CLI. Returns the process exit code rather than calling
 * `process.exit` so the entry point (`cli.ts`) stays a thin wrapper and this
 * is straightforward to exercise in tests.
 */
export async function run(argv: readonly string[]): Promise<number> {
  if (argv[0] === "theme") {
    return runTheme(argv.slice(1));
  }
  if (argv[0] === "preview") {
    return runPreview(argv.slice(1));
  }

  let values: {
    output?: string;
    theme?: string;
    css?: string;
    font?: string;
    toc?: boolean;
    help?: boolean;
  };
  let positionals: string[];
  try {
    ({ values, positionals } = parseArgs({
      args: argv as string[],
      options: {
        output: { type: "string", short: "o" },
        ...OUTPUT_OPTIONS,
      },
      allowPositionals: true,
    }));
  } catch (error) {
    console.error(`mdloom: ${(error as Error).message}\n${USAGE}`);
    return 1;
  }

  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }

  const input = positionals[0];
  if (!input || !values.output) {
    console.error(USAGE);
    return 1;
  }

  let themeCss: string;
  try {
    themeCss = resolveThemeCss(values);
  } catch (error) {
    console.error((error as Error).message);
    return 1;
  }

  try {
    const html = await renderOutput({
      input,
      themeCss,
      cssPath: values.css,
      fontPath: values.font,
      toc: values.toc,
    });
    await writeFile(values.output, html, "utf-8");
    return 0;
  } catch (error) {
    console.error(`mdloom: ${(error as Error).message}`);
    return 1;
  }
}
