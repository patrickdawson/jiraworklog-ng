//! The running timer as the shell changes it, from a command or from the tray.
//! Every change notifies once, so the tray and the UI follow it at once.

use chrono::{Local, Utc};
use jwl_core::entries::AllgemeinesCategory;
use jwl_core::timer::{self, RunningPatch, StartTimerResult, StopTimerResult};
use jwl_core::Result;
use tauri::AppHandle;
use tauri_specta::Event;

use crate::events::TimerChanged;
use crate::state::Db;
use crate::tray;

/// Learns about every change to the running timer. Called after the database
/// lock is released, so it may read the database again.
pub trait Notify {
    fn timer_changed(&self);
}

/// Refreshes the tray and tells the UI to reload.
impl Notify for AppHandle {
    fn timer_changed(&self) {
        if let Err(e) = TimerChanged.emit(self) {
            log::warn!("timer event not sent: {e}");
        }
        tray::refresh(self);
    }
}

/// Stops any running timer, then starts a new one.
pub fn start(
    db: &Db,
    notify: &impl Notify,
    description: &str,
    is_allgemeines: bool,
    category: Option<AllgemeinesCategory>,
    project_id: Option<&str>,
) -> Result<StartTimerResult> {
    let r = timer::start(
        &mut db.lock(),
        description,
        is_allgemeines,
        category,
        project_id,
        Utc::now(),
        &Local,
    )?;
    notify.timer_changed();
    Ok(r)
}

pub fn stop(db: &Db, notify: &impl Notify) -> Result<StopTimerResult> {
    let r = timer::stop(&db.lock(), Utc::now(), &Local)?;
    notify.timer_changed();
    Ok(r)
}

pub fn patch(db: &Db, notify: &impl Notify, patch: &RunningPatch) -> Result<()> {
    timer::patch_running(&db.lock(), patch, Utc::now())?;
    notify.timer_changed();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use jwl_core::db::open_in_memory;
    use std::cell::Cell;

    /// Counts notifications, and checks the lock is free when they come.
    struct Counter<'a> {
        db: &'a Db,
        calls: Cell<u32>,
    }

    impl Notify for Counter<'_> {
        fn timer_changed(&self) {
            drop(self.db.lock());
            self.calls.set(self.calls.get() + 1);
        }
    }

    #[test]
    fn every_change_notifies_once() {
        let db = Db::new(open_in_memory().unwrap());
        let n = Counter {
            db: &db,
            calls: Cell::new(0),
        };

        start(&db, &n, "TXR-1 a", false, None, None).unwrap();
        assert_eq!(n.calls.get(), 1);
        patch(
            &db,
            &n,
            &RunningPatch::Description {
                description: "TXR-1 b".into(),
            },
        )
        .unwrap();
        assert_eq!(n.calls.get(), 2);
        stop(&db, &n).unwrap();
        assert_eq!(n.calls.get(), 3);
    }

    #[test]
    fn a_failed_change_does_not_notify() {
        let db = Db::new(open_in_memory().unwrap());
        let n = Counter {
            db: &db,
            calls: Cell::new(0),
        };
        let back_date = RunningPatch::StartedAt {
            started_at: "2026-01-01T00:00:00.000Z".into(),
        };
        assert!(patch(&db, &n, &back_date).is_err());
        assert_eq!(n.calls.get(), 0);
    }
}
