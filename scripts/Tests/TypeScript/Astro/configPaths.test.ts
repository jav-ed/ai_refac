import { expect, test } from "bun:test";
import { fixture } from "../fixture";

test("edits JSONC path values only and keeps importers working through the new aliases (9/10)", () => {
    const site = fixture();
    const before = `{
  // project coverage
  "include": ["src/index.ts", "./src/old/**/*", "src/old", "src/old-other/**/*"],
  "exclude": ["src/old/ignored", "dist"], // generated outputs
  "compilerOptions": {
    "moduleResolution": "bundler", "module": "esnext",
    "paths": { "@widgets/*": ["./src/old/*"], "@fixed": ["./src/old/widget.ts"], "@outside/*": ["./src/old-other/*"] },
  },
}
`;
    site.write("tsconfig.json", before);
    site.write("src/old/widget.ts", "export const widget = 1;");
    site.write("src/old/ignored/private.ts", "export const secret = 0;");
    site.write("src/index.ts", 'import { widget } from "@widgets/widget";\nimport { widget as fixed } from "@fixed";\nexport { widget, fixed };');
    site.write("astro.config.mjs", 'export default { folders: ["src/old/", "./src/old/**/*.ts", "src/old-other/*"] };');
    site.move([["src/old", "src/widgets"]]);
    expect(site.read("tsconfig.json")).toBe(before.replaceAll(/src\/old(?=[/"])/g, "src/widgets"));
    expect(site.read("src/index.ts")).toContain('from "@widgets/widget"');
    expect(site.read("src/index.ts")).toContain('from "@fixed"');
    expect(site.read("astro.config.mjs")).toBe('export default { folders: ["src/widgets/", "./src/widgets/**/*.ts", "src/old-other/*"] };');
    // A second move has to discover the same aliases from the rewritten JSONC.
    site.move([["src/widgets", "src/final"]]);
    expect(site.read("tsconfig.json")).toContain('"@widgets/*": ["./src/final/*"]');
});
