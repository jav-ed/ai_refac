import * as fs from "node:fs";
import * as path from "node:path";
import { targetOf, type MoveSet } from "../moves";
import { quoteString, type PathEdit } from "../strings";
import type { Span } from "../Embedded/parse";

/** A literal path or the existing directory before the first glob segment. */
export function configPath(base: string, value: string, moves: MoveSet, folderOnly = false) {
    if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#|!)/i.test(value)) return undefined;
    const globAt = value.search(/[*?\[\]{}]/);
    const slash = globAt < 0 ? value.length : value.lastIndexOf("/", globAt);
    const prefix = slash < 0 ? "" : value.slice(0, slash);
    if (!prefix) return undefined;
    const current = path.resolve(base, prefix);
    const stat = fs.statSync(current, { throwIfNoEntry: false });
    if (!stat || ((folderOnly || globAt >= 0) && !stat.isDirectory())) return undefined;
    const target = targetOf(moves, current);
    if (!target || target === current) return undefined;
    let written = path.isAbsolute(prefix) ? target : path.relative(base, target).split(path.sep).join("/");
    if (prefix.startsWith("./") && !written.startsWith("../")) written = "./" + written;
    if (globAt < 0 && value.endsWith("/")) written += "/";
    return { value: written + value.slice(slash), target };
}

export function astroConfigEdits(root: string, source: string, strings: Span[], moves: MoveSet): PathEdit[] {
    const edits: PathEdit[] = [];
    for (const reference of strings) {
        const moved = configPath(root, reference.value, moves, true);
        if (!moved) continue;
        edits.push({ start: reference.start, end: reference.end, text: quoteString(moved.value, source[reference.start]!), expected: moved.target });
    }
    return edits;
}
