import { expect, test } from "bun:test";
import { fixture } from "../fixture";

test("moves a public URL at Astro's base across code, templates, CSS and Markdown (9/10)", () => {
    const site = fixture();
    site.write("astro.config.mjs", `export default { base: "/guide/", publicDir: "Public" };`);
    site.write("Public/logo.svg", "<svg/>");
    site.write("src/index.ts", `export const logo = "/guide/logo.svg?raw";`);
    site.write("src/Page.astro", `<!-- /guide/logo.svg -->
<img src="/guide/logo.svg" alt="Logo">
<a href={'/guide/logo.svg#icon'}>Image</a>
<img src="/logo.svg">
<img src="//example.com/guide/logo.svg">
<style>img { background: url(/guide/logo.svg) }</style>
`);
    site.write("src/main.css", `body { background: url('/guide/logo.svg') } /* url(/guide/logo.svg) */`);
    site.write("Guide.md", `Photo ![logo](/guide/logo.svg) or [this][logo].

[logo]: </guide/logo.svg#icon> "Title"

<img src="/guide/logo.svg">

Prose /guide/logo.svg and \`[example](/guide/logo.svg)\`.
`);
    site.write("src/post.mdx", `export const photo = "/guide/logo.svg";

![logo](/guide/logo.svg)

<img src="/guide/logo.svg" />
`);
    site.write("src/info.json", `{ "logo": "/guide/logo.svg" }`);
    const plan = site.move([["Public/logo.svg", "Public/brand/company logo.svg"]]);
    const url = "/guide/brand/company%20logo.svg";
    expect(site.read("src/index.ts")).toContain(`"${url}?raw"`);
    expect(site.read("src/Page.astro")).toContain(`<img src="${url}" alt="Logo">`);
    expect(site.read("src/Page.astro")).toContain(`href={'${url}#icon'}`);
    expect(site.read("src/Page.astro")).toContain('src="/logo.svg"');
    expect(site.read("src/Page.astro")).toContain('src="//example.com/guide/logo.svg"');
    expect(site.read("src/Page.astro")).toContain(`url(${url})`);
    expect(site.read("src/main.css")).toBe(`body { background: url('${url}') } /* url(/guide/logo.svg) */`);
    expect(site.read("Guide.md")).toContain(`![logo](${url})`);
    expect(site.read("Guide.md")).toContain(`[logo]: <${url}#icon> "Title"`);
    expect(site.read("Guide.md")).toContain(`<img src="${url}">`);
    expect(site.read("Guide.md")).toContain('Prose /guide/logo.svg and `[example](/guide/logo.svg)`.');
    expect(site.read("src/post.mdx").match(/company%20logo/g)).toHaveLength(3);
    expect(site.read("src/info.json")).toContain("/guide/logo.svg");
    expect(plan.notes.join("\n")).toContain("src/info.json (/guide/logo.svg)");
    expect(plan.notes.join("\n")).toContain("Guide.md (/guide/logo.svg)");
});

test("refuses a move out of public when an exact URL would lose its target (8/10)", () => {
    const site = fixture();
    site.write("astro.config.mjs", "export default {};");
    site.write("src/page.astro", '<img src="/logo.svg">');
    site.write("public/logo.svg", "image");
    const before = site.snapshot();
    expect(() => site.move([["public/logo.svg", "src/logo.svg"]])).toThrow("would lose its target");
    expect(site.snapshot()).toEqual(before);
});
