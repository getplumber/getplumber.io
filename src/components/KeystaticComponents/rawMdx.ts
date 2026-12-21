/**
 * * fields.mdx that opens posts holding MDX the Keystatic editor does not know
 *
 * Keystatic refuses to open an entry when its body holds anything outside the editor options and
 * the component blocks: raw HTML (<div>, <style>, <details>...), `import` lines, {expressions},
 * or a component / prop missing from ComponentBlocks.
 *
 * This wraps fields.mdx. On load, each top-level block Keystatic rejects is shown as a "Raw MDX"
 * block holding its source in a code block. On save, those blocks are written back as the source
 * they hold, so the file never contains <RawMdx> and the site renders it as before.
 *
 * On save it also keeps `-` as the bullet list marker (see dashBullets).
 */
import { fields } from "@keystatic/core";
import { wrapper } from "@keystatic/core/content-components";
import { fromMarkdown } from "mdast-util-from-markdown";
import { mdxFromMarkdown } from "mdast-util-mdx";
import { mdxjs } from "micromark-extension-mdxjs";

const RAW = "RawMdx";

const RawMdx = wrapper({
  label: "Raw MDX",
  description:
    "HTML, imports or components the editor cannot display. Saved exactly as written in the code block.",
  schema: {},
});

type Node = {
  type: string;
  name?: string | null;
  value?: string;
  children?: Node[];
  position?: { start: { offset?: number }; end: { offset?: number } };
};

const parseMdx = (text: string) =>
  fromMarkdown(text, { extensions: [mdxjs()], mdastExtensions: [mdxFromMarkdown()] }) as Node;

const range = (node: Node): [number, number] => [
  node.position?.start.offset ?? 0,
  node.position?.end.offset ?? 0,
];

/** a fence longer than any run of backticks in the source */
const fence = (source: string) => {
  const longest = Math.max(0, ...(source.match(/`+/g) ?? []).map((run) => run.length));
  return "`".repeat(Math.max(3, longest + 1));
};

const rawBlock = (source: string) => {
  const ticks = fence(source);
  return `<${RAW}>\n\n${ticks}mdx\n${source}\n${ticks}\n\n</${RAW}>`;
};

/** wrap each run of top-level blocks that `accepts` rejects in a Raw MDX block */
export const wrapUnsupported = (text: string, accepts: (source: string) => boolean): string => {
  const nodes = parseMdx(text).children ?? [];
  let out = "";
  let position = 0;

  for (let i = 0; i < nodes.length; i++) {
    const [start, firstEnd] = range(nodes[i]);
    if (accepts(text.slice(start, firstEnd))) continue;

    // merge the rejected blocks that follow: imports + <style> + <div> become one block
    let end = firstEnd;
    while (i + 1 < nodes.length) {
      const [nextStart, nextEnd] = range(nodes[i + 1]);
      if (accepts(text.slice(nextStart, nextEnd))) break;
      end = nextEnd;
      i++;
    }

    out += text.slice(position, start) + rawBlock(text.slice(start, end));
    position = end;
  }

  return out + text.slice(position);
};

/** replace each Raw MDX block with the source it holds */
export const unwrapRaw = (text: string): string => {
  const replacements: { start: number; end: number; source: string }[] = [];

  const visit = (node: Node) => {
    if (node.type === "mdxJsxFlowElement" && node.name === RAW) {
      const [start, end] = range(node);
      const source = (node.children ?? [])
        .map((child) => (child.type === "code" ? (child.value ?? "") : text.slice(...range(child))))
        .join("\n\n");
      replacements.push({ start, end, source });
      return;
    }
    node.children?.forEach(visit);
  };
  visit(parseMdx(text));

  let out = text;
  for (const { start, end, source } of replacements.reverse()) {
    out = out.slice(0, start) + source + out.slice(end);
  }
  return out;
};

/**
 * Keystatic writes bullet lists with `*`: put back the `-` the posts use, so saving a post does
 * not rewrite every list in the diff
 */
export const dashBullets = (text: string): string => {
  const markers: number[] = [];

  const visit = (node: Node) => {
    const children = node.children ?? [];
    children.forEach((child, i) => {
      // two lists in a row rely on different markers to stay apart: leave them as written
      const besideList = children[i - 1]?.type === "list" || children[i + 1]?.type === "list";
      if (child.type === "list" && !besideList) {
        for (const item of child.children ?? []) {
          const [start] = range(item);
          // `- ---` or a lone `-` could read as something else
          const first = item.children?.[0]?.type;
          if (text[start] === "*" && first && first !== "thematicBreak") markers.push(start);
        }
      }
      visit(child);
    });
  };
  visit(parseMdx(text));

  const out = text.split("");
  for (const index of markers) out[index] = "-";
  return out.join("");
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const mdxWithRaw = (args: Parameters<typeof fields.mdx>[0]) => {
  const base = fields.mdx({ ...args, components: { ...args.components, [RAW]: RawMdx } });

  return {
    ...base,
    parse: ((value, extra) => {
      try {
        return base.parse(value, extra);
      } catch (error) {
        const accepts = (source: string) => {
          try {
            base.parse(value, { ...extra, content: encoder.encode(source) });
            return true;
          } catch {
            return false;
          }
        };

        let wrapped: string;
        try {
          wrapped = wrapUnsupported(decoder.decode(extra.content), accepts);
        } catch {
          // not valid MDX at all: show Keystatic's own error
          throw error;
        }
        return base.parse(value, { ...extra, content: encoder.encode(wrapped) });
      }
    }) as typeof base.parse,
    serialize: ((value, extra) => {
      const out = base.serialize(value, extra);
      return {
        ...out,
        content: encoder.encode(unwrapRaw(dashBullets(decoder.decode(out.content)))),
      };
    }) as typeof base.serialize,
  };
};
