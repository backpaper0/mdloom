import type { Root as MdastRoot } from "mdast";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import { convertBrToBreak } from "./br.js";
import { assignHeadingIds, insertToc } from "./toc.js";

/** Runs the same mdast → hast → HTML steps as `convert.ts`, with or without a TOC. */
function render(markdown: string, toc: boolean): string {
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .parse(markdown) as MdastRoot;
  convertBrToBreak(tree);
  const headings = assignHeadingIds(tree);
  const hastTree = unified().use(remarkRehype).runSync(tree);
  if (toc) {
    insertToc(hastTree, headings);
  }
  return unified().use(rehypeStringify).stringify(hastTree);
}

describe("assignHeadingIds", () => {
  it("ignores <br> when building the id", () => {
    const html = render("## A<br>B\n", false);

    expect(html).toContain('<h2 id="ab">A<br>\nB</h2>');
  });

  it("gives every heading a GitHub-compatible slug id", () => {
    const html = render("# Hello World\n\n## 日本語 の見出し\n", false);

    expect(html).toContain('<h1 id="hello-world">Hello World</h1>');
    expect(html).toContain('<h2 id="日本語-の見出し">日本語 の見出し</h2>');
  });

  it("de-duplicates repeated headings with a numeric suffix", () => {
    const html = render("## Intro\n\n## Intro\n\n## Intro\n", false);

    expect(html).toContain('<h2 id="intro">');
    expect(html).toContain('<h2 id="intro-1">');
    expect(html).toContain('<h2 id="intro-2">');
  });

  it("slugs the plain text of headings with inline formatting", () => {
    const html = render("## Use `code` and **bold**\n", false);

    expect(html).toContain('<h2 id="use-code-and-bold">');
  });
});

describe("insertToc", () => {
  it("lists h2 and h3 headings as a nested list right after a leading h1", () => {
    const html = render(
      "# Title\n\n## A\n\n### A-1\n\n#### deep\n\n## B\n",
      true,
    );

    expect(html).toBe(
      '<h1 id="title">Title</h1>\n' +
        '<nav class="mdloom-toc"><p class="mdloom-toc-title">目次</p>' +
        '<ul><li><a href="#a">A</a><ul><li><a href="#a-1">A-1</a></li></ul></li>' +
        '<li><a href="#b">B</a></li></ul></nav>\n' +
        '<h2 id="a">A</h2>\n<h3 id="a-1">A-1</h3>\n<h4 id="deep">deep</h4>\n<h2 id="b">B</h2>',
    );
  });

  it("puts the TOC at the very start when the document does not begin with an h1", () => {
    const html = render("Intro.\n\n# Title\n\n## A\n", true);

    expect(html.startsWith('<nav class="mdloom-toc">')).toBe(true);
  });

  it("uses the plain text of headings for TOC entries", () => {
    const html = render("## See [docs](https://example.com) and `x`\n", true);

    expect(html).toContain(
      '<li><a href="#see-docs-and-x">See docs and x</a></li>',
    );
  });

  it("lists an h3 that appears before any h2 at the top level", () => {
    const html = render("### Orphan\n\n## A\n", true);

    expect(html).toContain(
      '<ul><li><a href="#orphan">Orphan</a></li><li><a href="#a">A</a></li></ul>',
    );
  });

  it.each([
    ["<br>", "## A<br>B\n"],
    ["<br> surrounded by spaces", "## A <br> B\n"],
    ["<br> inside inline formatting", "## **A<br>B**\n"],
    ["a Markdown hard line break", "A  \nB\n---\n"],
  ])("shows %s in a heading as a single space", (_name, markdown) => {
    const html = render(markdown, true);

    expect(html).toMatch(/<li><a href="#[^"]+">A B<\/a><\/li>/);
  });

  it("outputs nothing when there are no h2 or h3 headings", () => {
    const html = render("# Title\n\n#### deep\n\nBody.\n", true);

    expect(html).not.toContain("mdloom-toc");
  });
});
