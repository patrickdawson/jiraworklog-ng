//! The compact mode: a small, always-on-top window with only the timer and
//! the last entries. Whether it is on, where the compact window sits and how
//! the normal window looked survive a restart in `compact.json` next to the
//! database.

use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, LogicalSize, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};
use tauri_specta::Event;

use crate::events::CompactChanged;
use crate::state::data_dir;
use crate::window;

const FILE: &str = "compact.json";

/// Must match `minWidth` / `minHeight` in tauri.conf.json.
const NORMAL_MIN: LogicalSize<f64> = LogicalSize::new(940.0, 640.0);
/// Must match `width` / `height` in tauri.conf.json.
const NORMAL_SIZE: LogicalSize<f64> = LogicalSize::new(1280.0, 860.0);
const COMPACT_MIN: LogicalSize<f64> = LogicalSize::new(360.0, 260.0);
const COMPACT_SIZE: LogicalSize<f64> = LogicalSize::new(400.0, 480.0);

/// Window position (outer) and size (inner), in physical pixels.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Bounds {
    pub x: i32,
    pub y: i32,
    pub w: u32,
    pub h: u32,
}

/// How the normal window looked before the compact mode, to go back to.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub enum Normal {
    Bounds(Bounds),
    Maximized,
    Fullscreen,
}

/// What `compact.json` holds.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub struct Saved {
    pub on: bool,
    pub bounds: Option<Bounds>,
    /// Missing in files from before it was stored.
    #[serde(default)]
    pub normal: Option<Normal>,
}

impl Saved {
    /// A missing or broken file means "off".
    fn parse(text: Option<&str>) -> Self {
        text.and_then(|t| serde_json::from_str(t).ok())
            .unwrap_or_default()
    }
}

pub struct Compact(Mutex<Saved>);

impl Compact {
    fn lock(&self) -> MutexGuard<'_, Saved> {
        self.0.lock().unwrap_or_else(|e| e.into_inner())
    }
}

fn path() -> PathBuf {
    data_dir().join(FILE)
}

fn save(saved: &Saved) {
    let text = serde_json::to_string(saved).expect("compact state serialises");
    if let Err(e) = std::fs::write(path(), text) {
        log::error!("save {FILE}: {e}");
    }
}

fn bounds_of(w: &WebviewWindow) -> Option<Bounds> {
    let pos = w.outer_position().ok()?;
    let size = w.inner_size().ok()?;
    Some(Bounds {
        x: pos.x,
        y: pos.y,
        w: size.width,
        h: size.height,
    })
}

/// Whether the window's top left corner lies on a monitor that is there now.
/// Over RDP the monitor layout changes between sessions.
fn on_a_monitor(w: &WebviewWindow, b: &Bounds) -> bool {
    let (x, y) = (b.x + 20, b.y + 20);
    w.available_monitors().unwrap_or_default().iter().any(|m| {
        let (p, s) = (m.position(), m.size());
        x >= p.x && y >= p.y && x < p.x + s.width as i32 && y < p.y + s.height as i32
    })
}

/// Moves and sizes the window to `bounds`, or to `fallback` centred.
fn place(w: &WebviewWindow, bounds: Option<Bounds>, fallback: LogicalSize<f64>) {
    match bounds.filter(|b| on_a_monitor(w, b)) {
        Some(b) => {
            let _ = w.set_size(PhysicalSize::new(b.w, b.h));
            let _ = w.set_position(PhysicalPosition::new(b.x, b.y));
        }
        None => {
            let _ = w.set_size(fallback);
            let _ = w.center();
        }
    }
}

/// Turns the compact look on the window; the state is already set.
fn apply_compact(w: &WebviewWindow, bounds: Option<Bounds>) {
    let _ = w.set_fullscreen(false);
    let _ = w.unmaximize();
    let _ = w.hide_menu();
    let _ = w.set_min_size(Some(COMPACT_MIN));
    place(w, bounds, COMPACT_SIZE);
    let _ = w.set_always_on_top(true);
    // Title bar double-click and Win+Up would fill the screen, on top.
    let _ = w.set_maximizable(false);
}

pub fn is_on(app: &AppHandle) -> bool {
    app.state::<Compact>().lock().on
}

fn enter(app: &AppHandle) {
    let Some(w) = window::main_window(app) else { return };
    let state = app.state::<Compact>();
    let bounds = {
        let mut s = state.lock();
        if s.on {
            return;
        }
        s.normal = if w.is_fullscreen().unwrap_or(false) {
            Some(Normal::Fullscreen)
        } else if w.is_maximized().unwrap_or(false) {
            Some(Normal::Maximized)
        } else {
            bounds_of(&w).map(Normal::Bounds)
        };
        s.on = true;
        save(&s);
        s.bounds
    };
    apply_compact(&w, bounds);
    let _ = CompactChanged(true).emit(app);
}

pub fn leave(app: &AppHandle) {
    let Some(w) = window::main_window(app) else { return };
    let state = app.state::<Compact>();
    let normal = {
        let mut s = state.lock();
        if !s.on {
            return;
        }
        // Off first: the move and resize below must not count as compact bounds.
        s.on = false;
        let normal = s.normal.take();
        save(&s);
        normal
    };
    let _ = w.set_always_on_top(false);
    let _ = w.set_maximizable(true);
    let _ = w.set_fullscreen(false);
    let _ = w.unmaximize();
    let _ = w.show_menu();
    let _ = w.set_min_size(Some(NORMAL_MIN));
    match normal {
        Some(Normal::Bounds(b)) => place(&w, Some(b), NORMAL_SIZE),
        other => {
            place(&w, None, NORMAL_SIZE);
            match other {
                Some(Normal::Maximized) => {
                    let _ = w.maximize();
                }
                Some(Normal::Fullscreen) => {
                    let _ = w.set_fullscreen(true);
                }
                _ => {}
            }
        }
    }
    let _ = CompactChanged(false).emit(app);
}

pub fn toggle(app: &AppHandle) {
    if is_on(app) {
        leave(app);
    } else {
        enter(app);
    }
}

/// Reads `compact.json` and, if the mode was on, shapes the still hidden
/// window before it first appears.
pub fn init(app: &AppHandle) {
    let saved = Saved::parse(std::fs::read_to_string(path()).ok().as_deref());
    app.manage(Compact(Mutex::new(saved)));
    if saved.on {
        if let Some(w) = window::main_window(app) {
            apply_compact(&w, saved.bounds);
        }
    }
}

/// The window moved or changed size; remembered while compact.
pub fn on_moved_or_resized(app: &AppHandle) {
    let Some(w) = window::main_window(app) else { return };
    // Minimised or hidden windows report odd sizes and positions, and a
    // maximised or fullscreen one is not the compact window's own size.
    if w.is_minimized().unwrap_or(true)
        || !w.is_visible().unwrap_or(false)
        || w.is_maximized().unwrap_or(true)
        || w.is_fullscreen().unwrap_or(true)
    {
        return;
    }
    let Some(state) = app.try_state::<Compact>() else { return };
    let mut s = state.lock();
    if !s.on {
        return;
    }
    let Some(b) = bounds_of(&w).filter(|b| b.w > 0 && b.h > 0) else { return };
    if s.bounds != Some(b) {
        s.bounds = Some(b);
        save(&s);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_or_broken_file_means_off() {
        assert_eq!(Saved::parse(None), Saved::default());
        assert_eq!(Saved::parse(Some("not json")), Saved::default());
        assert!(!Saved::default().on);
    }

    #[test]
    fn saved_state_round_trips() {
        let bounds = Bounds {
            x: -1200,
            y: 40,
            w: 400,
            h: 480,
        };
        for normal in [
            None,
            Some(Normal::Bounds(bounds)),
            Some(Normal::Maximized),
            Some(Normal::Fullscreen),
        ] {
            let saved = Saved {
                on: true,
                bounds: Some(bounds),
                normal,
            };
            let text = serde_json::to_string(&saved).unwrap();
            assert_eq!(Saved::parse(Some(&text)), saved);
        }
    }

    #[test]
    fn file_without_bounds_is_read() {
        let saved = Saved::parse(Some(r#"{"on":true,"bounds":null}"#));
        assert!(saved.on);
        assert_eq!(saved.bounds, None);
        assert_eq!(saved.normal, None);
    }
}
