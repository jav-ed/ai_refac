//! Recorded shapes of willRenameFiles answers, independent of how much a
//! particular server build happens to shorten on a given run.
use super::super::tests::{project, uri};
use super::*;
use serde_json::json;

fn moved(before: &str, server: &str) -> String {
    let dir = project(&[("src/main/kotlin/a/Example.kt", before)]);
    let root = dir.path().join("src/main/kotlin/a");
    let from = uri(&root.join("Example.kt"));
    let to = uri(&root.join("store/Example.kt"));
    let request = json!({ "files": [{ "oldUri": from, "newUri": to }] });
    let mut answer = json!({ "documentChanges": [{
        "textDocument": {"uri": to},
        "edits": edits_between(before, server),
    }] });
    keep_imports(
        "workspace/willRenameFiles",
        &mut answer,
        &request,
        &Path::to_path_buf,
    )
    .unwrap();
    let edits = serde_json::from_value(answer["documentChanges"][0]["edits"].take()).unwrap();
    apply_text_edits(before, edits).unwrap()
}

// 8/10: the same private constant stayed short everywhere except in a lambda.
#[test]
fn the_own_companion_stays_implicit_inside_a_lambda() {
    let before = r#"package a

class Example {
    fun read() = listOf("x").map { it + CLAIM }
    fun explicit() = Example.Companion.CLAIM
    private companion object { const val CLAIM = "files.claim" }
}
"#;
    let expected = before.replace("package a", "package a.store");
    let server = expected.replace("it + CLAIM", "it + Example.Companion.CLAIM");
    assert_eq!(moved(before, &server), expected);
}

// 9/10: the added qualifier and the new line break formed one changed run.
// A reference that already wrote its package must still follow the move.
#[test]
fn a_local_constructor_keeps_its_spelling_and_line_breaks() {
    let before = "package a\n\ninternal data class Id(val n: Int)\nfun make() = Id(1)\nfun explicit() = a.Id(2)\n";
    let expected = before
        .replace("package a", "package a.store")
        .replace("a.Id(2)", "a.store.Id(2)");
    let server = expected.replace("= Id(1)", "=\n    a.store.Id(1)");
    assert_eq!(moved(before, &server), expected);
}

// 9/10: an earlier group imported the class while the test was still in a.
// Only a direct import becomes redundant when the test joins it.
#[test]
fn a_test_joins_the_package_of_its_already_moved_class() {
    let before = "package a\n\nimport a.store.State\nimport a.store.State as Alias\nimport a.store.State.Entry\nimport a.store.*\nimport a.storehouse.Box\n\nclass Example\n";
    let kept = before.replace("package a", "package a.store");
    let dropped = kept.replace("import a.store.State\n", "");
    assert_eq!(moved(before, &dropped), dropped);
    assert_eq!(moved(before, &kept), dropped);
}

// 9/10: an explicit import can take precedence over a same-package name.
// A line in a string that looks like an import is user data.
#[test]
fn a_shadowed_type_stays_qualified_and_import_text_in_a_string_survives() {
    let before = r#"package a

class Example
fun make() = Example()
val snippet = """
import a.store.Example
"""
"#;
    let server = before
        .replace("package a", "package a.store\n\nimport other.Example")
        .replace("= Example()", "= a.store.Example()");
    assert_eq!(moved(before, &server), server);
}

/// The server's answer for `Store.kt`, which stays in `a` while `Shared.kt`
/// (declaring `Shared` and `Inventory`) moves to `a.store`.
fn stayed(store: &str, server: &str) -> String {
    let shared = "package a\n\ninternal class Shared(val n: Int)\nclass Inventory\n";
    let dir = project(&[
        ("src/main/kotlin/a/Store.kt", store),
        ("src/main/kotlin/a/Shared.kt", shared),
    ]);
    let root = dir.path().join("src/main/kotlin/a");
    let request = json!({ "files": [{
        "oldUri": uri(&root.join("Shared.kt")),
        "newUri": uri(&root.join("store/Shared.kt")),
    }] });
    let mut answer = json!({ "documentChanges": [{
        "textDocument": {"uri": uri(&root.join("Store.kt"))},
        "edits": edits_between(store, server),
    }] });
    keep_imports(
        "workspace/willRenameFiles",
        &mut answer,
        &request,
        &Path::to_path_buf,
    )
    .unwrap();
    let edits = serde_json::from_value(answer["documentChanges"][0]["edits"].take()).unwrap();
    apply_text_edits(store, edits).unwrap()
}

// 2b of 2026-12-21: a file that stayed got one moved class imported and the
// other written in full, with a new line break.
#[test]
fn a_file_that_stays_imports_a_moved_class_instead_of_its_full_name() {
    let store = "package a\n\nimport x.Y\nimport z.W\n\nclass Store {\n    private val shared = Shared(1)\n    fun inventory() = Inventory()\n}\n";
    let server = "package a\n\nimport a.store.Inventory\nimport x.Y\nimport z.W\n\nclass Store {\n    private val shared =\n        a.store.Shared(1)\n    fun inventory() = Inventory()\n}\n";
    let expected = "package a\n\nimport a.store.Inventory\nimport a.store.Shared\nimport x.Y\nimport z.W\n\nclass Store {\n    private val shared = Shared(1)\n    fun inventory() = Inventory()\n}\n";
    assert_eq!(stayed(store, server), expected);
}

#[test]
fn a_file_without_imports_gets_an_import_block_for_the_moved_class() {
    let store = "package a\n\nclass Store {\n    val shared = Shared(1)\n}\n";
    let server = "package a\n\nclass Store {\n    val shared = a.store.Shared(1)\n}\n";
    let expected =
        "package a\n\nimport a.store.Shared\n\nclass Store {\n    val shared = Shared(1)\n}\n";
    assert_eq!(stayed(store, server), expected);
}

// Only a declaration the move took to that package loses its prefix; an
// explicit import of another class of the same name keeps it too.
#[test]
fn a_prefix_before_a_name_the_move_did_not_take_stays() {
    let store = "package a\n\nclass Store {\n    val other = Other()\n}\n";
    let server = "package a\n\nclass Store {\n    val other = a.store.Other()\n}\n";
    assert_eq!(stayed(store, server), server);

    let shadowed = "package a\n\nimport b.Shared as Kept\nimport c.Shared\n\nclass Store {\n    val shared = Shared(1)\n}\n";
    let server = shadowed.replace("= Shared(1)", "= a.store.Shared(1)");
    assert_eq!(stayed(shadowed, &server), server);
}
