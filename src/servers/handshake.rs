//! Proving a found server can start: the `initialize` conversation on an
//! empty folder, then a clean shutdown. It takes a second or two and catches
//! what a version command cannot: a server that runs but cannot serve, or a
//! build that refuses to start because its license ran out.

use super::locate::Located;
use super::{Find, Server};
use crate::drivers::kotlin::server::check_start;
use crate::drivers::lsp::session::{LspSession, SessionConfig};
use anyhow::{Result, bail};
use std::path::Path;
use std::time::{Duration, Instant};

const START_TIMEOUT: Duration = Duration::from_secs(60);

pub enum StartCheck {
    /// Why the check was not made.
    Skipped(String),
    Started {
        seconds: f32,
    },
    Failed(String),
}

pub async fn start_check(server: &'static Server, located: &Located, project: &Path) -> StartCheck {
    let began = Instant::now();
    let started = match &server.find {
        Find::Bundled { .. } => {
            tokio::time::timeout(START_TIMEOUT, typescript_handshake(server, located)).await
        }
        Find::Executable { launch, .. } => {
            tokio::time::timeout(START_TIMEOUT, handshake(server, launch, located, project)).await
        }
        // The Kotlin server: `initialize` only, because its Gradle import
        // (20 to 45 seconds) starts after `initialized`.
        Find::Folder { .. } => {
            tokio::time::timeout(START_TIMEOUT, check_start(&located.executable)).await
        }
    };
    match started {
        Ok(Ok(())) => StartCheck::Started {
            seconds: began.elapsed().as_secs_f32(),
        },
        Ok(Err(error)) => StartCheck::Failed(format!("{error:#}")),
        Err(_) => StartCheck::Failed(format!(
            "it did not answer within {} seconds",
            START_TIMEOUT.as_secs()
        )),
    }
}

async fn typescript_handshake(server: &'static Server, located: &Located) -> Result<()> {
    let empty = tempfile::Builder::new().prefix("refac-doctor-").tempdir()?;
    let session = crate::drivers::typescript::rename::start_session(
        server.name,
        &located.executable,
        empty.path(),
        false,
    )
    .await?;
    if !session.shutdown().await {
        bail!("{} did not stop when the handshake finished", server.name);
    }
    Ok(())
}

async fn handshake(
    server: &'static Server,
    launch: &super::Launch,
    located: &Located,
    project: &Path,
) -> Result<()> {
    let empty = tempfile::Builder::new().prefix("refac-doctor-").tempdir()?;
    let (mut session, init) = LspSession::start(SessionConfig {
        name: server.name,
        executable: &located.executable,
        args: launch.args.iter().map(|arg| arg.to_string()).collect(),
        // Rustup picks the toolchain from the directory the server starts in.
        cwd: project,
        root: empty.path(),
        capabilities: launch.profile.capabilities(false),
        keep_notifications: launch.profile.kept_notifications(),
        language_id: launch.profile.language_id(),
        env: Vec::new(),
        initialization_options: None,
    })
    .await?;
    let missing = launch.profile.missing_capabilities(&init["capabilities"]);
    // rust-analyzer expects this notification before handling shutdown.
    session.initialized().await?;
    session.shutdown().await;
    if !missing.is_empty() {
        bail!(
            "it started but does not offer {}; it is too old or the wrong program",
            missing.join(", ")
        );
    }
    Ok(())
}
