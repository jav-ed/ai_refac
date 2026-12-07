import { Visitor, type CallExpression, type Expression } from "oxc-parser";
import type { Region, Span } from "../../Embedded/parse";
import type { Edit } from "../../Planning/edits";
import { quoteString } from "../../strings";
import type { EntryChanges } from "./moves";
import { argument } from "./collections";
import { property, staticScope, stringLiteral } from "../syntax";

export function replacementId(ids: EntryChanges, collection: string, value: string, file: string): string | undefined {
    const changed = ids.get(collection);
    if (!changed?.has(value)) return undefined;
    const replacement = changed.get(value);
    if (replacement !== undefined) return replacement;
    throw new Error(`Astro reference to ${collection}/${value} in ${file} would lose its entry. Move the file inside the collection's glob or update the reference before moving it.`);
}

export function lookupEdits(file: string, source: string, regions: Region[], ids: EntryChanges): Edit[] {
    if (!ids.size || !source.includes("astro:content")) return [];
    const edits: Edit[] = [];
    for (const { program, shift } of regions) {
        const scope = staticScope(program);
        for (const { call, scopes } of scopedCalls(program)) {
            const first = argument(call, 0);
            if (imported(call.callee, "getEntry")) {
                if (first?.type === "ObjectExpression") byObject(first);
                else byId(literal(first)?.value, argument(call, 1));
            } else if (imported(call.callee, "getEntries") && first?.type === "ArrayExpression") {
                for (const entry of first.elements) if (entry?.type === "ObjectExpression") byObject(entry);
            } else if (call.callee.type === "MemberExpression" && !call.callee.computed && call.callee.property.type === "Identifier"
                && call.callee.property.name === "default" && call.callee.object.type === "CallExpression"
                && imported(call.callee.object.callee, "reference")) {
                if (first?.type === "ObjectExpression") byObject(first);
                else byId(literal(argument(call.callee.object, 0))?.value, first);
            }

            function imported(callee: Expression, member: string): boolean {
                const local = callee.type === "Identifier" ? callee.name
                    : callee.type === "MemberExpression" && callee.object.type === "Identifier" ? callee.object.name : undefined;
                return !!local && !scopes.some(names => names.has(local)) && scope.imported(callee, "astro:content", member);
            }

            function byObject(object: Expression) {
                if (object.type !== "ObjectExpression" || object.properties.some(item => item.type === "SpreadElement")) return;
                const collection = literal(property(object, "collection"))?.value;
                byId(collection, property(object, "id") ?? property(object, "slug"));
            }

            function byId(collection: string | undefined, expression: Expression | undefined) {
                const previous = literal(expression);
                if (!collection || !previous) return;
                const replacement = replacementId(ids, collection, previous.value, file);
                if (replacement === undefined) return;
                const start = previous.start + shift;
                edits.push({ start, end: previous.end + shift, text: quoteString(replacement, source[start]!) });
            }
        }
    }
    return edits;
}

function literal(expression: Expression | undefined): Span | undefined {
    const plain = stringLiteral(expression);
    if (plain) return plain;
    if (expression?.type !== "TemplateLiteral" || expression.expressions.length) return undefined;
    const value = expression.quasis[0]?.value.cooked;
    return value !== undefined && value !== null ? { value, start: expression.start, end: expression.end } : undefined;
}

/** Collect local declarations before proving calls, including ones textually before a shadowing declaration. */
function scopedCalls(program: Region["program"]) {
    const stack: { names: Set<string>; fn: boolean }[] = [{ names: new Set(), fn: true }];
    const calls: { call: CallExpression; scopes: Set<string>[] }[] = [];
    const push = (fn = false) => { stack.push({ names: new Set(), fn }); };
    const pop = () => { stack.pop(); };
    const here = () => stack.at(-1)!.names;
    function bind(node: unknown, names: Set<string>) {
        if (!node || typeof node !== "object") return;
        const item = node as Record<string, unknown>;
        if (item.type === "Identifier") names.add(item.name as string);
        if (item.type === "RestElement") bind(item.argument, names);
        if (item.type === "AssignmentPattern") bind(item.left, names);
        if (item.type === "ArrayPattern") for (const element of item.elements as unknown[]) bind(element, names);
        if (item.type === "ObjectPattern") for (const property of item.properties as Record<string, unknown>[]) bind(property.type === "RestElement" ? property.argument : property.value, names);
    }
    new Visitor({
        BlockStatement() { push(); }, "BlockStatement:exit": pop,
        ForStatement() { push(); }, "ForStatement:exit": pop,
        ForOfStatement() { push(); }, "ForOfStatement:exit": pop,
        ForInStatement() { push(); }, "ForInStatement:exit": pop,
        SwitchStatement() { push(); }, "SwitchStatement:exit": pop,
        CatchClause(node) { push(); bind(node.param, here()); }, "CatchClause:exit": pop,
        FunctionDeclaration(node) { bind(node.id, here()); push(true); node.params.forEach(item => bind(item, here())); },
        "FunctionDeclaration:exit": pop,
        FunctionExpression(node) { push(true); bind(node.id, here()); node.params.forEach(item => bind(item, here())); },
        "FunctionExpression:exit": pop,
        ArrowFunctionExpression(node) { push(true); node.params.forEach(item => bind(item, here())); },
        "ArrowFunctionExpression:exit": pop,
        ClassDeclaration(node) { bind(node.id, here()); },
        VariableDeclaration(node) {
            const names = node.kind === "var" ? [...stack].reverse().find(scope => scope.fn)!.names : here();
            node.declarations.forEach(item => bind(item.id, names));
        },
        CallExpression(call) { calls.push({ call, scopes: stack.map(scope => scope.names) }); },
    }).visit(program);
    return calls;
}
