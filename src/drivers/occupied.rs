//! Refuses a move that would replace a file. Rope, the Dart, Go and Rust
//! backends end in a plain filesystem rename, which overwrites on Linux and
//! reports success, so the check has to come before anything is written.

use crate::drivers::markdown::moves::normalize;
use anyhow::{Context, Result, bail};
use std::collections::{HashMap, HashSet};
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

/// One rename on the disk, in the order the backend makes them. A backend that
/// reaches the requested path in two renames lists both, because the first can
/// hit a file nobody named.
pub(super) struct Step {
    pub from: PathBuf,
    pub to: PathBuf,
    /// Why this rename happens when the user did not ask for it.
    pub because: Option<&'static str>,
}

/// The requested moves themselves, for a backend that adds none of its own.
pub(super) fn requested_steps(root: &Path, file_map: &[(String, String)]) -> Vec<Step> {
    file_map
        .iter()
        .map(|(from, to)| Step {
            from: root.join(from),
            to: root.join(to),
            because: None,
        })
        .collect()
}

/// Walks the steps in order and stops at the first that lands on a file. The
/// order matters: `b -> c, a -> b` is fine, `a -> b, b -> c` loses `b`.
pub(super) fn refuse_occupied(root: &Path, steps: &[Step]) -> Result<()> {
    let root = normalize(&std::path::absolute(root)?);
    let shown = |path: &Path| {
        path.strip_prefix(&root)
            .unwrap_or(path)
            .display()
            .to_string()
    };
    let mut vacated: HashSet<PathBuf> = HashSet::new();
    // Target -> the file that goes there earlier in the same call.
    let mut taken: HashMap<PathBuf, PathBuf> = HashMap::new();

    for (index, step) in steps.iter().enumerate() {
        let from = normalize(&std::path::absolute(&step.from)?);
        let to = normalize(&std::path::absolute(&step.to)?);

        let because = step
            .because
            .map(|reason| format!(" ({reason})"))
            .unwrap_or_default();
        if let Some(first) = taken.get(&to) {
            bail!(
                "Target already exists by then: {to}. {first} goes there in the same call, and moving {from} there{because} would replace it. Choose another target.",
                to = shown(&to),
                first = shown(first),
                from = shown(&from),
            );
        }
        if !vacated.contains(&to) && on_disk(&to)? {
            let mut moves_later = false;
            for later in &steps[index + 1..] {
                moves_later |= normalize(&std::path::absolute(&later.from)?) == to;
            }
            let advice = if moves_later {
                "It moves later in the same call: list its move first"
            } else {
                "Choose another target, or move that file away first"
            };
            bail!(
                "Target already exists: {to}. Moving {from} there{because} would replace it. {advice}.",
                to = shown(&to),
                from = shown(&from),
            );
        }

        taken.remove(&from);
        vacated.insert(from.clone());
        vacated.remove(&to);
        taken.insert(to, from);
    }
    Ok(())
}

/// Whether anything has this name, a broken symlink included: a rename
/// replaces that too.
fn on_disk(path: &Path) -> Result<bool> {
    match std::fs::symlink_metadata(path) {
        Ok(_) => Ok(true),
        Err(error) if matches!(error.kind(), ErrorKind::NotFound | ErrorKind::NotADirectory) => {
            Ok(false)
        }
        Err(error) => {
            Err(error).with_context(|| format!("Cannot check whether {} exists", path.display()))
        }
    }
}

#[cfg(test)]
mod tests;
