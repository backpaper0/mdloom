import { describe, expect, it } from "vitest";
import { convertMarkdownToHtml } from "./convert.js";

const render = (markdown: string) => convertMarkdownToHtml(markdown, ".");
const countBr = (html: string) => html.match(/<br>/g)?.length ?? 0;

describe("raw <br> in a Document", () => {
  it.each([
    "<br>",
    "<br/>",
    "<br />",
    "<BR>",
    '<br class="x" onclick="a > b">',
  ])("converts inline %s to a plain <br>", async (tag) => {
    expect(await render(`a${tag}b`)).toBe("<p>a<br>\nb</p>");
  });

  it("converts <br> in a table cell", async () => {
    const html = await render("| a |\n| - |\n| x<br>y |\n");

    expect(html).toContain("<td>x<br>\ny</td>");
  });

  it.each([
    ["a single <br> line", "a\n\n<br>\n\nb", 1],
    ["several <br> on one line", "a\n\n<br><br>\n\nb", 2],
    ["several <br> lines", "a\n\n<br>\n<br />\n<br>\n\nb", 3],
    ["a <br> line in a blockquote", "> a\n>\n> <br>\n>\n> b", 1],
  ])("keeps %s outside a paragraph", async (_name, markdown, count) => {
    const html = await render(markdown);

    expect(countBr(html)).toBe(count);
    expect(html).toContain("<p>a</p>");
    expect(html).toContain("<p>b</p>");
  });

  it("leaves <br> in code as literal text", async () => {
    const html = await render("`<br>`\n\n```\n<br>\n```\n");

    expect(countBr(html)).toBe(0);
    expect(html).toContain("<code>&#x3C;br></code>");
  });

  it("still drops other raw HTML, including blocks mixing <br> with content", async () => {
    expect(await render("a<kbd>x</kbd></br><brx>")).toBe("<p>ax</p>");
    expect(await render("<div>a<br>b</div>")).toBe("");
    expect(await render("<br>\ntext")).toBe("");
  });
});
