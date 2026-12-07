import * as fs from "node:fs";
import * as path from "node:path";
import { Visitor, type StringLiteral } from "oxc-parser";
import type { AstroConfig } from "../config";
import { argument, type Collection, type Collections } from "../Content/collections";
import { importMetaFileUrl, stringLiteral } from "../syntax";
import { within } from "../../moves";

export interface DataSource {
    file: string;
    config: string;
    literal: StringLiteral;
    collection?: Collection;
}

const DATA_FILE = /\.(?:json|ya?ml)$/i;
const FS_PACKAGES = ["node:fs", "fs", "node:fs/promises", "fs/promises"];

export function dataSources(root: string, astro: AstroConfig | undefined, registry: Collections | undefined): DataSource[] {
    const sources: DataSource[] = [];
    function add(config: string, literal: StringLiteral, collection?: Collection) {
        if (!DATA_FILE.test(literal.value) || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(literal.value)) return;
        const file = path.resolve(root, literal.value);
        if (!within(file, root)) throw new Error(`Astro data ${literal.value} in ${config} is outside ${root}. Use a project-local data file before asking refac to update its paths.`);
        if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
            throw new Error(`Astro data ${literal.value} in ${config} does not name an existing file (${file}). Fix the loader path before moving assets or pages.`);
        }
        sources.push({ file, config, literal, collection });
    }

    if (registry) {
        for (const collection of registry.collections) {
            if (collection.kind !== "file") continue;
            const literal = stringLiteral(registry.scope.value(argument(collection.loader!, 0)));
            if (literal) add(registry.file, literal, collection);
        }
    }
    if (astro) {
        new Visitor({
            ImportDeclaration(node) {
                if (node.importKind !== "type" && node.source.value.startsWith(".")) add(astro.file, node.source);
            },
            CallExpression(node) {
                const readsFile = FS_PACKAGES.some(module =>
                    astro.scope.imported(node.callee, module, "readFile", true)
                    || astro.scope.imported(node.callee, module, "readFileSync", true));
                if (!readsFile) return;
                const arg = astro.scope.value(argument(node, 0));
                const literal = stringLiteral(arg) ?? importMetaFileUrl(arg, astro.scope);
                if (literal) add(astro.file, literal);
            },
        }).visit(astro.program);
    }
    return sources;
}
