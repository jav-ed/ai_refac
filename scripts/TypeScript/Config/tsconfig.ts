import * as fs from "node:fs";
import * as path from "node:path";
import ts from "typescript";
import { applyEdits } from "../Planning/edits";
import { targetOf, type MoveSet } from "../moves";
import type { FileChange } from "../Planning/plan";
import type { ProjectConfig } from "../project";
import type { PathEdit } from "../strings";
import { jsonScalars, jsonSource } from "./json";
import { configPath } from "./paths";

export function planTsconfig(project: ProjectConfig, moves: MoveSet): { project: ProjectConfig; change?: FileChange } {
    const file = project.configPath;
    if (!file) return { project };
    const before = fs.readFileSync(file, "utf8");
    const directory = path.dirname(file);
    const edits: PathEdit[] = [];
    for (const item of jsonScalars(jsonSource(file, before, true))) {
        const [group, option, key, index] = item.keys;
        const paths = group === "compilerOptions" && option === "paths" && typeof key === "string" && typeof index === "number" && item.keys.length === 4;
        const coverage = (group === "include" || group === "exclude") && typeof option === "number" && item.keys.length === 2;
        if (!paths && !coverage) continue;
        const base = paths ? project.options.baseUrl ?? directory : directory;
        const moved = configPath(base, item.value, moves);
        if (moved) edits.push({ start: item.start, end: item.end, text: item.render(moved.value), expected: moved.target });
    }
    if (!edits.length) return { project };
    const { after, count } = applyEdits(file, before, edits);
    const raw = ts.parseConfigFileTextToJson(file, after).config;
    const target = targetOf(moves, file) ?? file;
    return {
        project: { ...project, options: { ...project.options, paths: raw.compilerOptions?.paths ?? project.options.paths } },
        change: { file, target, before, after, edits: count, paths: edits.map(edit => edit.expected), checks: [] },
    };
}
