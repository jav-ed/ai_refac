import * as fs from "node:fs";
import * as path from "node:path";
import type { Expression } from "oxc-parser";
import { parseCode } from "../Embedded/parse";
import { staticScope, stringLiteral } from "./syntax";

const CONFIG_EXTENSIONS = ["js", "mjs", "cjs", "ts", "mts", "cts"];

function configFile(directory: string, stem: string): string | undefined {
    const files = CONFIG_EXTENSIONS.map(extension => path.join(directory, `${stem}.${extension}`)).filter(file => fs.existsSync(file));
    if (files.length > 1) throw new Error(`Multiple ${stem} files in ${directory}: ${files.join(", ")}. Keep the one Astro loads before running refac.`);
    return files[0];
}

export function readAstroConfig(root: string) {
    const file = configFile(root, "astro.config");
    if (!file) return undefined;
    const source = fs.readFileSync(file, "utf8");
    const program = parseCode(file, source);
    const scope = staticScope(program);
    const exported = program.body.find(node => node.type === "ExportDefaultDeclaration")?.declaration;
    let config = exported?.type === "FunctionDeclaration" || exported?.type === "ClassDeclaration"
        || exported?.type === "TSInterfaceDeclaration" ? undefined : scope.value(exported);
    if (config?.type === "CallExpression" && scope.imported(config.callee, "astro/config", "defineConfig")) {
        const first = config.arguments[0];
        config = first?.type === "SpreadElement" ? undefined : scope.value(first);
    }
    function option(name: string, defaultValue: string): string;
    function option(name: string, defaultValue: string, required: boolean): string | undefined;
    function option(name: string, defaultValue: string, required = true): string | undefined {
        const found = findOption(config, name, new Set());
        const value = stringLiteral(scope.value(found?.expression));
        if (value) return value.value;
        if (found && !found.expression) return defaultValue;
        if (!required) return undefined;
        throw new Error(`Cannot determine Astro ${name} in ${file}. Set it to a literal string on the exported config before moving files that depend on it.`);
    }
    function findOption(object: Expression | null | undefined, name: string, seen: Set<Expression>): { expression?: Expression } | undefined {
        if (object?.type !== "ObjectExpression" || seen.has(object)) return undefined;
        const next = new Set([...seen, object]);
        for (const item of [...object.properties].reverse()) {
            if (item.type === "SpreadElement") {
                const nested = findOption(scope.value(item.argument), name, next);
                if (!nested || nested.expression) return nested;
                continue;
            }
            const key = item.key.type === "Identifier" && !item.computed ? item.key.name : stringLiteral(item.key)?.value;
            if (key === name) return { expression: item.value };
            if (key === undefined) return undefined;
        }
        return {};
    }
    return { file, source, program, scope, option };
}

export type AstroConfig = NonNullable<ReturnType<typeof readAstroConfig>>;

export function astroDependency(root: string): boolean {
    const file = path.join(root, "package.json");
    if (!fs.existsSync(file)) return false;
    const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
    return ["dependencies", "devDependencies", "peerDependencies"].some(group => Boolean(manifest?.[group]?.astro));
}

export function contentConfig(root: string, config?: AstroConfig): string | undefined {
    const src = config ? config.option("srcDir", "./src", config.source.includes("srcDir")) : "./src";
    if (src === undefined) return undefined;
    return configFile(path.resolve(root, src), "content.config");
}
