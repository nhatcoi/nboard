use serde::{Deserialize, Serialize};
use std::process::Command;
use std::fs;
use std::path::PathBuf;

#[derive(Serialize, Deserialize, Clone)]
pub struct SavedCommand {
    pub id: String,
    pub label: String,
    pub command: String,
    pub category: String,
}

fn get_commands_file() -> PathBuf {
    let home = dirs_next().unwrap_or_else(|| PathBuf::from("."));
    let dir = home.join(".devbox");
    fs::create_dir_all(&dir).ok();
    dir.join("saved_commands.json")
}

fn dirs_next() -> Option<PathBuf> {
    std::env::var("HOME").ok().map(PathBuf::from)
}

#[tauri::command]
pub fn run_shell_command(cmd: String) -> Result<String, String> {
    let output = Command::new("sh")
        .args(["-c", &cmd])
        .output()
        .map_err(|e| e.to_string())?;

    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    if output.status.success() {
        Ok(stdout)
    } else {
        if stderr.is_empty() {
            Err(format!("Command failed with exit code: {}", output.status))
        } else {
            Err(stderr)
        }
    }
}

#[tauri::command]
pub fn get_saved_commands() -> Vec<SavedCommand> {
    let path = get_commands_file();
    if let Ok(content) = fs::read_to_string(&path) {
        serde_json::from_str(&content).unwrap_or_default()
    } else {
        Vec::new()
    }
}

#[tauri::command]
pub fn save_command(id: String, label: String, command: String, category: String) -> Result<(), String> {
    let mut commands = get_saved_commands();

    // Remove if exists (update)
    commands.retain(|c| c.id != id);

    commands.push(SavedCommand {
        id,
        label,
        command,
        category,
    });

    let json = serde_json::to_string_pretty(&commands).map_err(|e| e.to_string())?;
    fs::write(get_commands_file(), json).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn delete_saved_command(id: String) -> Result<(), String> {
    let mut commands = get_saved_commands();
    commands.retain(|c| c.id != id);

    let json = serde_json::to_string_pretty(&commands).map_err(|e| e.to_string())?;
    fs::write(get_commands_file(), json).map_err(|e| e.to_string())
}
