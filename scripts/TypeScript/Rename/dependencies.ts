import * as fs from "node:fs";
import * as path from "node:path";
import { Visitor } from "oxc-parser";
import { parseCode } from "../Embedded/parse";
import { partsOf } from "../Embedded/regions";
import type { ResolutionMode } from "../imports";
import type { ProjectConfig } from "../project";
import { makeResolver } from "../resolver";

export interface ExportAlias { file: string; source: string; }

/** Follow static star re-exports too, since those barrels need no rename edit themselves. */
export function editedDependency(project: ProjectConfig, files: string[], aliases: ExportAlias[], oldName: string, newName: string) {
    const resolver = makeResolver(project);
    const edited = new Set(files.map(file => fs.realpathSync.native(file)));
    const retained = new Set(aliases.filter(alias => keepsName(alias, oldName, newName))
        .map(({ file }) => fs.realpathSync.native(file)));
    const cache = new Map<string, boolean>();
    const exports = new Map<string, string[]>();
    function resolve(file: string, specifier: string, mode: ResolutionMode) {
        const result = resolver.resolve(file, specifier, mode);
        return result && fs.existsSync(result) ? fs.realpathSync.native(result) : undefined;
    }

    function exportSources(file: string): string[] {
        const cached = exports.get(file);
        if (cached) return cached;
        const relative = path.relative(project.root, file).split(path.sep);
        const sources: string[] = [];
        if (relative[0] !== ".." && !relative.includes("node_modules") && /\.[cm]?[jt]sx?$/.test(file)) {
            new Visitor({ ExportAllDeclaration(node) { sources.push(node.source.value); } })
                .visit(parseCode(file, fs.readFileSync(file, "utf8")));
        }
        exports.set(file, sources);
        return sources;
    }

    return (file: string, specifier: string, mode: ResolutionMode): boolean => {
        const first = resolve(file, specifier, mode);
        if (!first) return false;
        const known = cache.get(first);
        if (known !== undefined) return known;
        // A Set lets a cyclic barrel terminate while still exploring its other exports.
        const pending = new Set([first]);
        for (const target of pending) {
            if (retained.has(target)) continue;
            if (edited.has(target)) {
                cache.set(first, true);
                return true;
            }
            for (const source of exportSources(target)) {
                const next = resolve(target, source, "source");
                if (next) pending.add(next);
            }
        }
        cache.set(first, false);
        return false;
    };
}

function keepsName({ file, source }: ExportAlias, oldName: string, newName: string): boolean {
    let retained = false;
    const visitor = new Visitor({ ExportSpecifier(node) {
        if (node.local.type === "Identifier" && node.local.name === newName
            && node.exported.type === "Identifier" && node.exported.name === oldName) retained = true;
    } });
    for (const { program } of partsOf(file, source).code) visitor.visit(program);
    return retained;
}
