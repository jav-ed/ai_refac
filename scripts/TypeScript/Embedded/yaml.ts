import { isAlias, isMap, isScalar, isSeq, parseDocument, type Scalar } from "yaml";
import type { Span } from "./parse";

export interface ScalarValue extends Span {
    keys: (string | number)[];
    /** Write a replacement in the same syntax, with the surrounding token and comments intact. */
    render(value: string): string;
    alias?: true;
}

/** Leaves of a YAML document, with offsets measured from its containing file. */
export function yamlScalars(file: string, text: string, offset = 0): ScalarValue[] {
    const doc = readYamlDocument(file, text, true);
    const result: ScalarValue[] = [];
    function visit(node: unknown, keys: (string | number)[], flow: boolean) {
        if (isMap(node)) {
            for (const pair of node.items) {
                if (isScalar(pair.key) && typeof pair.key.value === "string") visit(pair.value, [...keys, pair.key.value], !!node.flow);
            }
        } else if (isSeq(node)) {
            node.items.forEach((value, index) => visit(value, [...keys, index], !!node.flow));
        } else if (isScalar(node) && typeof node.value === "string" && node.range) {
            result.push({ ...scalarSpan(file, node, node.value, text, offset, flow), keys });
        } else if (isAlias(node) && node.range) {
            const target = node.resolve(doc);
            if (!target) throw new Error(`Cannot read YAML alias *${node.source} in ${file}. Define its anchor before the alias.`);
            if (isScalar(target) && typeof target.value === "string") {
                result.push({ keys, value: target.value, start: offset + node.range[0], end: offset + node.range[1], render: JSON.stringify, alias: true });
            }
        }
    }
    visit(doc.contents, [], false);
    return result;
}

export function readYamlDocument(file: string, text: string, keepSourceTokens = false) {
    const doc = parseDocument(text, { keepSourceTokens });
    if (doc.errors.length) {
        throw new Error(`Cannot read YAML in ${file}: ${doc.errors.map(error => error.message).join("\n")}\nFix the YAML before moving paths it may name.`);
    }
    return doc;
}

function scalarSpan(file: string, node: Scalar, value: string, source: string, shift: number, flow: boolean): Omit<ScalarValue, "keys"> {
    const [start, end] = node.range!;
    const fail = (value: string): never => {
        throw new Error(`Cannot write ${JSON.stringify(value)} in the YAML value in ${file}. Quote the value in the input or choose another name.`);
    };
    if (node.srcToken?.type === "block-scalar") {
        const body = node.srcToken.source;
        const indent = /^[ \t]*/.exec(body.split(/\r?\n/).find(line => line.trim()) ?? "")![0];
        const eol = /(?:\r?\n)*$/.exec(body)![0];
        return {
            value, start: shift + end - body.length, end: shift + end,
            render(value) {
                if (/[\r\n]/.test(value) || !indent) return fail(value);
                return indent + value + eol;
            },
        };
    }
    if (node.type === "QUOTE_DOUBLE" || node.type === "QUOTE_SINGLE") {
        const quote = source[start];
        return {
            value, start: shift + start + 1, end: shift + end - 1,
            render(value) {
                if (quote === '"') return JSON.stringify(value).slice(1, -1);
                if (/[\r\n]/.test(value)) return fail(value);
                return value.replaceAll("'", "''");
            },
        };
    }
    return {
        value, start: shift + start, end: shift + end,
        render(value) {
            if (/#|: |[\r\n]|^\s|\s$/.test(value) || (flow && /[[\]{},]/.test(value))) return fail(value);
            const decoded = parseDocument(value);
            if (decoded.errors.length || !isScalar(decoded.contents) || decoded.contents.value !== value) return fail(value);
            return value;
        },
    };
}
