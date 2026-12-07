import { parse } from "@astrojs/compiler-rs";
import type { Span } from "./parse";

export interface TemplateUrl extends Span {
    /** True when a JS expression supplies the quoted URL. */
    expression?: boolean;
}

const URL_ATTRIBUTES = new Set(["src", "href", "poster", "xlink:href"]);

interface Attribute {
    name?: { name?: string; namespace?: { name?: string }; };
    value?: {
        type: string;
        value?: unknown;
        expressions?: unknown[];
        quasis?: { value: { cooked?: string } }[];
        expression?: NonNullable<Attribute["value"]>;
        start: number;
        end: number;
    } | null;
}

export function templateUrls(node: unknown, found: TemplateUrl[] = []): TemplateUrl[] {
    if (Array.isArray(node)) {
        for (const item of node) templateUrls(item, found);
        return found;
    }
    if (!node || typeof node !== "object") return found;
    const element = node as { type: string; openingElement?: { attributes: Attribute[] } };
    if (element.type === "AstroScript") return found;
    for (const attribute of element.openingElement?.attributes ?? []) {
        const name = attribute.name?.name;
        const key = attribute.name?.namespace?.name ? `${attribute.name.namespace.name}:${name}` : name;
        if (!key || !URL_ATTRIBUTES.has(key)) continue;
        const expression = attribute.value?.type === "JSXExpressionContainer";
        const literal = expression ? attribute.value?.expression : attribute.value;
        const value = literal?.type === "Literal" ? literal.value
            : literal?.type === "TemplateLiteral" && literal.expressions?.length === 0 ? literal.quasis?.[0]?.value.cooked : undefined;
        if (literal && typeof value === "string" && isSiteUrl(value)) {
            found.push({ value, start: literal.start, end: literal.end, expression });
        }
    }
    for (const child of Object.values(node)) templateUrls(child, found);
    return found;
}

export function isSiteUrl(value: string): boolean {
    return value.startsWith("/") && !value.startsWith("//");
}

/** CommonMark identifies the HTML region. Astro identifies its quoted attribute values. */
export function htmlUrls(text: string, offset: number): TemplateUrl[] {
    if (!text.includes("/")) return [];
    return templateUrls(parse(text).ast.body).map(item => ({ ...item, start: item.start + offset, end: item.end + offset }));
}
