use crate::common::{cli_binary, stderr_text, stdout_text};
use std::process::Command;

#[test]
fn doctor_checks_the_engine_selected_for_this_rename_suite() {
    // Run this same suite with REFAC_TS_ENGINE=go and REFAC_TS_ENGINE=tsrs.
    let engine = std::env::var("REFAC_TS_ENGINE").unwrap_or_else(|_| "go".into());
    let expected = if engine == "tsrs" {
        "tsrs"
    } else {
        "the TypeScript 7 native engine"
    };
    for arguments in [
        &["doctor", "--json"][..],
        &["doctor", "typescript", "--json"],
    ] {
        let output = Command::new(cli_binary()).args(arguments).output().unwrap();
        assert!(output.status.success(), "{}", stderr_text(&output));
        let reports: Vec<serde_json::Value> = serde_json::from_slice(&output.stdout).unwrap();
        let typescript = reports
            .iter()
            .find(|report| report["language"] == "typescript")
            .unwrap();
        assert_eq!(typescript["server"], expected);
        assert_eq!(typescript["status"], "ready");
        if engine == "tsrs" {
            assert_eq!(typescript["version"], "7.1.0-rc.1");
        }
        if arguments.len() == 3 {
            assert_eq!(typescript["start_check"]["result"], "ok");
        }
    }
}

#[test]
fn a_misspelled_engine_is_a_hard_failure() {
    let project = crate::common::setup_fixture("typescript/rename_project");
    let file = project.path().join("src/lib/util.ts");
    let before = std::fs::read(&file).unwrap();
    let output = Command::new(cli_binary())
        .env("REFAC_TS_ENGINE", "typo")
        .current_dir(project.path())
        .args([
            "rename",
            "--file",
            "src/lib/util.ts",
            "--symbol",
            "total",
            "--new-name",
            "grandTotal",
            "--line",
            "1",
        ])
        .output()
        .unwrap();
    assert!(!output.status.success(), "{}", stdout_text(&output));
    assert!(stderr_text(&output).contains("expected go or tsrs"));
    assert_eq!(std::fs::read(file).unwrap(), before);
}

#[cfg(all(target_os = "linux", target_arch = "x86_64"))]
#[test]
fn a_missing_or_wrong_tsrs_is_reported_without_using_go() {
    use std::fs;
    use std::os::unix::fs::PermissionsExt;

    let install = tempfile::tempdir().unwrap();
    let executable = install.path().join("refac");
    fs::copy(cli_binary(), &executable).unwrap();
    let scripts = install.path().join("scripts");
    fs::create_dir(&scripts).unwrap();
    fs::write(scripts.join("ts_refactor.ts"), "").unwrap();
    let package = if cfg!(target_env = "musl") {
        "linux-x64-musl"
    } else {
        "linux-x64-gnu"
    };
    let tsrs = scripts
        .join("node_modules/@tsrs")
        .join(package)
        .join("tsrs");
    let project = crate::common::setup_fixture("typescript/rename_project");
    let file = project.path().join("src/lib/util.ts");
    let before = fs::read(&file).unwrap();

    for (status, diagnostic) in [
        ("missing", "bun install --frozen-lockfile"),
        ("broken", "Expected tsrs 7.1.0-rc.1"),
    ] {
        if status == "broken" {
            fs::create_dir_all(tsrs.parent().unwrap()).unwrap();
            fs::write(
                &tsrs,
                "#!/bin/sh\nprintf '%s\\n' 'Version 7.1.1-rc (tsrs 0.1.0, example)'\n",
            )
            .unwrap();
            fs::set_permissions(&tsrs, fs::Permissions::from_mode(0o755)).unwrap();
        }
        let run = |arguments: &[&str]| {
            Command::new(&executable)
                .env("REFAC_TS_ENGINE", "tsrs")
                .current_dir(project.path())
                .args(arguments)
                .output()
                .unwrap()
        };
        let doctor = run(&["doctor", "typescript", "--json"]);
        assert!(!doctor.status.success());
        let reports: Vec<serde_json::Value> = serde_json::from_slice(&doctor.stdout).unwrap();
        assert_eq!(reports[0]["status"], status);
        assert!(stdout_text(&doctor).contains(diagnostic));

        let rename = run(&[
            "rename",
            "--file",
            "src/lib/util.ts",
            "--symbol",
            "total",
            "--new-name",
            "grandTotal",
            "--line",
            "1",
        ]);
        assert!(!rename.status.success(), "{}", stdout_text(&rename));
        let error = stderr_text(&rename);
        assert!(error.contains(diagnostic), "{error}");
        assert!(error.contains(&tsrs.display().to_string()), "{error}");
        assert!(
            error.contains("REFAC_TS_ENGINE=tsrs refac doctor typescript"),
            "{error}"
        );
        assert_eq!(fs::read(&file).unwrap(), before);
    }
}
