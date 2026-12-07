import * as path from "node:path";
import type { Span } from "../../Embedded/parse";
import type { TemplateUrl } from "../../Embedded/templateUrls";
import { quoteCssPath } from "../../imports";
import { targetOf, within, type MoveSet } from "../../moves";
import { splitSuffix } from "../../resolver";
import { quoteString, type PathEdit } from "../../strings";
import type { AstroConfig } from "../config";

export function publicUrls(root: string, moves: MoveSet, config: AstroConfig | undefined, astro: boolean) {
    if (!astro) return undefined;
    const defaultDirectory = path.resolve(root, "./public");
    const touchesDefault = moves.moves.some(move => within(move.source, defaultDirectory) || (move.directory && within(defaultDirectory, move.source)));
    const configured = config?.option("publicDir", "./public", touchesDefault || !!config.source.includes("publicDir"));
    if (config && configured === undefined) return undefined;
    const directory = path.resolve(root, configured ?? "./public");
    if (!moves.moves.some(move => within(move.source, directory) || (move.directory && within(directory, move.source)))) return undefined;

    const rawBase = config?.option("base", "/") ?? "/";
    const base = "/" + rawBase.replace(/^\/+|\/+$/g, "");
    const prefix = base === "/" ? "/" : base + "/";
    const configuredDirectory = (config?.option("publicDir", "") ?? "") !== "";
    const targetDirectory = configuredDirectory ? targetOf(moves, directory) ?? directory : directory;
    const oldFiles = new Map<string, string>();
    for (const [from, to] of moves.files) {
        if (from === directory || !within(from, directory)) continue;
        const relative = posixRelative(directory, from);
        if (relative !== posixRelative(targetDirectory, to)) oldFiles.set(relative, to);
    }
    if (!oldFiles.size) return undefined;

    function edit(reference: Span, write: (value: string) => string): PathEdit | undefined {
        const [url, suffix] = splitSuffix(reference.value);
        if (!url.startsWith(prefix)) return undefined;
        const key = decodeUrlPath(url.slice(prefix.length));
        if (key === undefined) return undefined;
        const target = oldFiles.get(key);
        if (!target) return undefined;
        if (!within(target, targetDirectory)) {
            throw new Error(`Astro public URL ${JSON.stringify(reference.value)} would lose its target. Move ${target} inside ${targetDirectory} or update the URL before running refac.`);
        }
        const relative = posixRelative(targetDirectory, target);
        if (relative === key) return undefined;
        return { start: reference.start, end: reference.end, text: write(prefix + urlPath(relative) + suffix), expected: target };
    }

    function mentions(text: string): string | undefined {
        for (const [relative] of oldFiles) {
            for (const old of new Set([prefix + urlPath(relative), prefix + relative])) {
                let at = text.indexOf(old);
                while (at >= 0) {
                    const before = text[at - 1] ?? "";
                    const after = text[at + old.length] ?? "";
                    if (!/[\w/.%:-]/.test(before) && !/[\w/%.~-]/.test(after)) return old;
                    at = text.indexOf(old, at + old.length);
                }
            }
        }
        return undefined;
    }

    return { edit, mentions };
}

export type PublicUrls = NonNullable<ReturnType<typeof publicUrls>>;

export function publicString(urls: PublicUrls, reference: Span, source: string): PathEdit | undefined {
    return urls.edit(reference, value => quoteString(value, source[reference.start]!));
}

export function publicAttribute(urls: PublicUrls, reference: TemplateUrl, source: string): PathEdit | undefined {
    const quote = source[reference.start]!;
    if (quote !== '"' && quote !== "'" && quote !== "`") return undefined;
    if (reference.expression) return urls.edit(reference, value => quoteString(value, quote));
    // The path is percent-encoded. Keep the original attribute's suffix,
    // including entities such as &amp; in an existing query string.
    const raw = source.slice(reference.start + 1, reference.end - 1);
    return urls.edit({ ...reference, value: raw }, value => `${quote}${value}${quote}`);
}

export function publicStyle(urls: PublicUrls, reference: Span, quote: string): PathEdit | undefined {
    return urls.edit(reference, value => quoteCssPath(value, quote));
}

function posixRelative(from: string, to: string): string {
    return path.relative(from, to).split(path.sep).join("/");
}

function urlPath(relative: string): string {
    return relative.split("/").map(segment => encodeURIComponent(segment).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase())).join("/");
}

function decodeUrlPath(value: string): string | undefined {
    const segments: string[] = [];
    for (const raw of value.split("/")) {
        let segment: string;
        try { segment = decodeURIComponent(raw); } catch { return undefined; }
        if (!segment || segment === "." || segment === ".." || /[/\\\0]/.test(segment)) return undefined;
        segments.push(segment);
    }
    return segments.join("/");
}
