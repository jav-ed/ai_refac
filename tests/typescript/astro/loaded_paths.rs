use super::astro_project;

#[test]
fn routes_a_public_text_asset_with_only_markdown_users_and_reports_prose() {
    // The Rust router must start the helper even without a code importer (9/10).
    let project = astro_project();
    project.write("astro.config.mjs", "export default { base: '/guide' };");
    project.write("public/release.txt", "Example release notes.");
    project.write(
        "guide.md",
        "[Release](/guide/release.txt)\n\nSee /guide/release.txt in prose.",
    );

    let pairs = [("public/release.txt", "public/notes/new.txt")];
    let dry = project.run_from_parent(&pairs, &["--dry-run", "--json"]);
    assert!(
        dry.status.success(),
        "{}",
        String::from_utf8_lossy(&dry.stderr)
    );
    let preview: serde_json::Value = serde_json::from_slice(&dry.stdout).unwrap();
    assert!(
        preview["files"]
            .as_array()
            .unwrap()
            .iter()
            .any(|file| file["path"] == "guide.md")
    );
    assert!(project.exists("public/release.txt"));

    let report = project.move_ok(&pairs);
    assert!(report.contains("guide.md (/guide/release.txt)"), "{report}");
    assert_eq!(
        project.read("guide.md"),
        "[Release](/guide/notes/new.txt)\n\nSee /guide/release.txt in prose."
    );
    assert!(project.exists("public/notes/new.txt"));
}

#[test]
fn a_file_loader_is_a_companion_even_when_the_asset_name_exists_only_in_data() {
    // A code-only preflight never sees the image path. Check output and data ownership (9/10).
    let project = astro_project();
    project.write("astro.config.mjs", "export default {};");
    project.write(
        "src/content.config.ts",
        r#"
          import { defineCollection } from "astro:content";
          import { file } from "astro/loaders";
          const cards = defineCollection({ loader: file("src/data/cards.yml") });
          export const collections = { cards };
        "#,
    );
    project.write("src/assets/card.svg", "<svg/>");
    project.write(
        "src/data/cards.yml",
        "home: { image: ../assets/card.svg }\n",
    );
    project.write("src/data/example.yml", "image: ../assets/card.svg\n");

    let report = project.move_ok(&[("src/assets/card.svg", "src/assets/ui/card.svg")]);
    assert!(
        report.contains("src/data/example.yml (../assets/card.svg)"),
        "{report}"
    );
    assert_eq!(
        project.read("src/data/cards.yml"),
        "home: { image: ../assets/ui/card.svg }\n"
    );
    assert_eq!(
        project.read("src/data/example.yml"),
        "image: ../assets/card.svg\n"
    );
}
