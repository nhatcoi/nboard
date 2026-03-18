use serde::Serialize;
use std::process::Command;

#[derive(Serialize, Clone)]
pub struct PortInfo {
    pub port: u16,
    pub pid: String,
    pub process_name: String,
    pub user: String,
    pub protocol: String,
}

#[tauri::command]
pub fn scan_ports() -> Vec<PortInfo> {
    let output = Command::new("lsof")
        .args(["-i", "-P", "-n"])
        .output();

    match output {
        Ok(out) => {
            let stdout = String::from_utf8_lossy(&out.stdout);
            parse_lsof_output(&stdout)
        }
        Err(_) => Vec::new(),
    }
}

fn parse_lsof_output(output: &str) -> Vec<PortInfo> {
    let mut ports: Vec<PortInfo> = Vec::new();
    let mut seen_ports: std::collections::HashSet<u16> = std::collections::HashSet::new();

    for line in output.lines().skip(1) {
        // skip header
        if !line.contains("LISTEN") {
            continue;
        }

        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.len() < 9 {
            continue;
        }

        let process_name = parts[0].to_string();
        let pid = parts[1].to_string();
        let user = parts[2].to_string();
        let protocol = if parts[4].contains("IPv6") { "IPv6" } else { "IPv4" }.to_string();

        // Parse port from the NAME column (last column)
        let name_col = parts[parts.len() - 1];
        if let Some(port_str) = name_col.rsplit(':').next() {
            if let Ok(port) = port_str.parse::<u16>() {
                if seen_ports.insert(port) {
                    ports.push(PortInfo {
                        port,
                        pid,
                        process_name,
                        user,
                        protocol,
                    });
                }
            }
        }
    }

    ports.sort_by_key(|p| p.port);
    ports
}

#[tauri::command]
pub fn kill_port(pid: String) -> Result<String, String> {
    let output = Command::new("kill")
        .args(["-9", &pid])
        .output()
        .map_err(|e| e.to_string())?;

    if output.status.success() {
        Ok(format!("Process {} killed successfully", pid))
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}
