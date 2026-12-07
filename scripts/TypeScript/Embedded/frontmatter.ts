import { yamlScalars } from "./yaml";

export interface Line { text: string; start: number; }

export function splitLines(source: string): Line[] {
    const lines: Line[] = [];
    let start = 0;
    for (const raw of source.split("\n")) {
        lines.push({ text: raw.replace(/\r$/, ""), start });
        start += raw.length + 1;
    }
    return lines;
}

/**
 * The index of the first line after the frontmatter, or 0 when there is none. `.mdx` is strict:
 * a frontmatter that is never closed is an error. In `.md` a leading `---` that is never
 * closed is an ordinary line (a rule), so documents of that kind are left alone.
 */
export function frontmatterEnd(file: string, lines: Line[], strict: boolean): number {
    if (lines[0]?.text.replace(/^﻿/, "").trimEnd() !== "---") return 0;
    for (let index = 1; index < lines.length; index++) {
        if (lines[index]!.text.trimEnd() === "---") return index + 1;
    }
    if (strict) throw new Error(`Cannot read ${file}: the frontmatter that starts on line 1 is never closed with ---.`);
    return 0;
}

/**
 * The YAML before the closing fence. Scalar offsets still point into the whole page.
 */
export function frontmatterText(file: string, source: string, strict: boolean) {
    const lines = splitLines(source);
    const end = frontmatterEnd(file, lines, strict);
    if (!end) return undefined;
    const start = lines[1]!.start;
    return { text: source.slice(start, lines[end - 1]!.start), start };
}

export function frontmatterScalars(file: string, source: string, strict: boolean) {
    const block = frontmatterText(file, source, strict);
    return block ? yamlScalars(file, block.text, block.start) : [];
}

export function frontmatterPaths(file: string, source: string, strict: boolean) {
    // The source scalar of an alias is edited once, keeping the anchor and all its aliases.
    return frontmatterScalars(file, source, strict).filter(item => !item.alias && /^\.{1,2}\//.test(item.value));
}
