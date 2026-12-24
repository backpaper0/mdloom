import type { Element, Root as HastRoot } from "hast";
import type { Html, Root as MdastRoot, Table } from "mdast";
import { SKIP, visit } from "unist-util-visit";

const DIRECTIVE_START = /^<!--\s*mdloom-table:/;
const DIRECTIVE = /^<!--\s*mdloom-table:([\s\S]*?)-->$/;
const NOWRAP = /^nowrap(?:\s*=\s*(\d+(?:\s*,\s*\d+)*))?$/;

/**
 * Applies `<!-- mdloom-table: nowrap=1,3 -->` comments to the table that
 * directly follows each of them: every cell of the listed columns (1-based;
 * all columns when the list is omitted) gets an inline `white-space: nowrap`,
 * so that it works with any `--css`. Throws, naming the Document line, on a
 * malformed comment, a column the table doesn't have, or a missing table.
 */
export function applyTableDirectives(tree: MdastRoot): void {
  visit(tree, "html", (node: Html, index, parent) => {
    const value = node.value.trim();
    if (!DIRECTIVE_START.test(value)) {
      return;
    }
    const fail = (reason: string): never => {
      throw new Error(`line ${node.position?.start.line}: ${reason}`);
    };

    const body = DIRECTIVE.exec(value)?.[1]?.trim();
    const match = body === undefined ? null : NOWRAP.exec(body);
    if (match === null) {
      return fail(
        `invalid mdloom-table comment "${value.split("\n", 1)[0]}" (expected <!-- mdloom-table: nowrap --> or <!-- mdloom-table: nowrap=1,3 -->)`,
      );
    }

    const table = index === undefined ? undefined : parent?.children[index + 1];
    if (table?.type !== "table") {
      return fail("mdloom-table comment is not directly followed by a table");
    }

    const columns = match[1]?.split(",").map(Number);
    const columnCount = table.children[0]?.children.length ?? 0;
    for (const column of columns ?? []) {
      if (column < 1 || column > columnCount) {
        fail(
          `mdloom-table column ${column} is out of range (the table has ${columnCount} columns)`,
        );
      }
    }
    setNowrap(table, columns);
  });
}

function setNowrap(table: Table, columns: readonly number[] | undefined): void {
  for (const row of table.children) {
    row.children.forEach((cell, index) => {
      if (columns === undefined || columns.includes(index + 1)) {
        cell.data = { hProperties: { style: "white-space: nowrap" } };
      }
    });
  }
}

/**
 * Wraps every table in `<div class="mdloom-table">`, which lets the Theme
 * scroll a table wider than the content area horizontally.
 */
export function wrapTables(tree: HastRoot): void {
  visit(tree, "element", (node: Element, index, parent) => {
    if (
      node.tagName !== "table" ||
      parent === undefined ||
      index === undefined
    ) {
      return;
    }
    parent.children[index] = {
      type: "element",
      tagName: "div",
      properties: { className: ["mdloom-table"] },
      children: [node],
    };
    return SKIP;
  });
}
