import { fromMarkdown } from "mdast-util-from-markdown";
import { mdxFromMarkdown } from "mdast-util-mdx";
import { mdxjs } from "micromark-extension-mdxjs";
import { frontmatterEnd, splitLines } from "../Embedded/frontmatter";
import { parseCode } from "../Embedded/parse";
import type { ResolutionMode } from "../imports";

type Markdown = ReturnType<typeof fromMarkdown>;
type MarkdownNode = Markdown | Markdown["children"][number];
type Ast = Record<string, unknown> & { type: string; start: number; end: number };

export interface Name {
    value: string;
    start: number;
    end: number;
    /** The component that owns this JSX property, starting with its imported binding. */
    component?: string;
}

interface Import {
    specifier: string;
    mode: ResolutionMode;
    bindings: string[];
}

const MDX = { extensions: [mdxjs({ addResult: true })], mdastExtensions: [mdxFromMarkdown()] };

export function readMdx(file: string, source: string): { names: Name[]; imports: Import[]; locals: Set<string> } {
    const lines = splitLines(source);
    const first = frontmatterEnd(file, lines, true);
    const base = lines[first]?.start ?? source.length;
    const names: Name[] = [];
    const imports: Import[] = [];
    const locals = new Set<string>();

    function nodeName(node: Ast, shift: number, component?: string) {
        const value = node.type === "Literal" ? node.value : node.name;
        if (typeof value === "string") names.push({ value, start: shift + node.start, end: shift + node.end, component });
    }

    function jsxName(node: Ast, shift: number) {
        if (node.type === "JSXIdentifier") nodeName(node, shift);
        if (node.type === "JSXMemberExpression") for (const part of [node.object, node.property]) {
            jsxName(ast(part), shift);
        }
    }

    function code(node: Ast, shift: number, parent?: Ast, field?: string) {
        if (node.type === "Identifier" || node.type === "Literal" && isNamedProperty(parent, field)) {
            nodeName(node, shift);
        }
        if (node.type === "JSXOpeningElement" || node.type === "JSXClosingElement") {
            const tag = ast(node.name);
            const component = rootComponent(tag);
            if (component) {
                jsxName(tag, shift);
                for (const attribute of (node.attributes ?? []) as Ast[]) {
                    if (attribute.type === "JSXAttribute") nodeName(ast(attribute.name), shift, component);
                }
            }
        }
        if (["FunctionDeclaration", "VariableDeclarator", "ClassDeclaration"].includes(node.type)
            && isAst(node.id) && node.id.type === "Identifier" && typeof node.id.name === "string") {
            locals.add(node.id.name);
        }
        const specifier = moduleString(node.source);
        if (specifier !== undefined && ["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration", "ImportExpression"].includes(node.type)) {
            const bindings = node.type === "ImportDeclaration"
                ? (node.specifiers as Ast[]).map(specifier => String(ast(specifier.local).name)) : [];
            imports.push({ specifier, mode: node.type === "ImportExpression" ? "import" : "source", bindings });
        }
        if (node.type === "CallExpression" && isAst(node.callee) && node.callee.type === "Identifier" && node.callee.name === "require") {
            const specifier = moduleString((node.arguments as Ast[])[0]);
            if (specifier !== undefined) imports.push({ specifier, mode: "require", bindings: [] });
        }
        for (const [key, value] of Object.entries(node)) {
            const children = Array.isArray(value) ? value : [value];
            for (const child of children) if (isAst(child)) code(child, shift, node, key);
        }
    }

    function markdown(node: MarkdownNode) {
        switch (node.type) {
            case "mdxjsEsm": {
                // The Markdown parser finds true ESM boundaries (including nested fences).
                // Parse the ESM as JSX with Oxc, as for the move engine.
                const start = base + offset(node.position?.start.offset);
                code(ast(parseCode(`${file}.jsx`, node.value)), start);
                break;
            }
            case "mdxFlowExpression":
            case "mdxTextExpression":
                // MDX's Acorn tree maps expression tokens back through quote and list prefixes.
                code(ast(node.data?.estree), base);
                break;
            case "mdxJsxFlowElement":
            case "mdxJsxTextElement": {
                const component = node.name?.split(".")[0];
                if (node.name && component && (node.name.includes(".") || isComponent(component))) {
                    const open = base + offset(node.position?.start.offset);
                    const end = base + offset(node.position?.end.offset);
                    addTagNames(source, node.name, open + 1, names);
                    if (!source.slice(end - 2, end).endsWith("/>")) {
                        const close = source.lastIndexOf("<", end - 1);
                        if (close <= open || !source.startsWith("</", close)) throw new Error("Missing JSX closing tag position");
                        addTagNames(source, node.name, close + 2, names);
                    }
                }
                for (const attribute of node.attributes) {
                    if (attribute.type === "mdxJsxExpressionAttribute") {
                        code(ast(attribute.data?.estree), base);
                        continue;
                    }
                    if (component && node.name && (node.name.includes(".") || isComponent(component))) {
                        const start = base + offset(attribute.position?.start.offset);
                        names.push({ value: attribute.name, start, end: start + attribute.name.length, component });
                    }
                    if (attribute.value && typeof attribute.value === "object") code(ast(attribute.value.data?.estree), base);
                }
                break;
            }
        }
        if ("children" in node) node.children.forEach(markdown);
    }

    try {
        markdown(fromMarkdown(source.slice(base), MDX));
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        const cause = error instanceof Error && error.cause instanceof Error ? ` (${error.cause.message})` : "";
        const line = error && typeof error === "object" && "line" in error && typeof error.line === "number" ? `:${first + error.line}` : "";
        throw new Error(`Cannot verify MDX source ${file}${line}: ${reason}${cause}`);
    }
    return { names, imports, locals };
}

function isAst(node: unknown): node is Ast {
    return !!node && typeof node === "object" && "type" in node && typeof node.type === "string"
        && "start" in node && typeof node.start === "number" && "end" in node && typeof node.end === "number";
}

function ast(node: unknown): Ast {
    if (!isAst(node)) throw new Error("The parser did not supply a positioned JavaScript syntax node");
    return node;
}

function offset(value: number | undefined): number {
    if (value === undefined) throw new Error("The parser did not supply a source offset");
    return value;
}

function isComponent(name: string): boolean {
    return !/^[a-z]|[-:]/.test(name);
}

function rootComponent(node: Ast): string | undefined {
    if (node.type === "JSXMemberExpression") {
        const root = ast(node.object);
        return root.type === "JSXIdentifier" ? String(root.name) : rootComponent(root);
    }
    return node.type === "JSXIdentifier" && typeof node.name === "string" && isComponent(node.name) ? node.name : undefined;
}

function addTagNames(source: string, tag: string, start: number, names: Name[]) {
    if (!source.startsWith(tag, start)) throw new Error(`Invalid source offset for JSX tag ${tag}`);
    for (const value of tag.split(".")) {
        names.push({ value, start, end: start + value.length });
        start += value.length + 1;
    }
}

function isNamedProperty(parent: Ast | undefined, field: string | undefined): boolean {
    return (field === "property" && parent?.type === "MemberExpression")
        || (field === "key" && (parent?.type === "Property" || parent?.type === "PropertyDefinition" || parent?.type === "MethodDefinition"))
        || (field === "imported" && parent?.type === "ImportSpecifier")
        || (field === "exported" && (parent?.type === "ExportSpecifier" || parent?.type === "ExportAllDeclaration"));
}

function moduleString(node: unknown): string | undefined {
    if (!isAst(node)) return undefined;
    if (node.type === "Literal" && typeof node.value === "string") return node.value;
    if (node.type === "TemplateLiteral" && Array.isArray(node.expressions) && node.expressions.length === 0) {
        const cooked: unknown = (node.quasis as { value: { cooked: string | null } }[])[0]?.value.cooked;
        return typeof cooked === "string" ? cooked : undefined;
    }
    return undefined;
}
