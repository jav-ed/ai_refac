import * as fs from "node:fs";
import * as path from "node:path";
import type { CallExpression, Expression, Program, StringLiteral } from "oxc-parser";
import { parseCode } from "../../Embedded/parse";
import type { AstroConfig } from "../config";
import { contentConfig } from "../config";
import { properties, property, staticScope, stringLiteral, type StaticScope } from "../syntax";

export interface Collection {
    name: string;
    loader?: CallExpression;
    kind?: "glob" | "file";
    schema?: Expression;
}

export function collectionsOf(root: string, astro: AstroConfig | undefined) {
    const file = contentConfig(root, astro);
    if (!file) return undefined;
    const source = fs.readFileSync(file, "utf8");
    const program = parseCode(file, source);
    const scope = staticScope(program);
    const named = program.body.flatMap(node => node.type === "ExportNamedDeclaration" && node.declaration?.type === "VariableDeclaration"
        ? node.declaration.declarations : []).find(item => item.id.type === "Identifier" && item.id.name === "collections");
    const exported = named ? scope.value(named.init) : exportedObject(program, scope);
    if (exported?.type !== "ObjectExpression") return undefined;

    const collections: Collection[] = properties(exported).map(({ key: name, value }) => {
        const definition = scope.value(value);
        if (definition?.type !== "CallExpression" || !scope.imported(definition.callee, "astro:content", "defineCollection")) return { name };
        const options = scope.value(argument(definition, 0));
        const schema = property(options, "schema");
        const loader = scope.value(property(options, "loader"));
        if (loader?.type !== "CallExpression") return { name, schema };
        const kind = scope.imported(loader.callee, "astro/loaders", "glob") ? "glob"
            : scope.imported(loader.callee, "astro/loaders", "file") ? "file" : undefined;
        return { name, schema, kind, loader };
    });
    return { file, source, scope, collections };
}

export type Collections = NonNullable<ReturnType<typeof collectionsOf>>;

function exportedObject(program: Program, scope: StaticScope) {
    for (const statement of program.body) {
        if (statement.type !== "ExportNamedDeclaration" || statement.source) continue;
        for (const specifier of statement.specifiers) {
            const name = specifier.exported.type === "Identifier" ? specifier.exported.name : specifier.exported.value;
            if (name === "collections") {
                const value = scope.value(specifier.local);
                if (value) return value;
            }
        }
    }
}

export function argument(call: CallExpression, index: number): Expression | undefined {
    const arg = call.arguments[index];
    return arg?.type !== "SpreadElement" ? arg : undefined;
}

export function stringArray(expression: Expression | null | undefined): StringLiteral[] | undefined {
    if (expression?.type !== "ArrayExpression") {
        const single = stringLiteral(expression);
        return single ? [single] : undefined;
    }
    const items = expression.elements.map(item => stringLiteral(item));
    return items.every(item => item !== undefined) ? items : undefined;
}
