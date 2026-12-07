import type { Expression } from "oxc-parser";
import type { ScalarValue } from "../../Embedded/yaml";
import type { Edit } from "../../Planning/edits";
import type { EntryChanges } from "./moves";
import { argument } from "./collections";
import { replacementId } from "./lookups";
import { properties, stringLiteral, type StaticScope } from "../syntax";

type Field = { keys: (string | "*")[]; collection: string };

export function referenceFields(schema: Expression | undefined, scope: StaticScope): Field[] {
    const fields: Field[] = [];
    walk(schema, [], new Set());
    return fields;

    function walk(node: Expression | undefined, keys: string[], seen: Set<Expression>) {
        const expression = scope.value(node);
        if (!expression || seen.has(expression)) return;
        const next = new Set([...seen, expression]);
        if (expression.type === "ArrowFunctionExpression" || expression.type === "FunctionExpression") {
            if (expression.body?.type === "BlockStatement") {
                const returned = expression.body.body.find(item => item.type === "ReturnStatement");
                if (returned?.type === "ReturnStatement") walk(returned.argument ?? undefined, keys, next);
            } else walk(expression.body ?? undefined, keys, next);
            return;
        }
        if (expression.type !== "CallExpression") return;
        const first = argument(expression, 0);
        if (scope.imported(expression.callee, "astro:content", "reference")) {
            const name = stringLiteral(scope.value(first))?.value;
            if (name) fields.push({ keys, collection: name });
            return;
        }
        if (expression.callee.type !== "MemberExpression" || expression.callee.computed || expression.callee.property.type !== "Identifier") return;
        const { object, property } = expression.callee;
        if (property.name === "object") {
            const definition = scope.value(first);
            if (definition?.type === "ObjectExpression") {
                for (const field of properties(definition)) walk(field.value, [...keys, field.key], next);
            }
        } else if (property.name === "array") {
            walk(first ?? object, [...keys, "*"], next);
        } else {
            // Zod's .optional(), .nullable(), .default(), etc. wrap the underlying schema.
            walk(object, keys, next);
        }
    }
}

export function fieldEdits(file: string, values: ScalarValue[], fields: Field[], ids: EntryChanges, leadingKeys = 0): Edit[] {
    const edits: Edit[] = [];
    for (const scalar of values) {
        for (const { keys, collection } of fields) {
            const at = scalar.keys.slice(leadingKeys);
            if (!keys.every((key, index) => key === "*" ? typeof at[index] === "number" : key === at[index])) continue;
            if (at.length !== keys.length) {
                if (at.length !== keys.length + 1 || (at.at(-1) !== "id" && at.at(-1) !== "slug")) continue;
                const sibling = values.find(item => item.keys.length === scalar.keys.length && item.keys.at(-1) === "collection"
                    && scalar.keys.slice(0, -1).every((key, index) => item.keys[index] === key));
                if (sibling?.value !== collection) continue;
            }
            const value = replacementId(ids, collection, scalar.value, file);
            if (value !== undefined) edits.push({ start: scalar.start, end: scalar.end, text: scalar.render(value) });
        }
    }
    return edits;
}
