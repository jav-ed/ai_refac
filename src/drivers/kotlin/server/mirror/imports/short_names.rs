//! A move changes where declarations live, not how a file writes their names.
//! The server sometimes writes a short name out in full anyway (a constructor
//! call, a companion constant in a lambda), with a new line break to fit it,
//! and a moved file can keep an import of its own new package. Both are undone
//! here, for every file of the move, moved or not.
//!
//! Why a short name is safe: it resolved to the moved declaration before the
//! move, so no local scope (a local, a member, a nested class, a type
//! parameter) shadows it there, and a move changes no local scope. Above
//! those, Kotlin tries explicit imports, then the file's own package, then
//! star imports. A declaration in the file's package needs nothing; one that
//! moved elsewhere needs its explicit import, which nothing but another
//! explicit import or a top-level declaration of the same name in the file
//! can contest. In those two cases the full name stays.
use super::super::edits::{offsets, tokens};
use super::super::restore::import_path;
use super::super::untouched::header_end;
use super::Cause;
use crate::drivers::kotlin::declarations::top_level::{declarations, track_literals};
use crate::drivers::kotlin::declarations::{declared_package, top_level_types};
use similar::{Algorithm, DiffTag, capture_diff_slices};
use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;

/// What becomes of a prefix the server put before a short name.
#[derive(Debug, PartialEq)]
enum Prefix {
    /// The server's text stays.
    Keep,
    /// The short name comes back; it resolves as it is.
    Drop,
    /// The short name comes back with this import.
    Import(String),
}

impl Cause {
    /// `after` with the short names of `before` back where the move did not
    /// need them changed, and the imports that brings. `package` is the file's
    /// package after the change.
    pub(super) fn keep_short_names(
        &self,
        path: &Path,
        before: &str,
        after: String,
        package: Option<&str>,
    ) -> String {
        let Self::Move { pairs, left } = self else {
            return after;
        };
        if path.extension().is_none_or(|ext| ext != "kt") {
            return after;
        }
        // A file renamed in place takes its class's name along: that is the
        // rename's step, which the server does without this one.
        if pairs
            .iter()
            .any(|(from, to)| path == from && from.file_name() != to.file_name())
        {
            return after;
        }
        let moved = package.is_some()
            && declared_package(before).as_deref() != package
            && pairs.iter().any(|(from, _)| path.starts_with(from));

        let (header, body) = after.split_at(header_end(&after));
        let (header, bound) = clean_header(header, package.filter(|_| moved));
        let types = top_level_types(before);
        let declared: BTreeSet<String> = declarations(before).into_iter().map(|d| d.name).collect();
        // The package a moved declaration of this name lives in now.
        let moved_to = |name: &str| -> Vec<&str> {
            left.values()
                .filter_map(|names| names.get(name)?.as_deref())
                .collect()
        };
        let decide = |prefix: &str, name: &str| -> Prefix {
            if let Some(paths) = bound.get(name) {
                // Only the import of this very declaration lets the prefix go.
                let own = format!("{prefix}.{name}");
                return if paths.iter().all(|path| *path == own) {
                    Prefix::Drop
                } else {
                    Prefix::Keep
                };
            }
            if let Some(owner) = prefix.strip_suffix(".Companion") {
                let owner = package
                    .and_then(|package| super::after_package(owner, package))
                    .unwrap_or(owner);
                return if types.iter().any(|ty| ty == owner) {
                    Prefix::Drop
                } else {
                    Prefix::Keep
                };
            }
            let targets = moved_to(name);
            if Some(prefix) == package {
                return if types.iter().any(|ty| ty == name) || targets.contains(&prefix) {
                    Prefix::Drop
                } else {
                    Prefix::Keep
                };
            }
            if targets.contains(&prefix)
                && !declared.contains(name)
                && !prefix.contains(char::is_whitespace)
            {
                return Prefix::Import(format!("{prefix}.{name}"));
            }
            Prefix::Keep
        };
        let mut imports = BTreeSet::new();
        let body = undo_prefixes(&before[header_end(before)..], body, decide, &mut imports);
        add_imports(&header, &imports) + &body
    }
}

/// The header without the direct imports of `drop` (the moved file's new
/// package), and the names the remaining imports bind, each with the paths
/// that bind it. Aliases, members, star imports and comments stay: they change
/// what a name means.
fn clean_header<'a>(
    header: &'a str,
    drop: Option<&str>,
) -> (String, BTreeMap<&'a str, Vec<&'a str>>) {
    let mut result = String::with_capacity(header.len());
    let mut bound: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
    let (mut depth, mut raw) = (0, false);
    for line in header.split_inclusive('\n') {
        let code = depth == 0 && !raw;
        track_literals(line, &mut depth, &mut raw);
        if code && let Some(path) = import_path(line) {
            if let Some((home, name)) = path.rsplit_once('.')
                && Some(home) == drop
                && name != "*"
                && !name.contains(char::is_whitespace)
            {
                if let Some(at) = line.find("//") {
                    result.push_str(&line[at..]);
                }
                continue;
            }
            let fqn = path.split_whitespace().next().unwrap_or(path);
            if let Some(name) = path
                .split_whitespace()
                .last()
                .and_then(|part| part.rsplit('.').next())
                .filter(|name| *name != "*")
            {
                bound.entry(name.trim_matches('`')).or_default().push(fqn);
            }
        }
        result.push_str(line);
    }
    (result, bound)
}

/// `after`, where every prefix newly inserted right before the same bare
/// identifier is decided by `decide`. A replaced package, a changed name, or
/// a member access after a dot belongs to the move. The prefix can share a
/// changed run with a line break, which then goes as well.
fn undo_prefixes(
    before: &str,
    after: &str,
    decide: impl Fn(&str, &str) -> Prefix,
    imports: &mut BTreeSet<String>,
) -> String {
    let (old, new) = (tokens(before), tokens(after));
    let (a, b) = (offsets(&old), offsets(&new));
    let mut result = String::with_capacity(after.len());
    for op in capture_diff_slices(Algorithm::Myers, &old, &new) {
        let (tag, from, to) = op.as_tag_tuple();
        let original = &before[a[from.start]..a[from.end]];
        let changed = &after[b[to.start]..b[to.end]];
        let decision = if tag != DiffTag::Equal
            && original.trim().is_empty()
            && let Some(prefix) = changed.trim().strip_suffix('.')
            && let Some(&name) = old.get(from.end)
            && name.starts_with(|ch: char| ch.is_alphabetic() || ch == '_')
            && new.get(to.end) == Some(&name)
            && !before[..a[from.start]].trim_end().ends_with('.')
        {
            decide(prefix, name)
        } else {
            Prefix::Keep
        };
        match decision {
            Prefix::Keep => result.push_str(changed),
            Prefix::Drop => result.push_str(original),
            Prefix::Import(fqn) => {
                imports.insert(fqn);
                result.push_str(original);
            }
        }
    }
    result
}

/// `header` with an import line for each of `imports` it lacks. Each goes
/// after the last import that sorts before it, so a sorted block stays
/// sorted; a file without imports gets a block after its `package` line.
fn add_imports(header: &str, imports: &BTreeSet<String>) -> String {
    let mut lines: Vec<String> = header.split_inclusive('\n').map(str::to_string).collect();
    for fqn in imports {
        if lines
            .iter()
            .any(|line| import_path(line) == Some(fqn.as_str()))
        {
            continue;
        }
        let line = format!("import {fqn}\n");
        let existing: Vec<usize> = (0..lines.len())
            .filter(|&at| import_path(&lines[at]).is_some())
            .collect();
        if let Some(&first) = existing.first() {
            let at = existing
                .iter()
                .rev()
                .find(|&&at| import_path(&lines[at]).is_some_and(|path| path <= fqn.as_str()))
                .map_or(first, |&at| at + 1);
            lines.insert(at, line);
        } else if let Some(at) = lines
            .iter()
            .position(|line| line.trim_start().starts_with("package "))
        {
            if !lines[at].ends_with('\n') {
                lines[at].push('\n');
            }
            let blank_follows = lines.get(at + 1).is_some_and(|next| next.trim().is_empty());
            lines.splice(
                at + 1..at + 1,
                std::iter::once("\n".to_string())
                    .chain(std::iter::once(line))
                    .chain((!blank_follows).then(|| "\n".to_string())),
            );
        } else {
            lines.insert(0, line + "\n");
        }
    }
    lines.concat()
}
