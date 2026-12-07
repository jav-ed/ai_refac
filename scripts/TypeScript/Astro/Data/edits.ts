import * as fs from "node:fs";
import * as path from "node:path";
import { jsonScalars, jsonSource } from "../../Config/json";
import { applyEdits, type Edit } from "../../Planning/edits";
import { yamlScalars, type ScalarValue } from "../../Embedded/yaml";
import { targetOf, type MoveSet } from "../../moves";
import type { FileChange } from "../../Planning/plan";
import { quoteString, relativePathEdits, type PathEdit } from "../../strings";
import type { EntryChanges, GlobCollection } from "../Content/moves";
import type { Collections } from "../Content/collections";
import type { DataSource } from "./sources";
import { fieldEdits, referenceFields } from "../Content/referenceFields";

export function dataEdits(root: string, moves: MoveSet, sources: DataSource[], ids: EntryChanges, registry?: Collections, globs: GlobCollection[] = []) {
    const changes: FileChange[] = [];
    const configEdits = new Map<string, PathEdit[]>();
    const byFile = new Map<string, DataSource[]>();
    for (const source of sources) {
        byFile.set(source.file, [...byFile.get(source.file) ?? [], source]);
        const target = targetOf(moves, source.file);
        if (!target) continue;
        const { literal, config } = source;
        let written = path.relative(root, target).split(path.sep).join("/");
        if (path.isAbsolute(literal.value)) written = target;
        if (literal.value.startsWith("./")) written = "./" + written;
        const origin = fs.readFileSync(config, "utf8");
        const edit = { start: literal.start, end: literal.end, text: quoteString(written, origin[literal.start]!), expected: target };
        configEdits.set(config, [...configEdits.get(config) ?? [], edit]);
    }
    for (const [file, declarations] of byFile) {
        const before = fs.readFileSync(file, "utf8");
        const target = targetOf(moves, file) ?? file;
        const values = /\.json$/i.test(file) ? jsonScalars(jsonSource(file, before, false)) : yamlScalars(file, before);
        const relative = values.filter(item => !item.alias && /^\.{1,2}\//.test(item.value));
        const rooted = rootEdits(root, moves, values);
        const paths = [...relativePathEdits(moves, file, target, relative), ...rooted];
        const edits: Edit[] = [...paths];
        if (registry && ids.size) {
            for (const { collection } of declarations) {
                if (!collection) continue;
                edits.push(...fieldEdits(file, values, referenceFields(collection.schema, registry.scope), ids, 1));
            }
            for (const { collection, contains } of globs) {
                if (contains(file)) edits.push(...fieldEdits(file, values, referenceFields(collection.schema, registry.scope), ids));
            }
        }
        if (!edits.length) continue;
        const { after, count } = applyEdits(file, before, edits);
        changes.push({ file, target, before, after, edits: count, paths: paths.map(edit => edit.expected), checks: [] });
    }
    return { changes, configEdits };
}

function rootEdits(root: string, moves: MoveSet, values: ScalarValue[]): PathEdit[] {
    const edits: PathEdit[] = [];
    for (const { value, start, end, render, alias } of values) {
        if (alias || !value.includes("/") || /^(?:[./]|[a-z][a-z0-9+.-]*:)/i.test(value) || value.split("/").includes("..")) continue;
        const current = path.resolve(root, value);
        if (!fs.existsSync(current)) continue;
        const target = targetOf(moves, current);
        if (!target || target === current) continue;
        const written = path.relative(root, target).split(path.sep).join("/") + (value.endsWith("/") ? "/" : "");
        edits.push({ start, end, text: render(written), expected: target });
    }
    return edits;
}
