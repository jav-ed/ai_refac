//! Coverage of component files outside the native TypeScript syntax.

use super::{RenameRequest, plan::Plan};
use crate::drivers::typescript::{component_users, files};
use anyhow::{Result, bail};
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};

mod mdx;

const LISTED: usize = 20;
pub(super) const MDX_SETUP: &str = "Install mdx-content-mapper@0.0.4 in the project, add {\"package\": \"mdx-content-mapper\", \"extensions\": [\".mdx\"]} to tsconfig.json's contentMappers, include the MDX files in that config, and run with --astro (or REFAC_ASTRO=1).";

pub async fn check(
    project: &Path,
    request: &RenameRequest,
    plan: &Plan,
    astro: bool,
    mapped_mdx: &BTreeSet<PathBuf>,
) -> Result<()> {
    let defining: Vec<_> = plan.files.iter().map(|file| file.path.clone()).collect();
    let mut unread: Vec<_> = if !astro && !files::find(project, &["astro"])?.is_empty() {
        component_users(project, &request.symbol, &defining, &["astro"])
            .await?
            .iter()
            .map(|file| relative(project, file))
            .collect()
    } else {
        Vec::new()
    };
    let mut incomplete = Vec::new();
    let mut unread_mdx = false;
    for usage in mdx::uncovered(project, request, plan, defining, mapped_mdx).await? {
        let line = format!("{}:{}", relative(project, &usage.file), usage.line);
        if mapped_mdx.contains(&usage.file) {
            incomplete.push(line);
        } else {
            unread_mdx = true;
            unread.push(line);
        }
    }
    if !unread.is_empty() {
        let setup = if unread_mdx {
            MDX_SETUP
        } else {
            "Add --astro and configure the Astro content mapper."
        };
        bail!(
            "`{}` is imported by {} component file(s) that the TypeScript language server cannot read:\n{}\nRenaming it would leave those files on the old name. {setup} Nothing was changed.",
            request.symbol,
            unread.len(),
            shown(&unread),
        );
    }
    if !incomplete.is_empty() {
        bail!(
            "The MDX rename of `{}` is incomplete. The TypeScript engine left source references unedited:\n{}\nNothing was changed.",
            request.symbol,
            shown(&incomplete),
        );
    }
    Ok(())
}

fn relative(project: &Path, file: &Path) -> String {
    file.strip_prefix(project)
        .unwrap_or(file)
        .display()
        .to_string()
}

fn shown(files: &[String]) -> String {
    let mut message = files[..files.len().min(LISTED)].join("\n");
    if files.len() > LISTED {
        message.push_str(&format!("\n... and {} more", files.len() - LISTED));
    }
    message
}
