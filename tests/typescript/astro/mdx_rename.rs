//! MDX ranges and refusals through the same CLI on both TypeScript engines.

use crate::common::project::{Project, assert_same_tree};
use crate::common::{cli_binary, run_cli, stderr_text};
use std::path::Path;
use std::process::{Command, Output};

const DECLARATIONS: &str = "src/definitions.tsx";
const POST: &str = "src/post.mdx";
const SOURCE: &str = "export function Hero() { return null; }\nexport const greet = (name: string) => `Hi ${name}`;\n";
const CONFIG: &str = r#"{
    "compilerOptions": { "module": "esnext", "moduleResolution": "bundler", "jsx": "preserve", "target": "es2022", "strict": true },
    "include": ["src/**/*"],
    "contentMappers": [{ "package": "mdx-content-mapper", "extensions": [".mdx"] }]
}"#;

fn fixture() -> Project {
    let project = Project::empty();
    project.write("tsconfig.json", CONFIG);
    project.write(DECLARATIONS, SOURCE);
    let mapper =
        Path::new(env!("CARGO_MANIFEST_DIR")).join("scripts/node_modules/mdx-content-mapper");
    assert!(
        mapper.is_dir(),
        "{} missing, run bun install in scripts/",
        mapper.display()
    );
    let link = project.path().join("node_modules/mdx-content-mapper");
    std::fs::create_dir(link.parent().unwrap()).unwrap();
    std::os::unix::fs::symlink(mapper, link).unwrap();
    project
}

fn run(project: &Project, args: &[&str]) -> Output {
    let mut command = vec![
        "rename",
        "--project-path",
        project.path().to_str().unwrap(),
        "--astro",
    ];
    command.extend_from_slice(args);
    run_cli(&command)
}

fn rename(project: &Project, file: &str, old: &str, new: &str) -> Output {
    run(
        project,
        &["--file", file, "--symbol", old, "--new-name", new],
    )
}

fn batch(project: &Project, extra: &[&str]) -> Output {
    let file = project.path().join("batch.json");
    let mut args = vec!["--batch", file.to_str().unwrap()];
    args.extend_from_slice(extra);
    run(project, &args)
}

fn succeeded(output: &Output) {
    assert!(output.status.success(), "{}", stderr_text(output));
}

#[test]
fn component_tags_follow_and_examples_stay_text() {
    let project = fixture();
    let original = "---\ntitle: Hero\n---\n\nimport { Hero } from './definitions';\n\nHello 👋 <Hero />. Hero in prose and `<Hero />` in code.\n\n<Hero>\n\nHello\n\n</Hero>\n\n> ```jsx\n> <Hero />\n> ```\n";
    project.write(POST, original);

    succeeded(&rename(&project, DECLARATIONS, "Hero", "Banner"));

    assert_eq!(
        project.read(POST),
        original
            .replace("{ Hero }", "{ Banner }")
            .replace("👋 <Hero", "👋 <Banner")
            .replace("\n<Hero>", "\n<Banner>")
            .replace("</Hero>", "</Banner>")
    );
    assert!(project.read(DECLARATIONS).contains("function Banner()"));
}

#[test]
fn expression_and_jsx_attribute_follow_with_utf8_columns_and_crlf() {
    let project = fixture();
    let original = "import { Hero, greet } from './definitions';\r\n\r\né😀 {greet('World')} <Hero title={greet('Astro')} />\r\n";
    project.write(POST, original);

    succeeded(&rename(&project, DECLARATIONS, "greet", "salute"));

    assert_eq!(project.read(POST), original.replace("greet", "salute"));
}

#[test]
fn mdx_export_and_its_importer_follow_in_single_and_batch_requests() {
    let project = fixture();
    let page = "export const edition = 7;\n\nThe number is {edition}.\n";
    let consumer = "import { edition } from './post.mdx';\nexport const issue = edition;\n";
    project.write(POST, page);
    project.write("src/issue.ts", consumer);
    project.write(
        "batch.json",
        r#"[
      {"file":"src/post.mdx","symbol":"edition","new_name":"volume"},
      {"file":"src/post.mdx","symbol":"volume","new_name":"series"},
      {"file":"src/issue.ts","symbol":"issue","new_name":"numberedIssue"}
    ]"#,
    );
    let with_batch = project.tree();
    succeeded(&batch(&project, &["--dry-run"]));
    assert_same_tree(&with_batch, &project.tree());
    succeeded(&batch(&project, &[]));
    assert_eq!(project.read(POST), page.replace("edition", "series"));
    assert_eq!(
        project.read("src/issue.ts"),
        consumer
            .replace("edition", "series")
            .replace("const issue", "const numberedIssue")
    );

    let restored = Command::new(cli_binary())
        .env("REFAC_ASTRO", "1")
        .args([
            "rename",
            "--file",
            POST,
            "--symbol",
            "series",
            "--new-name",
            "edition",
        ])
        .current_dir(project.path())
        .output()
        .unwrap();
    succeeded(&restored);
    assert_eq!(project.read(POST), page);
}

#[test]
fn a_name_appearing_only_in_mdx_prose_leaves_the_page_intact() {
    let project = fixture();
    let page = "import { greet } from './definitions';\n\nHero is a word. `{Hero}` is an example.\n\n{greet('world')}\n";
    project.write(POST, page);
    succeeded(&rename(&project, DECLARATIONS, "Hero", "Banner"));
    assert_eq!(project.read(POST), page);
}

#[test]
fn a_conflicting_binding_in_mdx_scope_rolls_back_an_earlier_batch_step() {
    let project = fixture();
    project.write(POST, "import { Hero, greet } from './definitions';\n\n{(() => { const Banner = () => null; return <><Hero /><Banner /></>; })()}\n\n<Hero /> {greet('world')}\n");
    project.write(
        "batch.json",
        r#"[
      {"file":"src/definitions.tsx","symbol":"greet","new_name":"salute"},
      {"file":"src/definitions.tsx","symbol":"Hero","new_name":"Banner"}
    ]"#,
    );
    let before = project.tree();

    let output = batch(&project, &[]);

    let error = stderr_text(&output);
    assert!(!output.status.success(), "{error}");
    assert!(error.contains("clashes with or shadows"), "{error}");
    assert!(error.contains("1 earlier rename(s) were undone"), "{error}");
    assert_same_tree(&before, &project.tree());
}

#[test]
fn an_mdx_file_excluded_from_the_mapper_is_reported_with_its_source_line() {
    let project = fixture();
    project.write(
        "tsconfig.json",
        &CONFIG.replace(
            "\"include\":",
            "\"exclude\": [\"src/excluded.mdx\"], \"include\":",
        ),
    );
    project.write(POST, "import { Hero } from './definitions';\n\n<Hero />\n");
    project.write("src/components.ts", "export * from './definitions';\n");
    project.write(
        "src/excluded.mdx",
        "import * as components from './components';\n\n<components.Hero />\n",
    );
    let before = project.tree();

    let output = rename(&project, DECLARATIONS, "Hero", "Banner");

    let error = stderr_text(&output);
    assert!(!output.status.success(), "{error}");
    assert!(error.contains("src/excluded.mdx:3"), "{error}");
    assert!(error.contains("contentMappers"), "{error}");
    assert_same_tree(&before, &project.tree());
}

#[test]
fn mdx_can_keep_importing_a_public_reexport_name_after_the_declaration_changes() {
    let project = fixture();
    project.write("src/barrel.ts", "export { Hero } from './definitions';\n");
    let page = "import { Hero } from './barrel';\n\n<Hero />\n";
    project.write(POST, page);

    succeeded(&rename(&project, DECLARATIONS, "Hero", "Banner"));

    assert_eq!(project.read(POST), page);
    assert_eq!(
        project.read("src/barrel.ts"),
        "export { Banner as Hero } from './definitions';\n"
    );
}
