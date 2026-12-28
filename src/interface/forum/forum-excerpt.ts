import { parseMarkdownSubset, type InlineNode } from "@/interface/admin/markdown-subset";

const EXCERPT_MAX = 300;

const wordsOf = (nodes: InlineNode[]): string => nodes.map((node) => ("children" in node ? wordsOf(node.children) : node.text)).join("");

/** How a post starts, as plain words in one line: the list shows two lines of it. A code block is left out. */
export function postExcerpt(body: string): string {
  const blocks = parseMarkdownSubset(body, { codeBlocks: true });
  const text = blocks.flatMap((block) => (block.type === "code" ? [] : block.type === "list" ? block.items.map(wordsOf) : [wordsOf(block.children)])).join(" ");

  return text.split(/\s/).filter(Boolean).join(" ").slice(0, EXCERPT_MAX);
}
