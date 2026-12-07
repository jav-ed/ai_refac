import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import picomatch from "picomatch";
import type { Edit } from "../../Planning/edits";
import { targetOf, within, type MoveSet } from "../../moves";
import { quoteString } from "../../strings";
import { argument, stringArray, type Collection, type Collections } from "./collections";
import { CONTENT_FILE, customId, defaultId, relativeEntry } from "./entryId";
import { importMetaFileUrl, property, stringLiteral } from "../syntax";

export type EntryChanges = Map<string, Map<string, string | undefined>>;

export interface GlobCollection {
    collection: Collection;
    contains(file: string): boolean;
}

const SHOWN_NOTES = 20;

export function collectionMoves(root: string, registry: Collections | undefined, moves: MoveSet) {
    const ids: EntryChanges = new Map();
    const globs: GlobCollection[] = [];
    const notes: string[] = [];
    const edits: Edit[] = [];
    const claimedStrings = new Set<number>();
    if (!registry) return { ids, notes, globs, edits, claimedStrings };
    const registryDir = path.dirname(registry.file);
    const targetRegistryDir = path.dirname(targetOf(moves, registry.file) ?? registry.file);
    let count = 0;
    for (const collection of registry.collections) {
        if (collection.kind !== "glob") continue;
        const options = registry.scope.value(argument(collection.loader!, 0));
        const baseNode = property(options, "base");
        const baseExpression = registry.scope.value(baseNode);
        const moduleBase = importMetaFileUrl(baseExpression, registry.scope);
        const baseText = stringLiteral(baseExpression) ?? moduleBase;
        const patterns = stringArray(registry.scope.value(property(options, "pattern")));
        const base = moduleBase ? localBase(moduleBase.value, registry.file, collection.name)
            : path.resolve(root, baseText?.value ?? ".");
        if (!patterns || (baseNode && !baseText)) {
            if ([...moves.files.keys()].some(file => CONTENT_FILE.test(file) && within(file, base))) {
                throw new Error(`Cannot determine the glob for Astro collection ${collection.name} in ${registry.file}. Use literal base and pattern values before moving content beneath ${base}.`);
            }
            continue;
        }
        if (baseText) claimedStrings.add(baseText.start);
        for (const pattern of patterns) claimedStrings.add(pattern.start);
        const targetBase = targetOf(moves, base) ?? base;
        if (baseText && fs.existsSync(base)) {
            const anchorChanged = moduleBase && registryDir !== targetRegistryDir;
            if (targetBase !== base || anchorChanged) {
                const written = spellBase(root, targetRegistryDir, targetBase, baseText.value, !!moduleBase);
                if (written !== baseText.value) edits.push({ start: baseText.start, end: baseText.end, text: quoteString(written, registry.source[baseText.start]!) });
            }
        }
        const before = matcher(base, patterns.map(item => item.value));
        const afterPatterns = patterns.map(pattern => {
            const written = movePattern(base, targetBase, pattern.value, moves);
            if (written !== pattern.value) edits.push({ start: pattern.start, end: pattern.end, text: quoteString(written, registry.source[pattern.start]!) });
            return written;
        });
        const after = matcher(targetBase, afterPatterns);
        globs.push({ collection, contains: before });

        const changed = [...moves.files].filter(([from]) => before(from));
        const joined = [...moves.files].filter(([from, to]) => !before(from) && after(to));
        if (!changed.length && !joined.length) continue;
        const generator = property(options, "generateId");
        const generate = generator ? customId(registry.scope.value(generator)) : undefined;
        if (generator && !generate) {
            throw new Error(`Cannot prove IDs for Astro collection ${collection.name} in ${registry.file}. Its custom generateId is dynamic. Update the IDs by hand or use a literal path-based generator before moving these entries.`);
        }
        const id = (file: string, relative: string) => generate ? generate(relative) : defaultId(file, relative);
        const collectionIds = new Map<string, string | undefined>();
        const destinations = new Map<string, string>();
        for (const [from, to] of changed) {
            const oldId = id(from, relativeEntry(base, from));
            const newId = after(to) ? id(from, relativeEntry(targetBase, to)) : undefined;
            if (newId !== undefined) addDestination(destinations, collection.name, newId, to);
            if (oldId === newId) continue;
            collectionIds.set(oldId, newId);
            if (++count > SHOWN_NOTES) continue;
            notes.push(newId === undefined
                ? `Astro collection ${collection.name} stops selecting ${relativeEntry(root, from)} (ID ${JSON.stringify(oldId)}). Check computed lookups and URLs.`
                : `Astro collection ${collection.name} changes ID ${JSON.stringify(oldId)} to ${JSON.stringify(newId)}. Check computed lookups and URLs built from entry.id.`);
        }
        for (const [from, to] of joined) {
            const newId = id(from, relativeEntry(targetBase, to));
            addDestination(destinations, collection.name, newId, to);
            if (++count <= SHOWN_NOTES) notes.push(`Astro collection ${collection.name} starts selecting ${relativeEntry(root, to)} (ID ${JSON.stringify(newId)}).`);
        }
        if (collectionIds.size || joined.length) {
            // An unchanged entry can collide with a name the slugger normalises.
            for (const file of existingEntries(base, before)) {
                if (moves.files.has(file)) continue;
                const current = id(file, relativeEntry(base, file));
                if (destinations.has(current)) addDestination(destinations, collection.name, current, file);
                if (collectionIds.has(current)) throw new Error(`Astro collection ${collection.name} has an ambiguous old ID ${JSON.stringify(current)} at ${file}. Give the entries distinct IDs before moving them.`);
            }
        }
        if (collectionIds.size) ids.set(collection.name, collectionIds);
    }
    if (count > SHOWN_NOTES) notes.push(`...and ${count - SHOWN_NOTES} more Astro collection membership or ID changes.`);
    return { ids, notes, globs, edits, claimedStrings };
}

function localBase(value: string, file: string, collection: string): string {
    try { return fileURLToPath(new URL(value, pathToFileURL(file))); } catch (error) {
        throw new Error(`Astro collection ${collection} in ${file} has an invalid local base URL ${JSON.stringify(value)}. Use a URL relative to import.meta.url that names a local folder.`, { cause: error });
    }
}

function spellBase(root: string, registry: string, target: string, previous: string, moduleBase: boolean): string {
    const relative = relativeEntry(moduleBase ? registry : root, target) || ".";
    let written = path.isAbsolute(previous) ? target : relative;
    if (previous.startsWith("./") && written !== ".." && !written.startsWith("../")) written = "./" + (written === "." ? "" : written);
    if (moduleBase) written = previous.startsWith("file:") ? pathToFileURL(target).href : encodeURI(written).replace(/[?#]/g, encodeURIComponent);
    if (previous.endsWith("/") && !written.endsWith("/")) written += "/";
    return written;
}

function addDestination(destinations: Map<string, string>, collection: string, id: string, file: string): void {
    const existing = destinations.get(id);
    if (existing) throw new Error(`Astro collection ${collection} would have duplicate ID ${JSON.stringify(id)} at ${existing} and ${file}. Choose a distinct filename or slug.`);
    destinations.set(id, file);
}

function existingEntries(base: string, contains: (file: string) => boolean): Iterable<string> {
    if (!fs.statSync(base, { throwIfNoEntry: false })?.isDirectory()) return [];
    return [...new Bun.Glob("**/*").scanSync({ cwd: base, absolute: true, onlyFiles: true })].filter(contains);
}

function matcher(base: string, patterns: string[]) {
    const positive = patterns.filter(pattern => !negative(pattern)).map(pattern => picomatch(pattern.replace(/^\.\//, "")));
    const ignored = patterns.filter(negative).map(pattern => picomatch(pattern.slice(1).replace(/^\.\//, "")));
    return (file: string) => {
        if (!within(file, base) || !CONTENT_FILE.test(file)) return false;
        const relative = relativeEntry(base, file);
        return positive.some(match => match(relative)) && !ignored.some(match => match(relative));
    };
}

function negative(pattern: string): boolean {
    return pattern.startsWith("!") && !pattern.startsWith("!(");
}

function movePattern(base: string, targetBase: string, value: string, moves: MoveSet): string {
    const negated = negative(value);
    const body = negated ? value.slice(1) : value;
    const wildcard = body.search(/[*?[\]{}()!]/);
    const slash = wildcard < 0 ? body.length : body.lastIndexOf("/", wildcard);
    const prefix = slash < 0 ? "" : body.slice(0, slash);
    if (!prefix) return value;
    const before = path.resolve(base, prefix);
    if (!fs.existsSync(before)) return value;
    const after = targetOf(moves, before) ?? before;
    if (!within(after, targetBase)) return value;
    const relative = relativeEntry(targetBase, after);
    if (relative === relativeEntry(base, before)) return value;
    const written = (body.startsWith("./") ? "./" : "") + relative + body.slice(slash);
    return (negated ? "!" : "") + written;
}
