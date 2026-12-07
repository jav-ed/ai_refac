import * as fs from "node:fs";
import * as path from "node:path";
import ts from "typescript";
import { markdownUrls } from "../../Embedded/markdownUrls";
import { isSiteUrl } from "../../Embedded/templateUrls";
import type { scanFile } from "../../imports";
import type { FileChange } from "../../Planning/plan";
import { unignoredFiles } from "../../unignored";
import { publicAttribute, publicString, type PublicUrls } from "./urls";

const MARKDOWN = /\.(?:mdx?|markdown)$/i;
const DATA = /\.(?:jsonc?|json5|ya?ml|toml|txt|html?|xml|cfg|ini|conf|sh|bash|just|mk)$/i;

export function publicFiles(root: string) {
    const unignored = unignoredFiles(root);
    // A project copy can sit inside a directory its parent repository ignores.
    const files = unignored?.size ? unignored : ts.sys.readDirectory(root, undefined, ["**/node_modules", "**/.git", "**/.astro", "**/dist"]);
    return [...files].filter(file => fs.existsSync(file));
}

export function publicPages(files: string[]): string[] {
    return files.filter(file => MARKDOWN.test(file));
}

export function publicEdits(urls: PublicUrls, file: string, before: string, scan: ReturnType<typeof scanFile>) {
    const markup = MARKDOWN.test(file) && urls.mentions(before)
        ? markdownUrls(file, before, scan.code) : undefined;
    return [
        ...scan.strings.filter(item => isSiteUrl(item.value)).map(item => publicString(urls, item, before)),
        ...(scan.urls ?? []).map(item => publicAttribute(urls, item, before)),
        ...(markup?.attributes ?? []).map(item => publicAttribute(urls, item, before)),
        ...(markup?.links ?? []).map(item => urls.edit(item, value => value)),
    ].flatMap(edit => edit ? [edit] : []);
}

export function publicNotes(root: string, urls: PublicUrls, files: string[], scanned: Map<string, string>, changes: FileChange[]): string[] {
    const changed = new Map(changes.map(change => [change.file, change.after]));
    const hits: string[] = [];
    for (const file of new Set([...scanned.keys(), ...files.filter(file => DATA.test(file))])) {
        if (!scanned.has(file) && (path.basename(file).includes("lock") || fs.statSync(file).size > 1_000_000)) continue;
        const text = changed.get(file) ?? scanned.get(file) ?? fs.readFileSync(file, "utf8");
        const match = urls.mentions(text);
        if (match) hits.push(`${path.relative(root, file)} (${match})`);
    }
    hits.sort();
    if (!hits.length) return [];
    const tail = hits.length > 10 ? ` and ${hits.length - 10} more` : "";
    return [`Public URLs still appear in prose, comments or data: ${hits.slice(0, 10).join(", ")}${tail}.`];
}
