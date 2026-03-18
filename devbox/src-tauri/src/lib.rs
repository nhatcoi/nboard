mod system;
mod ports;
mod services;
mod docker;
mod commands;
mod tray;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            tray::setup_tray(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // System Monitor
            system::get_system_info,
            // Port Manager
            ports::scan_ports,
            ports::kill_port,
            // Service Manager
            services::list_services,
            services::start_service,
            services::stop_service,
            services::restart_service,
            // Docker Manager
            docker::list_containers,
            docker::list_images,
            docker::container_action,
            docker::get_container_logs,
            // CLI Runner
            commands::run_shell_command,
            commands::get_saved_commands,
            commands::save_command,
            commands::delete_saved_command,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
