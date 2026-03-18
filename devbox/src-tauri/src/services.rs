use serde::Serialize;
use std::process::Command;

#[derive(Serialize, Clone)]
pub struct ServiceInfo {
    pub name: String,
    pub status: String,
    pub user: String,
    pub file: String,
}

#[tauri::command]
pub fn list_services() -> Vec<ServiceInfo> {
    let output = Command::new("brew")
        .args(["services", "list"])
        .output();

    match output {
        Ok(out) => {
            let stdout = String::from_utf8_lossy(&out.stdout);
            parse_brew_services(&stdout)
        }
        Err(_) => Vec::new(),
    }
}

fn parse_brew_services(output: &str) -> Vec<ServiceInfo> {
    let mut services: Vec<ServiceInfo> = Vec::new();

    for line in output.lines().skip(1) {
        // skip header
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.is_empty() {
            continue;
        }

        let name = parts[0].to_string();
        let status = parts.get(1).unwrap_or(&"unknown").to_string();
        let user = parts.get(2).unwrap_or(&"").to_string();
        let file = parts.get(3).unwrap_or(&"").to_string();

        services.push(ServiceInfo {
            name,
            status,
            user,
            file,
        });
    }

    services
}

#[tauri::command]
pub fn start_service(name: String) -> Result<String, String> {
    run_brew_command("start", &name)
}

#[tauri::command]
pub fn stop_service(name: String) -> Result<String, String> {
    run_brew_command("stop", &name)
}

#[tauri::command]
pub fn restart_service(name: String) -> Result<String, String> {
    run_brew_command("restart", &name)
}

fn run_brew_command(action: &str, service: &str) -> Result<String, String> {
    let output = Command::new("brew")
        .args(["services", action, service])
        .output()
        .map_err(|e| e.to_string())?;

    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    if output.status.success() {
        Ok(format!("{}{}", stdout, stderr))
    } else {
        Err(format!("{}{}", stdout, stderr))
    }
}
