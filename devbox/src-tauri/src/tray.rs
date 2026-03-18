use tauri::{
    tray::TrayIconBuilder,
    menu::{MenuBuilder, MenuItemBuilder},
    Manager,
};
use sysinfo::System;
use std::time::Duration;

pub fn setup_tray(app: &tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    let show_item = MenuItemBuilder::with_id("show", "Show DevBox").build(app)?;
    let quit_item = MenuItemBuilder::with_id("quit", "Quit").build(app)?;

    let menu = MenuBuilder::new(app)
        .item(&show_item)
        .separator()
        .item(&quit_item)
        .build()?;

    let _tray = TrayIconBuilder::with_id("main")
        .icon(app.default_window_icon().cloned().unwrap())
        .tooltip("DevBox - Dev Control Center")
        .menu(&menu)
        .on_menu_event(move |app, event| {
            match event.id().as_ref() {
                "show" => {
                    if let Some(window) = app.get_webview_window("main") {
                        window.show().ok();
                        window.set_focus().ok();
                    }
                }
                "quit" => {
                    app.exit(0);
                }
                _ => {}
            }
        })
        .build(app)?;

    // Spawn a thread to update the tray title periodically
    let handle = app.handle().clone();
    std::thread::spawn(move || {
        let mut sys = System::new_all();
        loop {
            sys.refresh_cpu_usage();
            sys.refresh_memory();
            
            let cpu = sys.global_cpu_usage();
            let mem_used = sys.used_memory() as f64 / 1_073_741_824.0;
            
            let title = format!("CPU {:.0}% | RAM {:.1}GB", cpu, mem_used);
            
            if let Some(tray) = handle.tray_by_id("main") {
                let _ = tray.set_title(Some(title));
            }
            
            std::thread::sleep(Duration::from_secs(2));
        }
    });

    Ok(())
}
