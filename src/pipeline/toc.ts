import GithubSlugger from "github-slugger";
import type { Element, ElementContent, Root as HastRoot } from "hast";
import type { Heading, Root as MdastRoot, Nodes } from "mdast";
import { toString as mdastToString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";

/** Heading depths listed in the Table of Contents (h1 is the document title). */
const TOC_MIN_DEPTH = 2;
const TOC_MAX_DEPTH = 3;
const TOC_TITLE = "目次";

export interface HeadingEntry {
  readonly depth: number;
  /**
   * The heading's plain text (inline formatting and links dropped, line
   * breaks turned into a space).
   */
  readonly text: string;
  readonly id: string;
}

/**
 * Gives every heading in the mdast tree a GitHub-compatible slug `id`
 * (always, regardless of `--toc`, so in-document `#anchor` links work), and
 * returns the headings in document order for building a Table of Contents.
 */
export function assignHeadingIds(tree: MdastRoot): HeadingEntry[] {
  const slugger = new GithubSlugger();
  const entries: HeadingEntry[] = [];

  visit(tree, "heading", (node: Heading) => {
    const id = slugger.slug(mdastToString(node));
    node.data = {
      ...node.data,
      hProperties: { ...node.data?.hProperties, id },
    };
    entries.push({ depth: node.depth, text: headingText(node), id });
  });

  return entries;
}

/** Like `mdastToString`, but keeps the words around a line break apart. */
function headingText(heading: Heading): string {
  return mdastToString(breaksToSpaces(heading)).replace(/\s+/g, " ").trim();
}

function breaksToSpaces(node: Nodes): Nodes {
  if (node.type === "break") {
    return { type: "text", value: " " };
  }
  if ("children" in node) {
    return { ...node, children: node.children.map(breaksToSpaces) } as Nodes;
  }
  return node;
}

/**
 * Inserts a Table of Contents `<nav class="mdloom-toc">` for the h2–h3
 * headings into the hast tree: right after the first element if it is an h1,
 * otherwise at the very start. Does nothing when there are no h2–h3 headings.
 */
export function insertToc(
  tree: HastRoot,
  headings: readonly HeadingEntry[],
): void {
  const entries = headings.filter(
    ({ depth }) => depth >= TOC_MIN_DEPTH && depth <= TOC_MAX_DEPTH,
  );
  if (entries.length === 0) {
    return;
  }

  const nav = element("nav", { className: ["mdloom-toc"] }, [
    element("p", { className: ["mdloom-toc-title"] }, [text(TOC_TITLE)]),
    buildList(entries),
  ]);

  const firstElementIndex = tree.children.findIndex(
    (child) => child.type === "element",
  );
  const first = tree.children[firstElementIndex];
  if (first?.type === "element" && first.tagName === "h1") {
    tree.children.splice(firstElementIndex + 1, 0, text("\n"), nav);
  } else {
    tree.children.unshift(nav, text("\n"));
  }
}

/**
 * Builds a nested `<ul>`: an h3 nests under the preceding h2, while an h3
 * with no preceding h2 is listed at the top level.
 */
function buildList(entries: readonly HeadingEntry[]): Element {
  const topItems: Element[] = [];
  let currentTop: { depth: number; item: Element; sublist?: Element } | null =
    null;

  for (const entry of entries) {
    const item = element("li", {}, [
      element("a", { href: `#${entry.id}` }, [text(entry.text)]),
    ]);
    if (currentTop !== null && entry.depth > currentTop.depth) {
      if (currentTop.sublist === undefined) {
        currentTop.sublist = element("ul", {}, []);
        currentTop.item.children.push(currentTop.sublist);
      }
      currentTop.sublist.children.push(item);
    } else {
      topItems.push(item);
      currentTop = { depth: entry.depth, item };
    }
  }

  return element("ul", {}, topItems);
}

function element(
  tagName: string,
  properties: Element["properties"],
  children: ElementContent[],
): Element {
  return { type: "element", tagName, properties, children };
}

function text(value: string): ElementContent {
  return { type: "text", value };
}
