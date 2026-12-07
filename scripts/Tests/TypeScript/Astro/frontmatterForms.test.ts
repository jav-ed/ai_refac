import { expect, test } from "bun:test";
import { fixture } from "../fixture";

test("updates flow, block and anchored YAML values with an existing target (9/10)", () => {
    const site = fixture();
    site.write("src/assets/hero.webp", "picture");
    site.write("src/assets/old cover.webp", "folded");
    const page = [
        "---",
        "flow: { src: ../assets/hero.webp, list: [../assets/hero.webp, ../missing.png] }",
        "anchor: &cover '../assets/hero.webp' # keep the alias",
        "mirror: *cover",
        "literal: |- # keep the indicator",
        "  ../assets/hero.webp",
        "folded: >-",
        "  ../assets/old",
        "  cover.webp",
        "keepsNewline: |",
        "  ../assets/hero.webp",
        "---",
        "",
    ].join("\r\n");
    site.write("src/content/post.mdx", page);
    site.move([
        ["src/assets/hero.webp", "src/assets/published/hero.webp"],
        ["src/assets/old cover.webp", "src/assets/cover.webp"],
        ["src/content/post.mdx", "src/content/posts/post.mdx"],
    ]);
    const result = site.read("src/content/posts/post.mdx");
    expect(result).toContain("flow: { src: ../../assets/published/hero.webp, list: [../../assets/published/hero.webp, ../missing.png] }");
    expect(result).toContain("anchor: &cover '../../assets/published/hero.webp' # keep the alias\r\nmirror: *cover");
    expect(result).toContain("literal: |- # keep the indicator\r\n  ../../assets/published/hero.webp\r\n");
    expect(result).toContain("folded: >-\r\n  ../../assets/cover.webp\r\n");
    expect(result).toContain("keepsNewline: |\r\n  ../assets/hero.webp\r\n");
});
