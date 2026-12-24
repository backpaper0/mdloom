import type { Break, Html, Root as MdastRoot } from "mdast";
import { visit } from "unist-util-visit";

/** `<br>`, `<br/>`, `<br />`, or `<br …attributes>`, in any letter case. */
const BR_TAG = /<br(?:\s(?:"[^"]*"|'[^']*'|[^"'<>])*|\/)?>/gi;

/**
 * Turns raw `<br>` HTML in the mdast tree into `break` nodes, the same node a
 * Markdown hard line break produces, so it survives into the Output (remark-
 * rehype drops raw HTML). Attributes are discarded. An HTML node holding
 * anything besides `<br>` tags and whitespace is left alone, and so is still
 * dropped. Run this before `assignHeadingIds`, which would otherwise read the
 * raw tag as heading text.
 */
export function convertBrToBreak(tree: MdastRoot): void {
  visit(tree, "html", (node: Html, index, parent) => {
    if (parent === undefined || index === undefined) {
      return;
    }
    const count = node.value.match(BR_TAG)?.length ?? 0;
    if (count === 0 || node.value.replace(BR_TAG, "").trim() !== "") {
      return;
    }
    const breaks = Array.from(
      { length: count },
      (): Break => ({
        type: "break",
      }),
    );
    parent.children.splice(index, 1, ...breaks);
    return index + count;
  });
}
