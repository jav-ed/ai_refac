import type { Expression, ObjectExpression, Program, Statement, StringLiteral } from "oxc-parser";

type Node = Expression | null | undefined;

export function unwrap(node: Node): Node {
    while (node?.type === "TSAsExpression" || node?.type === "TSSatisfiesExpression" || node?.type === "TSNonNullExpression") {
        node = node.expression;
    }
    return node;
}

export function stringLiteral(node: { type: string } | null | undefined): StringLiteral | undefined {
    if (node?.type !== "Literal") return undefined;
    const literal = node as StringLiteral;
    return typeof literal.value === "string" ? literal : undefined;
}

export function properties(object: ObjectExpression) {
    return object.properties.flatMap(property => {
        if (property.type !== "Property") return [];
        const key = !property.computed && property.key.type === "Identifier" ? property.key.name : stringLiteral(property.key)?.value;
        return key === undefined ? [] : [{ key, value: property.value }];
    });
}

export function property(object: Node, key: string): Expression | undefined {
    return object?.type === "ObjectExpression" ? properties(object).reverse().find(item => item.key === key)?.value : undefined;
}

export function statements(program: Program): Statement[] {
    return program.body.flatMap(statement =>
        statement.type === "ExportNamedDeclaration" ? statement.declaration ? [statement.declaration] : [] : [statement]);
}

/** Resolves only top-level imports and const initializers. Configs are never executed. */
export function staticScope(program: Program) {
    const values = new Map<string, Expression>();
    const imports = new Map<string, { module: string; member: string }>();
    for (const statement of statements(program)) {
        if (statement.type === "VariableDeclaration" && statement.kind === "const") {
            for (const item of statement.declarations) {
                if (item.id.type === "Identifier" && item.init) values.set(item.id.name, item.init);
            }
        }
        if (statement.type !== "ImportDeclaration" || statement.importKind === "type") continue;
        for (const item of statement.specifiers) {
            if (item.type === "ImportSpecifier" && item.importKind === "type") continue;
            const member = item.type === "ImportSpecifier"
                ? item.imported.type === "Identifier" ? item.imported.name : item.imported.value
                : item.type === "ImportNamespaceSpecifier" ? "*" : "default";
            imports.set(item.local.name, { module: statement.source.value, member });
        }
    }

    function value(expression: Node): Node {
        let node = unwrap(expression);
        const seen = new Set<string>();
        while (node?.type === "Identifier" && values.has(node.name) && !seen.has(node.name)) {
            seen.add(node.name);
            node = unwrap(values.get(node.name));
        }
        return node;
    }

    function imported(expression: Node, from: string, member: string, defaultNamespace = false): boolean {
        if (expression?.type === "Identifier") {
            const binding = imports.get(expression.name);
            return binding?.module === from && binding.member === member;
        }
        if (expression?.type !== "MemberExpression" || expression.object.type !== "Identifier") return false;
        const binding = imports.get(expression.object.name);
        const name = !expression.computed && expression.property.type === "Identifier"
            ? expression.property.name : stringLiteral(expression.property)?.value;
        return binding?.module === from && (binding.member === "*" || (defaultNamespace && binding.member === "default")) && name === member;
    }

    return { value, imported };
}

export type StaticScope = ReturnType<typeof staticScope>;

/** A literal URL relative to the module that contains the expression. */
export function importMetaFileUrl(expression: Node, scope: StaticScope): StringLiteral | undefined {
    if (expression?.type !== "NewExpression" || expression.callee.type !== "Identifier" || expression.callee.name !== "URL") return undefined;
    const [arg, module] = expression.arguments;
    if (module?.type !== "MemberExpression" || module.computed || module.object.type !== "MetaProperty"
        || module.object.meta.name !== "import" || module.object.property.name !== "meta"
        || module.property.type !== "Identifier" || module.property.name !== "url") return undefined;
    if (arg?.type === "SpreadElement") return undefined;
    return stringLiteral(scope.value(arg));
}
