import * as fs from "node:fs";
import * as path from "node:path";
import { slug } from "github-slugger";
import type { Expression } from "oxc-parser";
import { frontmatterText } from "../../Embedded/frontmatter";
import { readYamlDocument } from "../../Embedded/yaml";
import { argument } from "./collections";
import { stringLiteral, unwrap } from "../syntax";

export const CONTENT_FILE = /\.(?:mdx?|markdown|json|mdoc)$/i;

export function relativeEntry(base: string, file: string): string {
    return path.relative(base, file).split(path.sep).join("/");
}

/** Astro's default glob ID uses an explicit slug, or slugifies each relative path segment. */
export function defaultId(file: string, relative: string): string {
    const text = fs.readFileSync(file, "utf8");
    const block = frontmatterText(file, text, file.endsWith(".mdx"));
    let data: { slug?: unknown } | null | undefined;
    if (file.endsWith(".json")) {
        try { data = JSON.parse(text.replace(/^\uFEFF/, "")); } catch (error) {
            throw new Error(`Cannot derive the Astro ID of ${file}: ${error}. Fix the entry JSON before moving it.`);
        }
    } else if (block) {
        data = readYamlDocument(file, block.text).toJS();
    }
    if (data?.slug) return String(data.slug);
    return relative.slice(0, relative.length - path.extname(relative).length).split("/").map(part => slug(part)).join("/").replace(/\/index$/, "");
}

/**
 * A common custom generator keeps the relative entry or drops its extension.
 * Prove those shapes without evaluating arbitrary user code.
 */
export function customId(generator: Expression | null | undefined): ((entry: string) => string) | undefined {
    if (generator?.type !== "ArrowFunctionExpression" && generator?.type !== "FunctionExpression") return undefined;
    const parameter = generator.params[0];
    const field = parameter?.type === "ObjectPattern" && parameter.properties.find(item =>
        item.type === "Property" && !item.computed && item.key.type === "Identifier" && item.key.name === "entry");
    if (!field || field.type !== "Property" || field.value.type !== "Identifier" || generator.async) return undefined;
    const local = field.value.name;
    const body = generator.body;
    const statement = body?.type === "BlockStatement" && body.body.length === 1 ? body.body[0] : undefined;
    const expression = unwrap(body?.type === "BlockStatement" ? statement?.type === "ReturnStatement" ? statement.argument : undefined : body);
    if (expression?.type === "Identifier" && expression.name === local) return entry => entry;
    if (expression?.type !== "CallExpression" || expression.callee.type !== "MemberExpression" || expression.callee.computed) return undefined;
    const { object, property } = expression.callee;
    if (object.type !== "Identifier" || object.name !== local || property.type !== "Identifier" || property.name !== "replace") return undefined;
    const pattern = argument(expression, 0);
    if (pattern?.type !== "Literal" || !("regex" in pattern) || pattern.regex.flags || stringLiteral(argument(expression, 1))?.value !== "") return undefined;
    if (!["\\.md$", "\\.mdx$", "\\.mdx?$", "\\.json$", "\\.[^.]+$"].includes(pattern.regex.pattern)) return undefined;
    const regex = new RegExp(pattern.regex.pattern);
    return entry => entry.replace(regex, "");
}
