import { expect, test } from "bun:test";
import { fixture } from "../fixture";

test("repairs only exact paths in JSON and YAML directly read by Astro (9/10)", () => {
    const site = fixture();
    site.write("astro.config.mjs", `import fs from "node:fs";
const data = JSON.parse(fs.readFileSync(new URL("./site.json", import.meta.url), "utf8"));
export default { data };`);
    site.write("src/content.config.ts", `import { defineCollection } from "astro:content";
import { file } from "astro/loaders";
const cards = defineCollection({ loader: file("src/data/cards.yml") });
export const collections = { cards };`);
    site.write("src/assets/logo.svg", "<svg/>");
    site.write("src/pages/help.md", "Help");
    site.write("site.json", '{ "logo": "src/assets/logo.svg", "page": "./src/pages/help.md", "missing": "src/assets/unknown.svg" }\n');
    site.write("src/data/cards.yml", "card: { logo: &logo ../assets/logo.svg, backup: *logo, page: ../pages/help.md, caption: 'See ../assets/logo.svg' }\n");
    site.write("notes.yml", "logo: src/assets/logo.svg\n");
    site.move([["src/assets/logo.svg", "src/assets/brand/logo.svg"], ["src/pages/help.md", "src/docs/help.md"]]);
    expect(site.read("site.json")).toBe('{ "logo": "src/assets/brand/logo.svg", "page": "./src/docs/help.md", "missing": "src/assets/unknown.svg" }\n');
    expect(site.read("src/data/cards.yml")).toBe("card: { logo: &logo ../assets/brand/logo.svg, backup: *logo, page: ../docs/help.md, caption: 'See ../assets/logo.svg' }\n");
    expect(site.read("notes.yml")).toBe("logo: src/assets/logo.svg\n");
});
