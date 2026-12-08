//! The tray icon: live timer in the menu and tooltip, idle/running icon,
//! "Timer stoppen", recent entries to start again, show/hide and quit. Port of
//! the tray in electron/main.ts.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use chrono::{Local, Utc};
use jwl_core::entries::RecentEntry;
use jwl_core::timer::{self, RunningStatus};
use tauri::image::Image;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};
use tauri_specta::Event;

use crate::events::TimerChanged;
use crate::state::Db;
use crate::window;

const TRAY_ID: &str = "main";
const IDLE_ICON: &[u8] = include_bytes!("../../assets/tray-idle.png");
const RUNNING_ICON: &[u8] = include_bytes!("../../assets/tray-running.png");

/// Entries in "Zuletzt verwendet". A fixed number keeps the tray menu short.
const RECENTS_LIMIT: usize = 10;
/// The recents are read again when the running timer changes, and at least
/// this often, so edits made in the window show up too.
const RECENTS_MAX_AGE: Duration = Duration::from_secs(60);
/// Longer descriptions are cut off in the menu.
const LABEL_MAX_CHARS: usize = 50;
/// Menu ids of the recents: this prefix plus `RecentEntry::key`. The key, not
/// the position, so a click never starts an entry the list has moved since.
const RECENT_ID_PREFIX: &str = "tray-recent:";

/// What the tray shows, computed from the timer and the window.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TrayView {
    pub status: String,
    pub stop_enabled: bool,
    pub toggle: String,
    pub tooltip: String,
    pub running: bool,
}

/// The menu entries that change. The menu is built once and only these are
/// updated: replacing the whole menu (`set_menu`) closes it while it is open,
/// and the running timer changes the label every second.
struct TrayItems {
    status: MenuItem<Wry>,
    stop: MenuItem<Wry>,
    recents: Submenu<Wry>,
    toggle: MenuItem<Wry>,
}

pub struct TrayState {
    items: TrayItems,
    /// The last applied view, so only what changed is touched.
    last: Mutex<Option<TrayView>>,
    recents: Mutex<Recents>,
}

/// One entry of the "Zuletzt verwendet" submenu.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RecentItem {
    pub key: String,
    pub label: String,
    /// The running timer is this piece of work: ticked and not clickable.
    pub running: bool,
}

/// The recents as last read, and what the submenu shows of them.
#[derive(Default)]
struct Recents {
    entries: Vec<RecentEntry>,
    items: Option<Vec<RecentItem>>,
    running_key: Option<String>,
    loaded_at: Option<Instant>,
}

/// `h:mm:ss`, or `m:ss` below an hour.
pub fn format_elapsed(total_seconds: f64) -> String {
    let s = total_seconds.max(0.0).floor() as u64;
    let (h, m, sec) = (s / 3600, (s % 3600) / 60, s % 60);
    if h > 0 {
        format!("{h}:{m:02}:{sec:02}")
    } else {
        format!("{m}:{sec:02}")
    }
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let initial = view(None, window::is_visible(app));
    let items = TrayItems {
        status: MenuItem::with_id(app, "tray-status", &initial.status, false, None::<&str>)?,
        stop: MenuItem::with_id(
            app,
            "tray-stop",
            "Timer stoppen",
            initial.stop_enabled,
            None::<&str>,
        )?,
        recents: Submenu::with_id(app, "tray-recents", "Zuletzt verwendet", true)?,
        toggle: MenuItem::with_id(app, "tray-toggle", &initial.toggle, true, None::<&str>)?,
    };
    let menu = Menu::with_items(
        app,
        &[
            &items.status,
            &PredefinedMenuItem::separator(app)?,
            &items.stop,
            &items.recents,
            &items.toggle,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "tray-quit", "Beenden", true, None::<&str>)?,
        ],
    )?;
    app.manage(TrayState {
        items,
        last: Mutex::new(Some(initial.clone())),
        recents: Mutex::default(),
    });
    TrayIconBuilder::with_id(TRAY_ID)
        .icon(Image::from_bytes(IDLE_ICON)?)
        .tooltip(&initial.tooltip)
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                window::show(tray.app_handle());
            }
        })
        .build(app)?;
    refresh(app);

    // The elapsed time in the menu label ticks every second.
    let handle = app.clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(1));
        refresh(&handle);
    });
    Ok(())
}

/// Handles the tray's menu entries; returns false for ids it does not own.
pub fn on_menu_event(app: &AppHandle, id: &str) -> bool {
    match id {
        "tray-stop" => {
            let stopped = {
                let db = app.state::<Db>();
                let conn = db.lock();
                timer::stop(&conn, Utc::now(), &Local)
            };
            match stopped {
                Ok(_) => {
                    let _ = TimerChanged.emit(app);
                }
                Err(e) => log::error!("tray stop failed: {e}"),
            }
            refresh(app);
        }
        "tray-toggle" => {
            if window::is_visible(app) {
                window::hide(app);
            } else {
                window::show(app);
            }
        }
        "tray-quit" => app.exit(0),
        _ => match id.strip_prefix(RECENT_ID_PREFIX) {
            Some(key) => start_recent(app, key),
            None => return false,
        },
    }
    true
}

/// Starts a recent entry again, like its repeat button in the window: whatever
/// runs is stopped first.
fn start_recent(app: &AppHandle, key: &str) {
    let entry = {
        let state = app.state::<TrayState>();
        let recents = state.recents.lock().unwrap_or_else(|e| e.into_inner());
        recents.entries.iter().find(|e| e.key == key).cloned()
    };
    let Some(e) = entry else {
        log::warn!("tray: recent entry no longer listed");
        return;
    };
    let started = {
        let db = app.state::<Db>();
        let mut conn = db.lock();
        timer::start(
            &mut conn,
            &e.description,
            e.is_allgemeines,
            e.category,
            e.project_id.as_deref(),
            Utc::now(),
            &Local,
        )
    };
    match started {
        Ok(_) => {
            let _ = TimerChanged.emit(app);
        }
        Err(e) => log::error!("tray start failed: {e}"),
    }
    refresh(app);
}

fn status(app: &AppHandle) -> Option<RunningStatus> {
    let db = app.try_state::<Db>()?;
    let conn = db.lock();
    timer::running_status(&conn, Utc::now(), &Local)
        .ok()
        .flatten()
}

/// The tray as it is now, for the E2E suite (`e2e.rs`): the menu entries are
/// read back from the native menu; tooltip and icon from the last update.
#[cfg(feature = "e2e")]
pub fn snapshot(app: &AppHandle) -> Option<serde_json::Value> {
    let state = app.try_state::<TrayState>()?;
    let last = state
        .last
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone()?;
    let items = &state.items;
    let recents: Vec<_> = items
        .recents
        .items()
        .ok()?
        .iter()
        .filter_map(|kind| {
            let item = kind.as_check_menuitem()?;
            Some(serde_json::json!({
                "id": item.id().0,
                "label": item.text().ok()?,
                "checked": item.is_checked().ok()?,
                "enabled": item.is_enabled().ok()?,
            }))
        })
        .collect();
    Some(serde_json::json!({
        "status": items.status.text().ok()?,
        "stopEnabled": items.stop.is_enabled().ok()?,
        "recents": recents,
        "toggle": items.toggle.text().ok()?,
        "tooltip": last.tooltip,
        "runningIcon": last.running,
    }))
}

/// What the tray shows for this timer and window state.
pub fn view(running: Option<&RunningStatus>, visible: bool) -> TrayView {
    let (status, tooltip) = match running {
        Some(r) => {
            let text = r.description.trim();
            let text = if text.is_empty() {
                "Ohne Beschreibung"
            } else {
                text
            };
            let elapsed = format_elapsed(r.effective_seconds);
            (
                format!("▶ {elapsed} — {text}"),
                format!("JiraWorklog — läuft {elapsed}"),
            )
        }
        None => (
            "Kein laufender Timer".into(),
            "JiraWorklog — kein laufender Timer".into(),
        ),
    };
    let toggle = if visible {
        "Fenster ausblenden"
    } else {
        "Fenster anzeigen"
    };
    TrayView {
        status,
        stop_enabled: running.is_some(),
        toggle: toggle.into(),
        tooltip,
        running: running.is_some(),
    }
}

/// Updates the tray entries, tooltip and icon that changed. Never replaces
/// the menu, so an open menu stays open while the timer ticks.
pub fn refresh(app: &AppHandle) {
    let (Some(tray), Some(state)) = (app.tray_by_id(TRAY_ID), app.try_state::<TrayState>()) else {
        return;
    };
    let running = status(app);
    refresh_recents(app, &state, running.as_ref().map(|r| r.key.as_str()));
    let next = view(running.as_ref(), window::is_visible(app));
    let prev = {
        let mut last = state.last.lock().unwrap_or_else(|e| e.into_inner());
        if last.as_ref() == Some(&next) {
            return;
        }
        last.replace(next.clone())
    };
    let items = &state.items;
    let differs = |a: Option<&str>, b: &str| a != Some(b);
    if differs(prev.as_ref().map(|p| p.status.as_str()), &next.status) {
        let _ = items.status.set_text(&next.status);
    }
    if prev.as_ref().map(|p| p.stop_enabled) != Some(next.stop_enabled) {
        let _ = items.stop.set_enabled(next.stop_enabled);
    }
    if differs(prev.as_ref().map(|p| p.toggle.as_str()), &next.toggle) {
        let _ = items.toggle.set_text(&next.toggle);
    }
    if differs(prev.as_ref().map(|p| p.tooltip.as_str()), &next.tooltip) {
        let _ = tray.set_tooltip(Some(&next.tooltip));
    }
    if prev.as_ref().map(|p| p.running) != Some(next.running) {
        let icon = if next.running {
            RUNNING_ICON
        } else {
            IDLE_ICON
        };
        if let Ok(img) = Image::from_bytes(icon) {
            let _ = tray.set_icon(Some(img));
        }
    }
}

/// Reads the recents again when the running timer changed or they are older
/// than [`RECENTS_MAX_AGE`], and rebuilds the submenu if its entries differ.
fn refresh_recents(app: &AppHandle, state: &TrayState, running_key: Option<&str>) {
    let mut recents = state.recents.lock().unwrap_or_else(|e| e.into_inner());
    let fresh = recents
        .loaded_at
        .is_some_and(|t| t.elapsed() < RECENTS_MAX_AGE);
    if fresh && recents.running_key.as_deref() == running_key {
        return;
    }
    recents.loaded_at = Some(Instant::now());
    recents.running_key = running_key.map(str::to_owned);
    let loaded = app
        .try_state::<Db>()
        .map(|db| timer::recent_entries(&db.lock(), RECENTS_LIMIT, Utc::now(), &Local));
    match loaded {
        Some(Ok(entries)) => recents.entries = entries,
        Some(Err(e)) => log::error!("tray recents failed: {e}"),
        None => return,
    }
    let items = recent_items(&recents.entries, running_key);
    if recents.items.as_ref() == Some(&items) {
        return;
    }
    recents.items = Some(items.clone());
    // Menu calls from another thread wait for the main thread, which may be
    // waiting for this lock. On the main thread the rebuilds also run in the
    // order they were queued, and queuing does not block.
    let submenu = state.items.recents.clone();
    let handle = app.clone();
    let _ = app.run_on_main_thread(move || {
        if let Err(e) = fill_recents(&handle, &submenu, &items) {
            log::error!("tray recents menu failed: {e}");
        }
    });
}

fn fill_recents(
    app: &AppHandle,
    submenu: &Submenu<Wry>,
    items: &[RecentItem],
) -> tauri::Result<()> {
    for old in submenu.items()? {
        submenu.remove(&old)?;
    }
    if items.is_empty() {
        let none = MenuItem::new(app, "Keine Einträge", false, None::<&str>)?;
        return submenu.append(&none);
    }
    for item in items {
        submenu.append(&CheckMenuItem::with_id(
            app,
            format!("{RECENT_ID_PREFIX}{}", item.key),
            &item.label,
            !item.running,
            item.running,
            None::<&str>,
        )?)?;
    }
    Ok(())
}

/// The submenu entries for these recents; the running one is marked.
pub fn recent_items(entries: &[RecentEntry], running_key: Option<&str>) -> Vec<RecentItem> {
    entries
        .iter()
        .map(|e| RecentItem {
            key: e.key.clone(),
            label: recent_label(e),
            running: running_key == Some(e.key.as_str()),
        })
        .collect()
}

/// The description, cut to [`LABEL_MAX_CHARS`], and the category for
/// Allgemeines, as the "Zuletzt verwendet" dropdown shows it. `&` is doubled:
/// Windows would read it as an access key.
pub fn recent_label(e: &RecentEntry) -> String {
    let text = e.description.trim();
    let mut label: String = text.chars().take(LABEL_MAX_CHARS).collect();
    if text.chars().count() > LABEL_MAX_CHARS {
        label = format!("{}…", label.trim_end());
    }
    if e.is_allgemeines {
        let category = e.category.map_or("—", |c| c.as_str());
        label = format!("{label} · Allgemein · {category}");
    }
    label.replace('&', "&&")
}

#[cfg(test)]
mod tests {
    use super::{format_elapsed, recent_items, recent_label, view};
    use jwl_core::entries::{AllgemeinesCategory, RecentEntry};
    use jwl_core::timer::RunningStatus;

    fn recent(key: &str, description: &str) -> RecentEntry {
        RecentEntry {
            key: key.into(),
            description: description.into(),
            issue_key: None,
            is_allgemeines: false,
            category: None,
            project_id: None,
            count: 1,
            total_seconds: 60.0,
            last_started_at: "2026-12-08T08:00:00.000Z".into(),
        }
    }

    #[test]
    fn recent_labels_are_short_and_escape_the_access_key() {
        assert_eq!(recent_label(&recent("k", " TXR-1 Fix ")), "TXR-1 Fix");
        assert_eq!(recent_label(&recent("k", "Q&A")), "Q&&A");

        let long = format!("{} tail", "x".repeat(48));
        assert_eq!(
            recent_label(&recent("k", &long)),
            format!("{} t…", "x".repeat(48))
        );

        let mut meeting = recent("k", "Meeting");
        meeting.is_allgemeines = true;
        meeting.category = Some(AllgemeinesCategory::Qa);
        assert_eq!(recent_label(&meeting), "Meeting · Allgemein · QA");
        meeting.category = None;
        assert_eq!(recent_label(&meeting), "Meeting · Allgemein · —");
    }

    #[test]
    fn recent_items_mark_the_running_timer() {
        let entries = [recent("a", "A"), recent("b", "B")];
        let items = recent_items(&entries, Some("b"));
        assert_eq!(
            items
                .iter()
                .map(|i| (i.key.as_str(), i.running))
                .collect::<Vec<_>>(),
            [("a", false), ("b", true)]
        );
        assert!(recent_items(&entries, None).iter().all(|i| !i.running));
    }

    #[test]
    fn view_of_an_idle_timer() {
        let v = view(None, true);
        assert_eq!(v.status, "Kein laufender Timer");
        assert_eq!(v.tooltip, "JiraWorklog — kein laufender Timer");
        assert_eq!(v.toggle, "Fenster ausblenden");
        assert!(!v.stop_enabled && !v.running);
        assert_eq!(view(None, false).toggle, "Fenster anzeigen");
    }

    #[test]
    fn view_of_a_running_timer() {
        let r = RunningStatus {
            description: " TXR-1 Fix ".into(),
            effective_seconds: 3725.4,
            key: "P|TXR-1 Fix".into(),
        };
        let v = view(Some(&r), false);
        assert_eq!(v.status, "▶ 1:02:05 — TXR-1 Fix");
        assert_eq!(v.tooltip, "JiraWorklog — läuft 1:02:05");
        assert!(v.stop_enabled && v.running);

        let blank = RunningStatus {
            description: "  ".into(),
            effective_seconds: 5.0,
            key: "P|".into(),
        };
        assert_eq!(view(Some(&blank), true).status, "▶ 0:05 — Ohne Beschreibung");
    }

    #[test]
    fn elapsed_format_matches_the_electron_tray() {
        assert_eq!(format_elapsed(0.0), "0:00");
        assert_eq!(format_elapsed(59.9), "0:59");
        assert_eq!(format_elapsed(3599.0), "59:59");
        assert_eq!(format_elapsed(3600.0), "1:00:00");
        assert_eq!(format_elapsed(-5.0), "0:00");
    }
}
