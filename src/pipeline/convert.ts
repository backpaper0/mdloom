import type { Code, Image, Root as MdastRoot } from "mdast";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { convertBrToBreak } from "./br.js";
import {
  type DiagramRequest,
  renderDiagrams,
  renderVegaDiagrams,
  type VegaDiagramRequest,
} from "./diagram.js";
import { highlightCode } from "./highlight.js";
import { embedImage, resolveImagePath } from "./image.js";
import { applyTableDirectives, wrapTables } from "./table.js";
import { assignHeadingIds, insertToc } from "./toc.js";

const MERMAID_LANG = "mermaid";
const VEGA_LANG = "vega";
const VEGA_LITE_LANG = "vega-lite";

export interface ConvertOptions {
  /** Insert a Table of Contents of the h2–h3 headings (`--toc`). */
  readonly toc?: boolean;
  /**
   * Called with the path of every local Image, before any of them is read,
   * so that one unreadable Image doesn't hide the others.
   */
  readonly onImage?: (path: string) => void;
}

interface PendingCodeBlock {
  readonly marker: string;
  readonly code: string;
  readonly lang: string | null;
}

/**
 * Converts a single Markdown document (GFM) into an HTML fragment: Mermaid,
 * Vega, and Vega-Lite fences become inline SVG, other fenced code blocks
 * become Shiki-highlighted `<pre>` blocks, and local Images become embedded
 * `data:` URIs (see `image.ts`) resolved against `baseDir`. Of raw HTML, only
 * `<br>` is kept (see `br.ts`); the rest is dropped, though `mdloom-table`
 * comments control the table after them (see `table.ts`). The result is
 * the converted content only — wrapping it in a full document with a Theme,
 * Diagram Viewer, and Image Viewer is out of scope here. Every heading gets
 * a GitHub-compatible slug `id`; with `options.toc`, a Table of Contents is
 * inserted as well (see `toc.ts`).
 */
export async function convertMarkdownToHtml(
  markdown: string,
  baseDir: string,
  options: ConvertOptions = {},
): Promise<string> {
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .parse(markdown) as MdastRoot;

  const diagramRequests: DiagramRequest[] = [];
  const vegaRequests: VegaDiagramRequest[] = [];
  const pendingCodeBlocks: PendingCodeBlock[] = [];
  const imageNodes: Image[] = [];
  let diagramIndex = 0;
  let codeIndex = 0;

  applyTableDirectives(tree);
  convertBrToBreak(tree);
  const headings = assignHeadingIds(tree);

  visit(tree, "image", (node: Image) => {
    imageNodes.push(node);
  });

  visit(tree, "code", (node: Code) => {
    if (node.lang === MERMAID_LANG) {
      const marker = `mdloom-diagram-${diagramIndex++}`;
      diagramRequests.push({ id: marker, definition: node.value });
      node.data = { hName: "div", hProperties: { className: [], id: marker } };
    } else if (node.lang === VEGA_LANG || node.lang === VEGA_LITE_LANG) {
      const marker = `mdloom-diagram-${diagramIndex++}`;
      const notation = node.lang === VEGA_LITE_LANG ? "vega-lite" : "vega";
      vegaRequests.push({ id: marker, definition: node.value, notation });
      node.data = { hName: "div", hProperties: { className: [], id: marker } };
    } else {
      const marker = `mdloom-code-${codeIndex++}`;
      pendingCodeBlocks.push({
        marker,
        code: node.value,
        lang: node.lang ?? null,
      });
      node.data = { hName: "div", hProperties: { className: [], id: marker } };
    }
  });

  for (const node of imageNodes) {
    const path = resolveImagePath(node.url, baseDir);
    if (path !== undefined) {
      options.onImage?.(path);
    }
  }
  for (const node of imageNodes) {
    const originalUrl = node.url;
    node.url = await embedImage(originalUrl, baseDir);
    if (node.url !== originalUrl) {
      node.data = { hProperties: { className: ["mdloom-image"] } };
    }
  }

  const diagramSvgs = await renderDiagrams(diagramRequests);
  const vegaSvgs = await renderVegaDiagrams(vegaRequests);
  const codeHtml = new Map<string, string>();
  for (const { marker, code, lang } of pendingCodeBlocks) {
    codeHtml.set(marker, await highlightCode(code, lang));
  }

  const hastTree = unified().use(remarkRehype).runSync(tree);
  wrapTables(hastTree);
  if (options.toc) {
    insertToc(hastTree, headings);
  }
  let html = unified().use(rehypeStringify).stringify(hastTree);

  for (const { id } of [...diagramRequests, ...vegaRequests]) {
    const svg = diagramSvgs.get(id) ?? vegaSvgs.get(id);
    if (svg === undefined) {
      throw new Error(
        `mdloom: missing rendered diagram for placeholder "${id}"`,
      );
    }
    html = replacePlaceholder(
      html,
      id,
      `<div class="mdloom-diagram">${svg}</div>`,
    );
  }
  for (const { marker } of pendingCodeBlocks) {
    const highlighted = codeHtml.get(marker);
    if (highlighted === undefined) {
      throw new Error(
        `mdloom: missing highlighted code for placeholder "${marker}"`,
      );
    }
    html = replacePlaceholder(html, marker, highlighted);
  }

  return html;
}

/**
 * The `code` mdast handler always wraps its (possibly overridden) result in
 * `<pre>...</pre>`, and merges its default `className` into our override, so
 * a placeholder div set via `node.data` always renders as
 * `<pre><div class="" id="marker">...</div></pre>`. Content inside the div is
 * HTML-escaped by rehype-stringify, so it can't itself contain an unescaped
 * `</div>`, making the first `</div>` after the opening tag the div's close.
 */
function replacePlaceholder(
  html: string,
  marker: string,
  replacement: string,
): string {
  const openTag = `<pre><div class="" id="${marker}">`;
  const start = html.indexOf(openTag);
  if (start === -1) {
    throw new Error(`mdloom: placeholder not found: ${marker}`);
  }
  const closeTag = "</div></pre>";
  const closeIndex = html.indexOf(closeTag, start + openTag.length);
  if (closeIndex === -1) {
    throw new Error(`mdloom: placeholder not closed: ${marker}`);
  }
  const end = closeIndex + closeTag.length;
  return html.slice(0, start) + replacement + html.slice(end);
}
