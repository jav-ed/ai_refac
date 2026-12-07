//! Send the in-memory MDX sources to the independent parser.

use super::super::RenameRequest;
use super::super::edits::{FileEdits, identifier_offset};
use super::super::plan::Plan;
use crate::drivers::symbol::view;
use crate::drivers::typescript::{files, helper_command, process};
use anyhow::{Context, Result, bail};
use serde::{Deserialize, Serialize};
use std::borrow::Cow;
use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};

#[derive(Serialize)]
struct Page<'a> {
    file: PathBuf,
    source: Cow<'a, str>,
    edits: Vec<Edit<'a>>,
}

#[derive(Serialize)]
struct Edit<'a> {
    start: usize,
    end: usize,
    text: &'a str,
}

#[derive(Serialize)]
struct ExportAlias<'a> {
    file: &'a Path,
    source: &'a str,
}

#[derive(Serialize)]
struct Audit<'a> {
    defining: Vec<PathBuf>,
    pages: Vec<Page<'a>>,
    export_aliases: Vec<ExportAlias<'a>>,
    new_name: &'a str,
}

#[derive(Deserialize)]
pub(super) struct Uncovered {
    pub file: PathBuf,
    pub line: usize,
}

pub(super) async fn uncovered(
    project: &Path,
    request: &RenameRequest,
    plan: &Plan,
    defining: Vec<PathBuf>,
    mapped_mdx: &BTreeSet<PathBuf>,
) -> Result<Vec<Uncovered>> {
    let edited: BTreeMap<_, _> = plan
        .files
        .iter()
        .filter(|file| file.path.extension().is_some_and(|ext| ext == "mdx"))
        .map(|file| (file.path.clone(), file))
        .collect();
    let paths: BTreeSet<_> = files::find(project, &["mdx"])?
        .into_iter()
        .chain(edited.keys().cloned())
        .chain(
            mapped_mdx
                .iter()
                .filter(|file| file.starts_with(project))
                .cloned(),
        )
        .collect();
    let mut pages = Vec::new();
    for file in paths {
        if let Some(planned) = edited.get(&file) {
            pages.push(Page {
                file,
                source: Cow::Borrowed(&planned.old),
                edits: edits(planned, &request.new_name)?,
            });
            continue;
        }
        let mut text = view::read_to_string(&file)
            .with_context(|| format!("Cannot read MDX source {}", file.display()))?;
        // An escaped identifier can denote the old name without spelling it literally.
        if text.contains(&request.symbol) || text.contains("\\u") {
            if text.starts_with('\u{FEFF}') {
                text.drain(..'\u{FEFF}'.len_utf8());
            }
            pages.push(Page {
                file,
                source: Cow::Owned(text),
                edits: Vec::new(),
            });
        }
    }
    if pages.is_empty() {
        return Ok(Vec::new());
    }
    let alias = format!("{} as {}", request.new_name, request.symbol);
    let export_aliases = plan
        .files
        .iter()
        .filter(|file| file.edits.iter().any(|edit| edit.new_text == alias))
        .map(|file| ExportAlias {
            file: &file.path,
            source: &file.new,
        })
        .collect();
    let data = serde_json::to_vec(&Audit {
        defining,
        pages,
        export_aliases,
        new_name: &request.new_name,
    })?;
    let mut command = helper_command(&[
        "mdast-util-from-markdown",
        "mdast-util-mdx",
        "micromark-extension-mdxjs",
    ])
    .await?;
    command.arg("mdx-rename").arg(project).arg(&request.symbol);
    let output =
        process::run_with_input(&mut command, process::Limits::from_env()?, Some(&data)).await?;
    if !output.status.success() {
        bail!(
            "MDX rename source check failed: {}\nNothing was changed.",
            String::from_utf8_lossy(&output.stderr).trim()
        );
    }
    serde_json::from_slice(&output.stdout)
        .context("The MDX rename helper returned an invalid list of uncovered references")
}

fn edits<'a>(file: &'a FileEdits, new_name: &str) -> Result<Vec<Edit<'a>>> {
    // Rust and LSP use UTF-8 bytes. The JavaScript parsers use UTF-16 indices.
    let mut byte = 0;
    let mut utf16 = 0;
    let mut edits = Vec::new();
    for edit in &file.edits {
        let old = &file.old[edit.start..edit.end];
        if identifier_offset(old, &edit.new_text, new_name).is_none() {
            bail!(
                "The TypeScript engine returned an unverifiable MDX rename edit in {} at byte {}. Nothing was changed.",
                file.path.display(),
                edit.start
            );
        }
        let start = utf16 + file.old[byte..edit.start].encode_utf16().count();
        let end = start + old.encode_utf16().count();
        edits.push(Edit {
            start,
            end,
            text: &edit.new_text,
        });
        byte = edit.end;
        utf16 = end;
    }
    Ok(edits)
}
