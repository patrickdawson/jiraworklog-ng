//! Events the shell pushes to the UI. Typed through tauri-specta, so
//! `ui/src/bindings.ts` gets `events.timerChanged.listen(...)` etc.

use jwl_core::away::AwayPeriod;
use serde::{Deserialize, Serialize};
use specta::Type;
use tauri_specta::Event;

/// The running timer changed, from the UI or the tray; the UI reloads.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Type, Event)]
pub struct TimerChanged {
    /// An entry the tray threw away, for the UI to report. Changes made in
    /// the UI leave it `None`: their caller already has the result.
    pub discarded: Option<TimerDiscard>,
}

/// An entry under a minute that a timer change threw away.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize, Type)]
#[serde(rename_all = "camelCase")]
pub enum TimerDiscard {
    /// Starting a timer stopped the one before.
    Previous,
    /// Stopping the timer.
    Stopped,
}

/// The user is back after a screen lock or sleep. The UI decides (via
/// `check_away_time`) whether it is worth a question.
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
pub struct AwayEnded(pub AwayPeriod);

/// The app menu asks the UI to open a route, e.g. `/hilfe`.
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
pub struct Navigate(pub String);

/// The compact mode was turned on (`true`) or off; the UI switches layout.
#[derive(Debug, Clone, Serialize, Deserialize, Type, Event)]
pub struct CompactChanged(pub bool);
