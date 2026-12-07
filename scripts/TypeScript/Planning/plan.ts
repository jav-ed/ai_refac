import * as fs from "node:fs";
import * as path from "node:path";
import ts from "typescript";
import { astroDependency, readAstroConfig } from "../Astro/config";
import { collectionMoves } from "../Astro/Content/moves";
import { collectionsOf } from "../Astro/Content/collections";
import { dataEdits } from "../Astro/Data/edits";
import { dataSources } from "../Astro/Data/sources";
import { lookupEdits } from "../Astro/Content/lookups";
import { fieldEdits, referenceFields } from "../Astro/Content/referenceFields";
import { astroConfigEdits } from "../Config/paths";
import { planTsconfig } from "../Config/tsconfig";
import { publicEdits, publicFiles, publicNotes, publicPages } from "../Astro/Public/files";
import { publicAttribute, publicString, publicStyle, publicUrls } from "../Astro/Public/urls";
import { isSiteUrl } from "../Embedded/templateUrls";
import { frontmatterScalars } from "../Embedded/frontmatter";
import { applyEdits, type Edit } from "./edits";
import { quoteAttribute, quoteCssPath, quotePath, scanFile, type ModuleReference, type ResolutionMode } from "../imports";
import { type MoveSet } from "../moves";
import { isSource, type ProjectConfig } from "../project";
import { makeResolver, replacement, splitSuffix } from "../resolver";
import { globEdits, globNotes, type GlobPattern } from "../globs";
import { looksLikeRootPath, pathStringEdits, relativePathEdits, verifyPathStrings } from "../strings";

export interface Check {
    specifier: string;
    expected: string;
    mode: ResolutionMode;
    /** True when the plan rewrites the import; an untouched one still reaches the file it reached before. */
    rewritten: boolean;
    /** The specifier is a path of a stylesheet (see `resolve`). */
    stylesheet: boolean;
}
export interface FileChange {
    file: string;
    target: string;
    before: string;
    after: string;
    /** How many spans the plan rewrites in this file. */
    edits: number;
    checks: Check[];
    /** Paths written as strings that the plan rewrites; each must exist after the move. */
    paths: string[];
}
export interface Plan {
    moves: MoveSet;
    projectAfter: ProjectConfig;
    changes: FileChange[];
    /** Membership and ID changes and mentions that need review. */
    notes: string[];
}

export function planMoves(project: ProjectConfig, moves: MoveSet): Plan {
    const resolver = makeResolver(project);
    const tsconfig = planTsconfig(project, moves);
    const config = readAstroConfig(project.root);
    const registry = collectionsOf(project.root, config);
    const collections = collectionMoves(project.root, registry, moves);
    const data = dataEdits(project.root, moves, dataSources(project.root, config, registry), collections.ids, registry, collections.globs);
    const referenceSchemas = registry && collections.ids.size
        ? collections.globs.map(({ collection, contains }) => ({ contains, fields: referenceFields(collection.schema, registry.scope) })).filter(item => item.fields.length)
        : [];
    const astro = Boolean(config || registry || project.files.some(file => file.endsWith(".astro"))
        || (moves.moves.some(move => move.source.startsWith(path.join(project.root, "public") + path.sep)) && astroDependency(project.root)));
    const urls = publicUrls(project.root, moves, config, astro);
    const otherFiles = urls ? publicFiles(project.root) : [];
    // Preserve complete caller coverage; moving fewer files never narrows the
    // project scan. Explicitly moved sources may sit outside tsconfig's include.
    const files = new Set([...project.files.filter(isSource), ...[...moves.files.keys()].filter(isSource), ...publicPages(otherFiles)]);
    if (config) files.add(config.file);
    if (registry) files.add(registry.file);
    if (referenceSchemas.length) for (const file of publicPages(publicFiles(project.root))) files.add(file);
    const scanned = new Map<string, string>();
    const changes: FileChange[] = [...data.changes];
    if (tsconfig.change) changes.push(tsconfig.change);
    const globCalls: { file: string; globs: GlobPattern[]; edited: boolean }[] = [];
    for (const file of files) {
        const bytes = fs.readFileSync(file);
        // A plain `.md` without frontmatter names nothing, and its encoding is not our business.
        if (!urls && /\.(?:md|markdown)$/i.test(file) && !hasFrontmatterFence(bytes)) continue;
        const before = decodeSource(file, bytes);
        if (urls) scanned.set(file, before);
        const target = moves.files.get(file) ?? file;
        const checks: Check[] = [];
        const edits: Edit[] = [];
        const scan = scanFile(file, before, !!urls, file === config?.file);
        const { modules, strings, globs, paths } = scan;
        if (file === registry?.file) edits.push(...collections.edits);
        edits.push(...lookupEdits(file, before, scan.code, collections.ids));
        if (/\.(?:mdx?|markdown)$/.test(file)) {
            const fields = referenceSchemas.filter(schema => schema.contains(file)).flatMap(schema => schema.fields);
            if (fields.length) edits.push(...fieldEdits(file, frontmatterScalars(file, before, file.endsWith(".mdx")), fields, collections.ids));
        }
        const globChanges = globEdits(project, moves, file, target, globs, before);
        if (globs.length) globCalls.push({ file, globs, edited: globChanges.length > 0 });
        const pathEdits = [
            ...pathStringEdits(project, moves, strings.filter(item => looksLikeRootPath(item.value)
                && (file !== registry?.file || !collections.claimedStrings.has(item.start))), before),
            ...file === config?.file ? astroConfigEdits(project.root, before, strings, moves) : [],
            ...globChanges,
            ...relativePathEdits(moves, file, target, paths),
            ...urls ? publicEdits(urls, file, before, scan) : [],
            ...data.configEdits.get(file) ?? [],
        ];
        edits.push(...pathEdits);
        let importAffected = false;
        for (const reference of modules) {
            if (urls && isSiteUrl(reference.value)) {
                const edit = reference.css ? publicStyle(urls, reference, reference.css.quote)
                    : reference.html ? publicAttribute(urls, reference, before) : publicString(urls, reference, before);
                if (edit) { edits.push(edit); pathEdits.push(edit); }
                if (edit || reference.css) continue;
            }
            // A stylesheet path is relative to the file even without a leading dot; the engine
            // works with the dotted form and writes the bare one back. A bare one that does not
            // resolve may be an alias or a preprocessor partial, which are not ours to guess.
            const bare = reference.css !== undefined && !reference.value.startsWith(".");
            const request = bare ? `./${reference.value}` : reference.value;
            const relative = reference.css !== undefined || reference.value.startsWith(".");
            const stylesheet = reference.css !== undefined;
            const resolved = resolver.resolve(file, request, reference.mode, stylesheet);
            if (!resolved) {
                if (file !== target && !bare && reference.value.startsWith(".")) {
                    throw new Error(`Cannot move ${file}: relative module ${JSON.stringify(reference.value)} cannot be resolved. No files were changed.`);
                }
                continue;
            }
            const expected = moves.files.get(path.resolve(resolved)) ?? path.resolve(resolved);
            const affected = expected !== path.resolve(resolved) || (file !== target && relative);
            importAffected ||= affected;
            // A path written without `.css` keeps being written without it.
            const [requested, suffix] = splitSuffix(request);
            const extensionless = stylesheet && !/\.css$/i.test(requested) && resolved.toLowerCase().endsWith(".css");
            const full = extensionless ? `${requested}.css${suffix}` : request;
            const respelled = affected ? replacement(tsconfig.project, full, target, expected, reference.mode) : full;
            const specifier = extensionless ? withoutCss(respelled) : respelled;
            const written = bare ? specifier.replace(/^\.\//, "") : specifier;
            checks.push({ specifier, expected, mode: reference.mode, rewritten: written !== reference.value, stylesheet });
            if (written !== reference.value) {
                edits.push({ start: reference.start, end: reference.end, text: textFor(reference, written, before) });
            }
        }
        if (edits.length === 0 && file === target && !importAffected) continue;
        const { after, count } = applyEdits(file, before, edits);
        changes.push({ file, target, before, after, edits: count, checks, paths: pathEdits.map(edit => edit.expected) });
    }
    const notes = [...globNotes(project, moves, globCalls), ...collections.notes];
    if (urls) notes.push(...publicNotes(project.root, urls, otherFiles, scanned, changes));
    return { moves, projectAfter: tsconfig.project, changes, notes };
}

function hasFrontmatterFence(bytes: Uint8Array): boolean {
    const offset = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
    return bytes[offset] === 0x2d && bytes[offset + 1] === 0x2d && bytes[offset + 2] === 0x2d;
}

function decodeSource(file: string, bytes: Uint8Array): string {
    try { return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes); } catch (error) {
        throw new Error(`Cannot read ${file} as UTF-8. Re-encode it before refactoring this project.`, { cause: error });
    }
}

function textFor(reference: ModuleReference, written: string, before: string): string {
    if (reference.css) return quoteCssPath(written, reference.css.quote);
    if (reference.html) return quoteAttribute(written, before[reference.start]!);
    return quotePath(written, before[reference.start]!);
}

/** `./a/base.css?inline` -> `./a/base?inline` */
function withoutCss(specifier: string): string {
    const [base, suffix] = splitSuffix(specifier);
    return base.replace(/\.css$/i, "") + suffix;
}

/**
 * Resolves every rewritten specifier from the file's new place; it must reach
 * the file it reached before. `host` is the disk after a real move, or the
 * files as they will be after the moves for a dry run. Returns how many
 * rewritten specifiers could not be checked with that host. An import the plan
 * leaves alone cannot start answering differently, so it is not counted.
 */
export function verifyPlan(plan: Plan, host?: ts.ModuleResolutionHost): number {
    const resolver = makeResolver(plan.projectAfter, host);
    let unchecked = 0;
    for (const change of plan.changes) {
        verifyPathStrings(change.target, change.paths, host ?? ts.sys);
        for (const check of change.checks) {
            if (!resolver.checkable(check.specifier)) {
                if (check.rewritten) unchecked++;
                continue;
            }
            const actual = resolver.resolve(change.target, check.specifier, check.mode, check.stylesheet);
            if (!actual || path.resolve(actual) !== check.expected) {
                throw new Error(`Moved module resolves incorrectly: ${change.target}: ${JSON.stringify(check.specifier)}; expected ${check.expected}, received ${actual ?? "unresolved"}. After the move another file or folder would answer that import, so nothing was changed; choose a target name that no other module answers.`);
            }
        }
    }
    return unchecked;
}
