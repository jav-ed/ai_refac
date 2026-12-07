//! Fast preflight for moves that need the Astro-specific TypeScript readers.
//! The helper proves the config, URLs and references before applying edits.

use anyhow::{Context, Result};
use std::path::Path;

const ASTRO_CONFIGS: &[&str] = &["js", "mjs", "cjs", "ts", "mts", "cts"];

pub(in crate::logic) fn project(root: &Path) -> bool {
    if ASTRO_CONFIGS
        .iter()
        .any(|ext| root.join(format!("astro.config.{ext}")).is_file())
    {
        return true;
    }
    let Ok(bytes) = std::fs::read(root.join("package.json")) else {
        return false;
    };
    let Ok(manifest) = serde_json::from_slice::<serde_json::Value>(&bytes) else {
        return false;
    };
    ["dependencies", "devDependencies", "peerDependencies"]
        .iter()
        .any(|group| manifest[group].get("astro").is_some())
}

pub(super) fn public(path: &Path, root: &Path) -> bool {
    path.strip_prefix(root)
        .ok()
        .and_then(|p| p.components().next())
        .is_some_and(|component| component.as_os_str().eq_ignore_ascii_case("public"))
}

pub(super) fn markdown_needs_helper(path: &Path, root: &Path) -> Result<bool> {
    if public(path, root) {
        return Ok(true);
    }
    for extension in ASTRO_CONFIGS {
        let config = root.join(format!("astro.config.{extension}"));
        if config.is_file() {
            let text = std::fs::read_to_string(&config)
                .with_context(|| format!("Cannot read {}", config.display()))?;
            // A custom public directory can use another name, and a config may
            // load a data file that names the asset without code containing its name.
            if text.contains("publicDir")
                || text.contains("srcDir")
                || [".json", ".yaml", ".yml"]
                    .iter()
                    .any(|extension| text.contains(extension))
            {
                return Ok(true);
            }
        }
    }
    for extension in ASTRO_CONFIGS {
        let config = root.join(format!("src/content.config.{extension}"));
        if config.is_file() {
            let text = std::fs::read_to_string(&config)
                .with_context(|| format!("Cannot read {}", config.display()))?;
            if text.contains("astro/loaders") && text.contains("file") {
                return Ok(true);
            }
        }
    }
    Ok(false)
}
