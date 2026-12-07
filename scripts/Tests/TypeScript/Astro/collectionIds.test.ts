import { expect, test } from "bun:test";
import { fixture } from "../fixture";

const CONFIG = `import { defineCollection, reference } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
const blog = defineCollection({ loader: glob({ base: "./src/blog", pattern: "**/*.md" }) });
const display = defineCollection({
  loader: glob({ base: "./src/display", pattern: "**/*.md" }),
  schema: z.object({ featured: reference("blog").default("old-topic"), related: z.array(reference("blog")) }),
});
export const collections = { blog, display };
`;

test("updates literal Astro lookups and schema reference values for a path-based ID (9/10)", () => {
    const site = fixture();
    site.write("src/content.config.ts", CONFIG);
    site.write("src/blog/Old Topic/index.md", "---\ntitle: Old Topic\n---\n");
    site.write("src/display/main.md", "---\nfeatured: old-topic\nrelated: [old-topic, { collection: blog, id: old-topic }]\ntitle: old-topic\n---\n");
    site.write("src/Page.astro", `---
import { getEntry as find, getEntries } from "astro:content";
const post = await find("blog", 'old-topic');
const posts = await getEntries([{ collection: "blog", id: "old-topic" }, { collection: "display", id: "old-topic" }]);
function shadow(find: Function) { return find("blog", "old-topic"); }
---
<a href={` + "\`/blog/\${post?.id}\`" + `}>Read</a>`);
    const plan = site.move([["src/blog/Old Topic/index.md", "src/blog/New Topic.md"]]);
    expect(site.read("src/Page.astro")).toContain(`await find("blog", 'new-topic')`);
    expect(site.read("src/Page.astro")).toContain(`{ collection: "blog", id: "new-topic" }`);
    expect(site.read("src/Page.astro")).toContain(`{ collection: "display", id: "old-topic" }`);
    expect(site.read("src/Page.astro")).toContain(`return find("blog", "old-topic")`);
    expect(site.read("src/Page.astro")).toContain('`/blog/${post?.id}`');
    expect(site.read("src/content.config.ts")).toContain(`reference("blog").default("new-topic")`);
    expect(site.read("src/display/main.md")).toContain("featured: new-topic\nrelated: [new-topic, { collection: blog, id: new-topic }]\ntitle: old-topic");
    expect(plan.notes.join("\n")).toContain('changes ID "old-topic" to "new-topic"');
});

test("keeps explicit slugs and errors on duplicate generated IDs or literal lookups for entries that leave (9/10)", () => {
    const site = fixture();
    site.write("src/content.config.ts", CONFIG);
    site.write("src/blog/old.md", "---\nslug: stable\n---\n");
    site.write("src/blog/Other Page.md", "# Other");
    site.write("src/blog/change.md", "# Change");
    site.write("src/read.ts", 'import { getEntry } from "astro:content";\ngetEntry("blog", "stable");\n');
    expect(site.move([["src/blog/old.md", "src/blog/new.md"]]).notes).toEqual([]);
    const before = site.snapshot();
    expect(() => site.move([["src/blog/change.md", "src/blog/other-page.md"]])).toThrow('duplicate ID "other-page"');
    expect(() => site.move([["src/blog/new.md", "src/elsewhere/new.md"]])).toThrow("would lose its entry");
    expect(site.snapshot()).toEqual(before);
});

test("relocates a literal URL base relative to the content configuration (8/10)", () => {
    const site = fixture();
    site.write("src/content.config.ts", CONFIG.replace('"./src/blog"', 'new URL("./blog/", import.meta.url)'));
    site.write("src/blog/entry.md", "# Entry");
    site.write("src/read.ts", 'import { getEntry } from "astro:content";\ngetEntry("blog", "entry");');
    const plan = site.move([["src/blog", "src/posts"]]);
    expect(site.read("src/content.config.ts")).toContain('base: new URL("./posts/", import.meta.url)');
    expect(site.read("src/read.ts")).toContain('getEntry("blog", "entry")');
    expect(plan.notes).toEqual([]);
});
