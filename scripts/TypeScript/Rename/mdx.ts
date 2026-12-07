import type { ProjectConfig } from "../project";
import { applyEdits, type Edit } from "../Planning/edits";
import { editedDependency, type ExportAlias } from "./dependencies";
import { readMdx } from "./mdxSource";

interface Page { file: string; source: string; edits: Edit[]; }
interface Request { defining: string[]; pages: Page[]; export_aliases: ExportAlias[]; new_name: string; }

/** Find the first uncovered source reference in each affected MDX page. */
export function uncoveredMdx(project: ProjectConfig, name: string, request: Request): { file: string; line: number }[] {
    const dependency = editedDependency(project, request.defining, request.export_aliases, name, request.new_name);
    const uncovered: { file: string; line: number }[] = [];
    for (const { file, source, edits } of request.pages) {
        const { names, imports, locals } = readMdx(file, source);
        if (!edits.length && !names.some(({ value }) => value === name)) continue;
        const fromEditedFile = imports.filter(({ specifier, mode }) => dependency(file, specifier, mode));
        if (!fromEditedFile.length && !edits.length) continue;

        // The mapper may miss a range or point into prose. Require every edit to
        // cover an independently parsed name, and every affected occurrence to have an edit.
        const ranges = new Set(names.map(({ start, end }) => `${start}:${end}`));
        for (const { start, end } of edits) {
            if (!ranges.has(`${start}:${end}`)) {
                throw new Error(`${file}:${lineAt(source, start)} has a TypeScript rename edit outside an MDX source name`);
            }
        }
        const covered = new Set(edits.map(({ start, end }) => `${start}:${end}`));
        const components = new Set(fromEditedFile.flatMap(({ bindings }) => bindings));
        const missed = names.sort((a, b) => a.start - b.start).find(({ value, start, end, component }) => {
            // A JSX prop has its component's scope, including a declaration in this page.
            const related = !component || components.has(component) || edits.length > 0 && locals.has(component);
            return value === name && related && !covered.has(`${start}:${end}`);
        });
        if (missed) uncovered.push({ file, line: lineAt(source, missed.start) });
        if (edits.length) readMdx(file, applyEdits(file, source, edits).after);
    }
    return uncovered;
}

function lineAt(source: string, offset: number): number {
    return source.slice(0, offset).split("\n").length;
}

