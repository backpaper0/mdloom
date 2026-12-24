import { describe, expect, it } from "vitest";
import { convertMarkdownToHtml } from "./convert.js";

const render = (markdown: string) => convertMarkdownToHtml(markdown, ".");
const TABLE = "| a | b | c |\n| - | - | -: |\n| d | e<br>f | g |\n";
const NOWRAP = 'style="white-space: nowrap"';

/** Text of each cell that has the nowrap style. */
const nowrapCells = (html: string) =>
  [...html.matchAll(/<t[hd]((?: [^>]*)?)>([\s\S]*?)<\/t[hd]>/g)]
    .filter(([, attributes]) => attributes?.includes(NOWRAP))
    .map(([, , text]) => text);

describe("tables", () => {
  it("wraps every table, including nested ones, in a scroll container", async () => {
    const html = await render(`${TABLE}\n> | x |\n> | - |\n`);

    expect(html.match(/<div class="mdloom-table"><table>/g)).toHaveLength(2);
    expect(html.match(/<\/table><\/div>/g)).toHaveLength(2);
    expect(html).not.toContain("nowrap");
  });

  it("applies nowrap to the header and body cells of the listed columns", async () => {
    const html = await render(`<!-- mdloom-table: nowrap=1,3 -->\n${TABLE}`);

    expect(nowrapCells(html)).toEqual(["a", "c", "d", "g"]);
    expect(html).toContain('align="right"');
    expect(html).not.toContain("<!--");
  });

  it("applies nowrap to all columns without a list, keeping <br>", async () => {
    const html = await render(`<!-- mdloom-table: nowrap -->\n${TABLE}`);

    expect(nowrapCells(html)).toEqual(["a", "b", "c", "d", "e<br>\nf", "g"]);
  });

  it("allows blank lines before the table and spaces in the list", async () => {
    const html = await render(
      `<!--mdloom-table: nowrap = 1 , 2-->\n\n\n${TABLE}`,
    );

    expect(nowrapCells(html)).toEqual(["a", "b", "d", "e<br>\nf"]);
  });

  it("affects only the table that follows", async () => {
    const html = await render(
      `${TABLE}\n<!-- mdloom-table: nowrap=1 -->\n| x |\n| - |\n\n${TABLE}`,
    );

    expect(nowrapCells(html)).toEqual(["x"]);
  });

  it("still drops ordinary comments", async () => {
    const html = await render(`<!-- nowrap=9 -->\n${TABLE}`);

    expect(html).not.toContain("nowrap");
  });

  it("leaves a comment shown in a code block alone", async () => {
    const html = await render("```\n<!-- mdloom-table: nowrap=9 -->\n```\n");

    expect(html).toContain("mdloom-table: nowrap=9");
  });

  it.each([
    "<!-- mdloom-table: nowarp=1 -->",
    "<!-- mdloom-table: -->",
    "<!-- mdloom-table: nowrap= -->",
    "<!-- mdloom-table: nowrap=a -->",
    "<!-- mdloom-table: nowrap=1, -->",
    "<!-- mdloom-table: nowrap=1 --> text",
    "<!-- mdloom-table: nowrap=1",
  ])("rejects the malformed comment %s", async (comment) => {
    await expect(render(`# t\n\n${comment}\n${TABLE}`)).rejects.toThrow(
      /^line 3: invalid mdloom-table comment/,
    );
  });

  it.each([0, 4])("rejects column %i of a 3-column table", async (column) => {
    await expect(
      render(`<!-- mdloom-table: nowrap=${column} -->\n${TABLE}`),
    ).rejects.toThrow(
      `line 1: mdloom-table column ${column} is out of range (the table has 3 columns)`,
    );
  });

  it.each([
    ["at the end", "<!-- mdloom-table: nowrap -->\n"],
    [
      "before other content",
      `<!-- mdloom-table: nowrap -->\n\ntext\n\n${TABLE}`,
    ],
    ["inside a paragraph", `text <!-- mdloom-table: nowrap -->\n\n${TABLE}`],
  ])("rejects a comment without a table %s", async (_, markdown) => {
    await expect(render(markdown)).rejects.toThrow(
      "line 1: mdloom-table comment is not directly followed by a table",
    );
  });
});
