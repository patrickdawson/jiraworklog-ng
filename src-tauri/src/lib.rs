mod commands;
mod compact;
#[cfg(feature = "e2e")]
mod e2e;
mod events;
mod menu;
mod power;
mod running;
mod state;
mod tray;
pub mod upgrade;
mod window;

use tauri::webview::PageLoadEvent;
use tauri::{Manager, WindowEvent};
use tauri_plugin_log::{Target, TargetKind};
use tauri_specta::{collect_commands, collect_events, Builder};

use state::{Db, ForceBooking, Zoom};

/// Where the generated TypeScript bindings land, relative to `src-tauri/`.
pub const BINDINGS_PATH: &str = "../ui/src/bindings.ts";

/// The command and event registry. The same builder serves the invoke handler
/// and the TypeScript export, so the bindings can never drift from the code.
pub fn specta_builder() -> Builder<tauri::Wry> {
    Builder::<tauri::Wry>::new()
        .commands(collect_commands![
            commands::app_info,
            commands::get_settings,
            commands::update_settings,
            commands::buchen_data,
            commands::kalender_data,
            commands::auswertung_data,
            commands::group_entries,
            commands::start_timer,
            commands::stop_timer,
            commands::update_running,
            commands::create_manual_entry,
            commands::update_entry,
            commands::update_entries,
            commands::delete_entry,
            commands::set_group_color,
            commands::list_absences,
            commands::create_absence,
            commands::update_absence,
            commands::delete_absence,
            commands::check_away_time,
            commands::resolve_away_time,
            commands::show_window,
            commands::get_compact_mode,
            commands::toggle_compact_mode,
            commands::leave_compact_mode,
            commands::run_menu_shortcut,
            commands::get_auto_launch,
            commands::set_auto_launch,
            commands::preview_day_booking,
            commands::preview_all_open_booking,
            commands::submit_day_to_jira,
            commands::submit_all_open_to_jira,
            commands::test_jira_connection,
            commands::get_force_booking,
            commands::set_force_booking,
            commands::cleanup_old_entries,
            commands::export_worklog_pdf,
            commands::export_category_pdf,
        ])
        .events(collect_events![
            events::TimerChanged,
            events::AwayEnded,
            events::Navigate,
            events::CompactChanged
        ])
}

/// The log file sits next to the database. Not `main.log`: that is the
/// Electron app's, in the same folder.
fn log_plugin() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    let builder = tauri_plugin_log::Builder::new();
    // E2E runs keep every rotated file, so the CI artifact still holds the
    // start of the run.
    #[cfg(feature = "e2e")]
    let builder = builder.rotation_strategy(tauri_plugin_log::RotationStrategy::KeepAll);
    builder
        .level(log::LevelFilter::Info)
        .timezone_strategy(tauri_plugin_log::TimezoneStrategy::UseLocal)
        .targets([
            Target::new(TargetKind::Stdout),
            Target::new(TargetKind::Folder {
                path: state::data_dir(),
                file_name: Some("tauri-main".into()),
            }),
        ])
        .build()
}

/// Writes every panic to the app log before the default hook runs. Release
/// builds use `panic = "abort"`, so this line is all that is left of a panic.
/// The app's context from tauri.conf.json; the E2E build adjusts it.
fn context() -> tauri::Context<tauri::Wry> {
    #[allow(unused_mut)]
    let mut context = tauri::generate_context!();
    #[cfg(feature = "e2e")]
    e2e::pass_driver_browser_args(&mut context);
    context
}

/// A click on a tray or app menu entry. The E2E hooks call it too.
fn on_menu_event(app: &tauri::AppHandle, id: &str) {
    let _ = tray::on_menu_event(app, id) || menu::on_menu_event(app, id);
}

fn log_panics() {
    let default_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        log::error!("panic: {info}");
        log::logger().flush();
        default_hook(info);
    }));
}

pub fn run() {
    log_panics();
    let builder = specta_builder();

    let app = tauri::Builder::default();
    // Must be first: a second start only brings the running app forward.
    // The E2E build leaves it out (see `e2e.rs`).
    #[cfg(not(feature = "e2e"))]
    let app = app.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        window::show(app);
    }));
    #[cfg(feature = "e2e")]
    let app = app.plugin(e2e::plugin());

    app.plugin(log_plugin())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(builder.invoke_handler())
        .menu(menu::build)
        .on_menu_event(|app, event| on_menu_event(app, event.id().as_ref()))
        .setup(move |app| {
            builder.mount_events(app);

            let path = state::db_path();
            let (conn, report) = jwl_core::db::open(&path)?;
            log::info!(
                "db {} · migrated {:?} · backup {:?}",
                path.display(),
                report.migrated,
                report.backup
            );
            app.manage(Db::new(conn));
            app.manage(ForceBooking::default());
            app.manage(Zoom(std::sync::Mutex::new(menu::DEFAULT_ZOOM)));
            compact::init(app.handle());

            tray::create(app.handle())?;
            power::start(app.handle().clone());
            Ok(())
        })
        // Closing the window hides it to the tray; the timer keeps running.
        // Only "Beenden" (tray or menu) quits.
        .on_window_event(|win, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                api.prevent_close();
                window::hide(win.app_handle());
            }
            WindowEvent::Moved(_) | WindowEvent::Resized(_) => {
                compact::on_moved_or_resized(win.app_handle());
            }
            _ => {}
        })
        // The window starts hidden (tauri.conf.json) and appears once the UI
        // has loaded, so the user never sees a blank frame.
        .on_page_load(|webview, payload| {
            if payload.event() == PageLoadEvent::Finished {
                let _ = webview.window().show();
                tray::refresh(webview.app_handle());
            }
        })
        .run(context())
        .expect("error while running JiraWorklog");
}

#[cfg(test)]
mod tests {
    /// Regenerates `ui/src/bindings.ts`. Run via `npm run tauri:bindings`.
    #[test]
    fn export_bindings() {
        super::specta_builder()
            .export(
                specta_typescript::Typescript::default()
                    .header("// @ts-nocheck\n/* eslint-disable */"),
                super::BINDINGS_PATH,
            )
            .expect("failed to export TypeScript bindings");
    }
}
