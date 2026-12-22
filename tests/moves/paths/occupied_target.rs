//! A move never replaces a file that is already there. Each case lost a file
//! and reported success before 0.1.7: the backends end in a plain filesystem
//! rename, and that overwrites on Linux. The order of a batch and the files
//! that travel along are unit-tested in `src/drivers/occupied/tests.rs`.

use crate::common::project::{Project, assert_same_tree};
use crate::common::{DART_LOCK, run_cli, stderr_text};

/// The move and its dry run both refuse, name the file, and change nothing.
fn assert_refused(project: &Project, moves: &[(&str, &str)], occupied: &str) {
    let before = project.tree();
    for mode in [&["move"][..], &["move", "--dry-run"][..]] {
        let mut args = mode.to_vec();
        args.extend(["--project-path", project.path().to_str().unwrap()]);
        for (source, target) in moves {
            args.extend(["--source-path", source, "--target-path", target]);
        }
        let output = run_cli(&args);
        let text = stderr_text(&output);
        assert!(!output.status.success(), "{mode:?} must fail:\n{text}");
        assert!(text.contains("already exists"), "{mode:?}:\n{text}");
        assert!(text.contains(occupied), "{mode:?} names the file:\n{text}");
        assert_same_tree(&before, &project.tree());
    }
}

fn python_project() -> Project {
    let project = Project::empty();
    project.write("a/__init__.py", "");
    project.write("b/__init__.py", "");
    project.write("a/x.py", "NAME = 'a/x'\n");
    project.write("b/x.py", "NAME = 'b/x'\n");
    project
}

#[test]
#[ignore = "needs rope (run `refac doctor python`)"]
fn python_keeps_the_file_at_the_target() {
    assert_refused(&python_project(), &[("a/x.py", "b/x.py")], "b/x.py");
}

/// Rope moves to the new folder first and renames there, over any file that
/// has the old name.
#[test]
#[ignore = "needs rope (run `refac doctor python`)"]
fn python_keeps_a_file_with_the_old_name_in_the_new_folder() {
    assert_refused(&python_project(), &[("a/x.py", "b/y.py")], "b/x.py");
}

#[test]
#[ignore = "needs the Dart SDK (run `refac doctor dart`)"]
fn dart_keeps_the_file_at_the_target() {
    let _lock = DART_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let project = Project::empty();
    project.write("pubspec.yaml", "name: t\nenvironment:\n  sdk: ^3.0.0\n");
    project.write("lib/a.dart", "int a = 1;\n");
    project.write("lib/b.dart", "int b = 2;\n");
    assert_refused(&project, &[("lib/a.dart", "lib/b.dart")], "lib/b.dart");
}

fn go_project() -> Project {
    let project = Project::empty();
    project.write("go.mod", "module example.com/t\n\ngo 1.22\n");
    project.write("a/x.go", "package a\n\nfunc X() {}\n");
    project.write("a/y.go", "package a\n\nfunc Y() {}\n");
    project
}

#[test]
#[ignore = "needs gopls (run `refac doctor go`)"]
fn go_keeps_the_file_at_the_target() {
    assert_refused(&go_project(), &[("a/x.go", "a/y.go")], "a/y.go");
}

/// `a/y.go` travels to `b/y.go` with its package, which is where `a/x.go` was
/// asked to go.
#[test]
#[ignore = "needs gopls (run `refac doctor go`)"]
fn go_keeps_a_file_that_travels_to_the_target() {
    assert_refused(&go_project(), &[("a/x.go", "b/y.go")], "b/y.go");
}

/// rust-analyzer refuses for a file of the module tree; it says nothing about
/// one that no `mod` line names.
#[test]
#[ignore = "needs rust-analyzer (run `refac doctor rust`)"]
fn rust_keeps_the_file_at_the_target_outside_the_module_tree() {
    let project = Project::empty();
    project.write(
        "Cargo.toml",
        "[package]\nname = \"t\"\nversion = \"0.1.0\"\nedition = \"2024\"\n",
    );
    project.write("src/lib.rs", "");
    project.write("src/a.rs", "// a\n");
    project.write("src/b.rs", "// b\n");
    assert_refused(&project, &[("src/a.rs", "src/b.rs")], "src/b.rs");
}
