use crate::drivers::resolve_resource_path;
use crate::drivers::typescript::dependencies;
use crate::servers::{self, TypeScriptEngine};
use anyhow::{Context, Result, bail};
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tokio::process::Command;

pub(super) async fn locate(engine: TypeScriptEngine, project: &Path) -> Result<PathBuf> {
    match engine {
        TypeScriptEngine::Go => locate_go().await,
        TypeScriptEngine::Tsrs => {
            let project = project.to_path_buf();
            let located =
                tokio::task::spawn_blocking(move || servers::locate(engine.server(), &project))
                    .await??;
            Ok(located.executable)
        }
    }
}

/// Install (when needed) and return the TypeScript 7 native executable that the
/// helper's locked `typescript-native` dependency provides. It runs beside the
/// TypeScript 6 helper because TypeScript 7 removed the JavaScript API that
/// file moves use.
pub(super) async fn locate_go() -> Result<PathBuf> {
    let script_path = resolve_resource_path("scripts/ts_refactor.ts")?;
    let script_dir = script_path
        .parent()
        .context("Could not determine scripts directory")?;
    dependencies::ensure_installed(
        &dependencies::bun_command(),
        script_dir,
        &["typescript-native"],
    )
    .await?;
    let executable = TypeScriptEngine::Go.executable(script_dir)?;
    if !executable.exists() {
        bail!(
            "TypeScript native executable missing: {}. Run `bun install --frozen-lockfile` in {}",
            executable.display(),
            script_dir.display()
        );
    }
    Ok(executable)
}

/// The engine silently ignores some options TypeScript 7 removed (`baseUrl`
/// breaks import resolution without any error), which would turn a rename into
/// a partial one. Its own project loader reports those as config errors, so a
/// failed file listing is the authoritative guard: hard-fail instead of
/// guessing. The listing must also contain the target, otherwise the engine
/// would rename inside a different tsconfig than the one the caller named.
/// A batch checks every file it renames in, with the one listing.
///
/// `astro` lets the engine run the project's content mappers, which is what
/// puts `.astro` and `.mdx` files in the listing. Return the mapped MDX paths so
/// the source check can tell an uncovered page from an incomplete mapper edit.
pub async fn preflight(
    executable: &Path,
    project_root: &Path,
    targets: &[PathBuf],
    timeout: Duration,
    astro: bool,
) -> Result<BTreeSet<PathBuf>> {
    let mut command = Command::new(executable);
    command.args(["-p", ".", "--listFilesOnly"]);
    if astro {
        require_node()?;
        command.arg("--runExternalCode");
    }
    let output = tokio::time::timeout(
        timeout,
        command
            .current_dir(project_root)
            .kill_on_drop(true)
            .output(),
    )
    .await
    .context("The TypeScript engine timed out while loading the project")?
    .context("Could not run the TypeScript native engine")?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let errors: Vec<&str> = stdout
            .lines()
            .chain(stderr.lines())
            .filter(|line| line.contains("error TS"))
            .collect();
        if errors.iter().any(|line| line.contains("TS18068")) {
            bail!(
                "This project's tsconfig.json lists `contentMappers`, which run code from the project's node_modules so the engine can read files such as .astro and .mdx. Add --astro (or REFAC_ASTRO=1) to allow that. Nothing was changed."
            );
        }
        bail!(
            "The TypeScript 7 native engine rejects this project's tsconfig:\n{}\nSymbol rename needs a configuration TypeScript 7 accepts. Nothing was changed.",
            if errors.is_empty() {
                format!(
                    "Exit {}.\n{}\n{}",
                    output.status,
                    stdout.trim(),
                    stderr.trim()
                )
            } else {
                errors.join("\n")
            }
        );
    }
    if astro {
        require_astro_files(project_root, &stdout)?;
    }
    let mdx_files: BTreeSet<_> = stdout
        .lines()
        .map(Path::new)
        .filter(|file| file.extension().is_some_and(|ext| ext == "mdx"))
        .map(|file| {
            file.canonicalize().with_context(|| {
                format!(
                    "TypeScript listed an unreadable MDX file: {}",
                    file.display()
                )
            })
        })
        .collect::<Result<_>>()?;
    for target in targets {
        if target.extension().is_some_and(|ext| ext == "mdx") && !mdx_files.contains(target) {
            bail!(
                "{} is missing from the TypeScript file list for {}. {} Nothing was changed.",
                target.display(),
                project_root.display(),
                super::components::MDX_SETUP,
            );
        }
        let name = target.file_name();
        let listed = stdout
            .lines()
            .map(Path::new)
            .filter(|path| path.file_name() == name)
            .any(|path| {
                path == target
                    || path
                        .canonicalize()
                        .is_ok_and(|canonical| canonical == *target)
            });
        if !listed {
            bail!(
                "{} is not part of the tsconfig in {}. Point --project-path at the package whose tsconfig includes the file.",
                target.display(),
                project_root.display()
            );
        }
    }
    Ok(mdx_files)
}

/// `--astro` renames inside `.astro` files only if the engine reads them. A
/// project that has such files and lists none of them has no content mapper
/// for them, and the rename would silently skip every one.
fn require_astro_files(project_root: &Path, listing: &str) -> Result<()> {
    let has_components =
        !crate::drivers::typescript::files::find(project_root, &["astro"])?.is_empty();
    if has_components && !listing.lines().any(|line| line.ends_with(".astro")) {
        bail!(
            "--astro was given, but the TypeScript engine lists no .astro file of {}. Install @astrojs/ts-content-mapper in the project and list it in tsconfig.json:\n  \"contentMappers\": [{{ \"package\": \"@astrojs/ts-content-mapper\", \"extensions\": [\".astro\"] }}]\nNothing was changed.",
            project_root.display()
        );
    }
    Ok(())
}

/// The Astro and MDX content mappers are Node.js programs the engine starts.
fn require_node() -> Result<()> {
    which::which("node").map(|_| ()).map_err(|_| {
        anyhow::anyhow!(
            "--astro needs Node.js on the PATH: the TypeScript engine starts the project's Astro and MDX content mappers with `node`. Install Node.js and run again. Nothing was changed."
        )
    })
}
