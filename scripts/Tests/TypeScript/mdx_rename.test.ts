import { expect, test } from "bun:test";
import { uncoveredMdx } from "../../TypeScript/Rename/mdx";
import { readProject } from "../../TypeScript/project";
import { fixture } from "./fixture";

const SOURCE = "import { Hero } from './components';\n\n`<Hero />` is an example.\n\n> ```js\n> <Hero />\n> ```\n\nAn actual <Hero />.\n";

function audit(source: string, locations: number[], name = "Hero") {
    const project = fixture();
    project.write("src/components.ts", "export const Hero = () => null;");
    const file = `${project.root}/src/page.mdx`;
    const edits = locations.map(start => ({ start, end: start + name.length, text: "Banner" }));
    return { file, check: () => uncoveredMdx(readProject(project.root), name, {
        defining: [`${project.root}/src/components.ts`], pages: [{ file, source, edits }], export_aliases: [], new_name: "Banner",
    }) };
}

test("refuses a mapper plan that changes only the import and names the missed JSX line", () => {
    const { file, check } = audit(SOURCE, [SOURCE.indexOf("Hero")]);
    expect(check()).toEqual([{ file, line: 9 }]);
});

test("fails if a mapper edit points into inline code or a nested code fence", () => {
    for (const example of [SOURCE.indexOf("`<Hero") + 2, SOURCE.indexOf("> <Hero") + 3]) {
        const { check } = audit(SOURCE, [SOURCE.indexOf("Hero"), example, SOURCE.lastIndexOf("Hero")]);
        expect(check).toThrow("outside an MDX source name");
    }
});

test("only code uses need edits when source contains code examples and prose", () => {
    const { check } = audit(SOURCE, [SOURCE.indexOf("Hero"), SOURCE.lastIndexOf("Hero")]);
    expect(check()).toEqual([]);
});

test("a JSX prop on an injected component can share the imported component's old prop name", () => {
    const source = "import { Hero } from './components';\n\n<Hero caption='a' /> <Provided caption='b' />\n";
    const { check } = audit(source, [source.indexOf("caption")], "caption");
    expect(check()).toEqual([]);
});
