use super::*;
use std::fs;

/// Runs the check on a folder that holds `files`.
fn check(files: &[&str], moves: &[(&str, &str)]) -> Result<()> {
    let dir = tempfile::tempdir().unwrap();
    for file in files {
        fs::create_dir_all(dir.path().join(file).parent().unwrap()).unwrap();
        fs::write(dir.path().join(file), file).unwrap();
    }
    let moves: Vec<(String, String)> = moves
        .iter()
        .map(|(from, to)| (from.to_string(), to.to_string()))
        .collect();
    refuse_occupied(dir.path(), &requested_steps(dir.path(), &moves))
}

#[test]
fn a_free_target_and_a_new_folder_pass() {
    check(&["a.py"], &[("a.py", "new/a.py")]).unwrap();
}

#[test]
fn an_existing_file_or_folder_is_refused_however_it_is_spelled() {
    for target in ["b.py", "./b.py", "d/../b.py", "d"] {
        let error = check(&["a.py", "b.py", "d/c.py"], &[("a.py", target)])
            .unwrap_err()
            .to_string();
        assert!(error.contains("already exists"), "{target}: {error}");
        assert!(error.contains("Choose another target"), "{target}: {error}");
    }
}

#[test]
fn a_chain_passes_only_in_the_order_that_frees_the_target_first() {
    let files = ["a.py", "b.py"];
    check(&files, &[("b.py", "c.py"), ("a.py", "b.py")]).unwrap();
    let error = check(&files, &[("a.py", "b.py"), ("b.py", "c.py")])
        .unwrap_err()
        .to_string();
    assert!(error.contains("list its move first"), "{error}");
}

#[test]
fn two_sources_cannot_share_a_target() {
    check(&["a.py", "b.py"], &[("a.py", "c.py"), ("b.py", "./c.py")]).unwrap_err();
}
