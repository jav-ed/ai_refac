use super::occupied::{Step, refuse_occupied};
use super::{MovePreview, RefactorDriver};
use anyhow::{Result, bail};
use async_trait::async_trait;
use std::path::Path;
use std::result::Result::Ok;

mod pyrefly;
mod rope;

use pyrefly::PyreflyDriver;
use rope::RopeDriver;

pub struct PythonDriver {
    rope: RopeDriver,
    pyrefly: PyreflyDriver,
}

impl PythonDriver {
    pub fn new() -> Self {
        Self {
            rope: RopeDriver,
            pyrefly: PyreflyDriver::new(),
        }
    }
}

impl Default for PythonDriver {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl RefactorDriver for PythonDriver {
    fn lang(&self) -> &str {
        "python"
    }

    async fn check_availability(&self) -> Result<bool> {
        // Check if at least one is available
        let rope_avail = self.rope.check_availability().await.unwrap_or(false);
        let pyrefly_avail = self.pyrefly.check_availability().await.unwrap_or(false);
        Ok(rope_avail || pyrefly_avail)
    }

    async fn move_files(
        &self,
        file_map: Vec<(String, String)>,
        root_path: Option<&std::path::Path>,
    ) -> Result<()> {
        // Before Rope: a refusal of Rope's would only start the Pyrefly fallback.
        refuse_occupied_targets(&file_map, root_path)?;

        // Prefer Rope because it currently updates imports more reliably for
        // file moves than the Pyrefly `willRenameFiles` path.
        if self.rope.check_availability().await.unwrap_or(false) {
            match self.rope.move_files(file_map.clone(), root_path).await {
                Ok(_) => return Ok(()),
                Err(e) => {
                    tracing::warn!("Rope failed, falling back to Pyrefly: {}", e);
                }
            }
        }

        // Fallback to Pyrefly
        self.pyrefly.move_files(file_map, root_path).await
    }

    /// The same choice as the real move: Rope when it is there and succeeds,
    /// Pyrefly otherwise.
    async fn plan_move(
        &self,
        file_map: Vec<(String, String)>,
        root_path: Option<&std::path::Path>,
    ) -> Result<MovePreview> {
        refuse_occupied_targets(&file_map, root_path)?;
        if self.rope.check_availability().await.unwrap_or(false) {
            match self.rope.plan_move(file_map.clone(), root_path).await {
                Ok(preview) => return Ok(preview),
                Err(e) => {
                    tracing::warn!("Rope failed, falling back to Pyrefly: {}", e);
                }
            }
        }
        self.pyrefly.plan_move(file_map, root_path).await
    }
}

/// Rope moves into the new folder under the old name and renames there, so a
/// move that changes both is two steps.
fn refuse_occupied_targets(file_map: &[(String, String)], root_path: Option<&Path>) -> Result<()> {
    let root = match root_path {
        Some(root) => root.to_path_buf(),
        None => std::env::current_dir()?,
    };
    let mut steps = Vec::new();
    for (from, to) in file_map {
        let mut from = root.join(from);
        let to = root.join(to);
        if from.parent() != to.parent() && from.file_name() != to.file_name() {
            let (Some(name), Some(folder)) = (from.file_name(), to.parent()) else {
                bail!("Cannot move {} to {}", from.display(), to.display());
            };
            let landing = folder.join(name);
            steps.push(Step {
                from,
                to: landing.clone(),
                because: Some("Rope moves a file to its new folder first and renames it there"),
            });
            from = landing;
        }
        steps.push(Step {
            from,
            to,
            because: None,
        });
    }
    refuse_occupied(&root, &steps)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    // Environment probe only — run with `cargo test -- --ignored` to verify a Python backend is installed.
    #[tokio::test]
    #[ignore]
    async fn test_python_dispatcher_availability() -> Result<()> {
        let driver = PythonDriver::new();
        assert!(
            driver.check_availability().await?,
            "neither rope nor pyrefly found"
        );
        Ok(())
    }

    #[tokio::test]
    #[ignore = "needs rope or pyrefly (run `refac doctor python`)"]
    async fn test_python_move_updates_imports() -> Result<()> {
        let driver = PythonDriver::new();
        assert!(
            driver.check_availability().await?,
            "neither rope nor pyrefly found"
        );

        let temp_dir = tempfile::Builder::new()
            .prefix("refac-python-test-")
            .tempdir_in(std::env::temp_dir())?;
        fs::create_dir_all(temp_dir.path().join("lib/db"))?;
        fs::create_dir_all(temp_dir.path().join("lib/services"))?;
        fs::write(temp_dir.path().join("lib/__init__.py"), "")?;
        fs::write(temp_dir.path().join("lib/db/__init__.py"), "")?;
        fs::write(temp_dir.path().join("lib/services/__init__.py"), "")?;
        fs::write(
            temp_dir.path().join("lib/db/database.py"),
            "class DatabaseConnection:\n    pass\n",
        )?;
        fs::write(
            temp_dir.path().join("lib/services/order_service.py"),
            "from lib.db.database import DatabaseConnection\n\nclass OrderService:\n    def __init__(self, db: DatabaseConnection):\n        self.db = db\n",
        )?;
        fs::write(
            temp_dir.path().join("main.py"),
            "from lib.db.database import DatabaseConnection\n\nDB = DatabaseConnection()\n",
        )?;

        driver
            .move_files(
                vec![(
                    "lib/db/database.py".to_string(),
                    "lib/services/database.py".to_string(),
                )],
                Some(temp_dir.path()),
            )
            .await?;

        let order_service =
            fs::read_to_string(temp_dir.path().join("lib/services/order_service.py"))?;
        let main = fs::read_to_string(temp_dir.path().join("main.py"))?;
        assert!(order_service.contains("from lib.services.database import DatabaseConnection"));
        assert!(main.contains("from lib.services.database import DatabaseConnection"));
        assert!(temp_dir.path().join("lib/services/database.py").exists());
        assert!(!temp_dir.path().join("lib/db/database.py").exists());

        let import_check = std::process::Command::new("python3")
            .arg("-c")
            .arg("import main")
            .current_dir(temp_dir.path())
            .output()?;
        assert!(
            import_check.status.success(),
            "python import failed: {}",
            String::from_utf8_lossy(&import_check.stderr)
        );

        Ok(())
    }
}
