import ts from "typescript";
import type { ScalarValue } from "../Embedded/yaml";

/** TypeScript's JSONC parser supplies exact offsets, even beside comments and trailing commas. */
export function jsonSource(file: string, text: string, comments: boolean) {
    if (comments) {
        const result = ts.parseConfigFileTextToJson(file, text);
        if (result.error) {
            throw new Error(`Cannot read JSONC in ${file}: ${ts.flattenDiagnosticMessageText(result.error.messageText, "\n")}`);
        }
    } else {
        try { JSON.parse(text.replace(/^\uFEFF/, "")); } catch (error) {
            throw new Error(`Cannot read Astro JSON data in ${file}: ${error}. Fix the JSON before moving paths it may name.`);
        }
    }
    return ts.parseJsonText(file, text);
}

export function jsonScalars(source: ts.JsonSourceFile): ScalarValue[] {
    const strings: ScalarValue[] = [];
    function visit(node: ts.Node, keys: (string | number)[]) {
        if (ts.isStringLiteral(node)) {
            strings.push({ value: node.text, start: node.getStart(source), end: node.end, keys, render: JSON.stringify });
        } else if (ts.isObjectLiteralExpression(node)) {
            for (const property of node.properties) {
                if (ts.isPropertyAssignment(property) && (ts.isStringLiteral(property.name) || ts.isIdentifier(property.name))) {
                    visit(property.initializer, [...keys, property.name.text]);
                }
            }
        } else if (ts.isArrayLiteralExpression(node)) {
            node.elements.forEach((item, index) => visit(item, [...keys, index]));
        }
    }
    const statement = source.statements[0];
    if (statement && ts.isExpressionStatement(statement)) visit(statement.expression, []);
    return strings;
}
