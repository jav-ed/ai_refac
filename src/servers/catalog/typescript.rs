use crate::drivers::resolve_resource_path;
use crate::servers::locate::probe::run_with_timeout;
use crate::servers::{Attempt, Find, Outcome, Requirement, Server};
use anyhow::{Context, Result, bail};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;

const LANGUAGES: &[&str] = &["typescript", "ts", "javascript", "js"];
const TSRS_VERSION: &str = "7.1.0-rc.1";
const SCRIPT: &str = "scripts/ts_refactor.ts";

#[derive(Clone, Copy)]
pub(crate) enum TypeScriptEngine {
    Go,
    Tsrs,
}

impl TypeScriptEngine {
    pub(crate) fn selected() -> Result<Self> {
        match std::env::var("REFAC_TS_ENGINE") {
            Err(std::env::VarError::NotPresent) => Ok(Self::Go),
            Ok(value) if value == "go" => Ok(Self::Go),
            Ok(value) if value == "tsrs" => Ok(Self::Tsrs),
            Ok(value) => bail!("REFAC_TS_ENGINE={value:?} is invalid; expected go or tsrs"),
            Err(error) => Err(error).context("REFAC_TS_ENGINE must be go or tsrs"),
        }
    }

    pub(crate) fn server(self) -> &'static Server {
        match self {
            Self::Go => &TYPESCRIPT,
            Self::Tsrs => &TSRS,
        }
    }

    pub(crate) fn executable(self, scripts: &Path) -> Result<PathBuf> {
        let os = std::env::consts::OS;
        let arch = std::env::consts::ARCH;
        let packages = scripts.join("node_modules");
        match self {
            Self::Go => {
                let package = match (os, arch) {
                    ("linux", "x86_64") => "typescript-linux-x64",
                    ("linux", "aarch64") => "typescript-linux-arm64",
                    ("macos", "x86_64") => "typescript-darwin-x64",
                    ("macos", "aarch64") => "typescript-darwin-arm64",
                    _ => bail!("The TypeScript native engine is unsupported on {os}/{arch}"),
                };
                Ok(packages.join("@typescript").join(package).join("lib/tsc"))
            }
            Self::Tsrs => {
                let platform = match (os, arch) {
                    ("linux", "x86_64") => linux_package("x64"),
                    ("linux", "aarch64") => linux_package("arm64"),
                    ("macos", "x86_64") => "darwin-x64".to_string(),
                    ("macos", "aarch64") => "darwin-arm64".to_string(),
                    ("windows", "x86_64") => "win32-x64".to_string(),
                    ("windows", "aarch64") => "win32-arm64".to_string(),
                    _ => bail!("tsrs {TSRS_VERSION} ships no native npm package for {os}/{arch}"),
                };
                let binary = if os == "windows" { "tsrs.exe" } else { "tsrs" };
                Ok(packages.join("@tsrs").join(platform).join(binary))
            }
        }
    }
}

fn linux_package(arch: &str) -> String {
    let libc = if cfg!(target_env = "musl") {
        "musl"
    } else {
        "gnu"
    };
    format!("linux-{arch}-{libc}")
}

pub static TYPESCRIPT: Server = Server {
    languages: LANGUAGES,
    language: "TypeScript / JavaScript",
    name: "the TypeScript 7 native engine",
    used_for: "refac rename on TypeScript and JavaScript files",
    env_var: "",
    find: Find::Bundled {
        check: check_go,
        version: "installed",
    },
    requirements: &[Requirement {
        name: "Bun",
        executable: "bun",
        why: "refac installs its locked TypeScript packages with it on first use",
        hint: "install Bun from https://bun.sh",
    }],
    install: &[
        "refac installs the engine itself on first use (bun install --frozen-lockfile in its scripts folder); only Bun has to be there",
        "install Bun: curl -fsSL https://bun.sh/install | bash",
    ],
};

static TSRS: Server = Server {
    languages: LANGUAGES,
    language: "TypeScript / JavaScript",
    name: "tsrs",
    used_for: "refac rename on TypeScript and JavaScript files with REFAC_TS_ENGINE=tsrs",
    env_var: "",
    find: Find::Bundled {
        check: check_tsrs,
        version: TSRS_VERSION,
    },
    requirements: &[Requirement {
        name: "Bun",
        executable: "bun",
        why: "it installs the locked tsrs package",
        hint: "install Bun from https://bun.sh",
    }],
    install: &[
        "In refac's scripts directory run: bun install --frozen-lockfile",
        "If the version is still wrong, reinstall the locked packages: bun install --frozen-lockfile --force",
        "Check the selected engine with: REFAC_TS_ENGINE=tsrs refac doctor typescript",
    ],
};

fn check_go() -> Vec<Attempt> {
    check(TypeScriptEngine::Go, |_| Ok(()))
}

fn check_tsrs() -> Vec<Attempt> {
    check(TypeScriptEngine::Tsrs, verify_tsrs)
}

fn check(engine: TypeScriptEngine, verify: fn(&Path) -> Result<()>) -> Vec<Attempt> {
    let script = match resolve_resource_path(SCRIPT) {
        Ok(script) => script,
        Err(error) => {
            return vec![Attempt {
                place: SCRIPT.to_string(),
                outcome: Outcome::NotThere(error.to_string()),
            }];
        }
    };
    let executable = match script
        .parent()
        .context("The TypeScript helper has no parent directory")
        .and_then(|scripts| engine.executable(scripts))
    {
        Ok(executable) => executable,
        Err(error) => {
            return vec![Attempt {
                place: format!("native package for {}", engine.server().name),
                outcome: Outcome::Broken(error.to_string()),
            }];
        }
    };
    let outcome = if !executable.is_file() {
        Outcome::NotThere("run bun install --frozen-lockfile in refac's scripts directory".into())
    } else {
        match verify(&executable) {
            Ok(()) => Outcome::Found(executable.clone()),
            Err(error) => Outcome::Broken(format!(
                "{error:#}. In refac's scripts directory run bun install --frozen-lockfile --force"
            )),
        }
    };
    vec![Attempt {
        place: executable.display().to_string(),
        outcome,
    }]
}

fn verify_tsrs(executable: &Path) -> Result<()> {
    let output = run_with_timeout(
        Command::new(executable).arg("--version"),
        Duration::from_secs(5),
    )
    .context("Could not run tsrs --version")?;
    if !output.status.success() {
        bail!(
            "tsrs --version exited with {}: {}",
            output.status,
            String::from_utf8_lossy(&output.stderr).trim()
        );
    }
    let text = String::from_utf8_lossy(&output.stdout);
    // The first version is the upstream Go compiler revision, not the tsrs release.
    let version = text
        .split_once("(tsrs ")
        .and_then(|(_, suffix)| suffix.split_once(", "))
        .map(|(version, _)| version);
    if version != Some(TSRS_VERSION) {
        bail!(
            "Expected tsrs {TSRS_VERSION}, but the executable printed {:?}",
            text.trim()
        );
    }
    Ok(())
}
