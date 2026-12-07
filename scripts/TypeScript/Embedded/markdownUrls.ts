import { parse, postprocess, preprocess } from "micromark";
import { frontmatterEnd, splitLines } from "./frontmatter";
import type { Region, Span } from "./parse";
import { htmlUrls, isSiteUrl, type TemplateUrl } from "./templateUrls";

export function markdownUrls(file: string, source: string, code: Region[]): { links: Span[]; attributes: TemplateUrl[] } {
    const lines = splitLines(source);
    const end = frontmatterEnd(file, lines, file.endsWith(".mdx"));
    const start = lines[end]?.start ?? source.length;
    const text = source.slice(start);
    const links: Span[] = [];
    const attributes: TemplateUrl[] = [];
    const events = postprocess(parse().document().write(preprocess()(text, "utf8", true)));
    for (const [phase, token] of events) {
        if (phase !== "enter") continue;
        const range = { start: start + token.start.offset, end: start + token.end.offset };
        if (code.some(region => range.start >= region.shift && range.end <= region.shift + region.program.end)) continue;
        const value = source.slice(range.start, range.end);
        if (token.type === "resourceDestinationString" || token.type === "definitionDestinationString") {
            if (isSiteUrl(value)) links.push({ ...range, value });
        } else if (token.type === "htmlText" || token.type === "htmlFlow") {
            attributes.push(...htmlUrls(value, range.start));
        }
    }
    return { links, attributes };
}
