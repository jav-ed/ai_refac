//! Route mapped MDX declarations through the TypeScript rename driver.

use crate::drivers::symbol::rename::{RenameReport, RenameRequest};
use crate::drivers::typescript::rename;
use anyhow::{Result, bail};

pub(super) fn is_mdx(request: &RenameRequest) -> bool {
    request.file.extension().is_some_and(|ext| ext == "mdx")
}

pub(super) async fn rename_symbol(request: RenameRequest) -> Result<RenameReport> {
    require_opt_in(&request)?;
    rename::rename_symbol(request).await
}

pub(super) async fn rename_batch(requests: Vec<RenameRequest>) -> Result<Vec<RenameReport>> {
    for (index, request) in requests.iter().enumerate() {
        require_opt_in(request)?;
        if !request
            .file
            .extension()
            .and_then(|ext| ext.to_str())
            .is_some_and(|ext| {
                matches!(
                    ext,
                    "ts" | "tsx" | "js" | "jsx" | "mts" | "cts" | "mjs" | "cjs" | "astro" | "mdx"
                )
            })
        {
            bail!(
                "An MDX rename batch can only include TypeScript, JavaScript, Astro and MDX files. Rename {} targets {}. Run one batch per language.",
                index + 1,
                request.file.display()
            );
        }
    }
    rename::rename_symbols(requests).await
}

fn require_opt_in(request: &RenameRequest) -> Result<()> {
    if request.astro {
        return Ok(());
    }
    match request.file.extension().and_then(|ext| ext.to_str()) {
        Some("mdx") => bail!(
            "{} is an MDX page. Configure mdx-content-mapper in tsconfig.json and add --astro (or REFAC_ASTRO=1) to rename a symbol declared in it. Nothing was changed.",
            request.file.display()
        ),
        Some("astro") => bail!(
            "{} is an Astro component. Configure @astrojs/ts-content-mapper and add --astro (or REFAC_ASTRO=1). Nothing was changed.",
            request.file.display()
        ),
        _ => Ok(()),
    }
}
