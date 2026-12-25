import { readFile } from "node:fs/promises";
import { basename, dirname, extname } from "node:path";
import { buildHtmlDocument } from "./document.js";
import { convertMarkdownToHtml } from "./pipeline/index.js";

export interface RenderOutputOptions {
  /** Path of the Document. */
  readonly input: string;
  /** Theme CSS, used unless `cssPath` replaces it. */
  readonly themeCss: string;
  /** `--css`: a CSS file used instead of the Theme. */
  readonly cssPath?: string;
  /** `--font`: a CSS file layered after the Theme. */
  readonly fontPath?: string;
  /** `--toc`: insert a Table of Contents. */
  readonly toc?: boolean;
  /**
   * Called with the path of every local file the Output depends on, just
   * before that file is read (even if reading it then fails).
   */
  readonly onDependency?: (path: string) => void;
}

/** Reads the Document and everything it depends on, and returns the Output's HTML. */
export async function renderOutput({
  input,
  themeCss,
  cssPath,
  fontPath,
  toc,
  onDependency,
}: RenderOutputOptions): Promise<string> {
  const read = (path: string) => {
    onDependency?.(path);
    return readFile(path, "utf-8");
  };

  const markdown = await read(input);
  const contentHtml = await convertMarkdownToHtml(markdown, dirname(input), {
    toc,
    onImage: onDependency,
  });
  const css = cssPath ? await read(cssPath) : themeCss;
  const fontCss = fontPath ? await read(fontPath) : undefined;

  return buildHtmlDocument({
    title: basename(input, extname(input)),
    contentHtml,
    css,
    fontCss,
    markdownSource: markdown,
  });
}
