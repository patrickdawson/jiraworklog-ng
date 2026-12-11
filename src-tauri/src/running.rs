//! The running timer as the shell changes it, from a command or from the tray.
//! Every change notifies once, so the tray and the UI follow it at once.

use chrono::{Local, Utc};
use jwl_core::entries::AllgemeinesCategory;
use jwl_core::timer::{self, RunningPatch, StartTimerResult, StopTimerResult};
use jwl_core::Result;
use tauri::AppHandle;
use tauri_specta::Event;

use crate::events::{TimerChanged, TimerDiscard};
use crate::state::Db;
use crate::tray;

/// Where a change comes from. A command returns its result to the UI; a tray
/// change has no caller there, so its notification carries what was discarded.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Origin {
    Ui,
    Tray,
}

/// Learns about every change to the running timer. Called after the database
/// lock is released, so it may read the database again.
pub trait Notify {
    fn timer_changed(&self, event: TimerChanged);
}

/// Refreshes the tray and tells the UI to reload.
impl Notify for AppHandle {
    fn timer_changed(&self, event: TimerChanged) {
        if let Err(e) = event.emit(self) {
            log::warn!("timer event not sent: {e}");
        }
        tray::refresh(self);
    }
}

fn notify(n: &impl Notify, origin: Origin, discarded: Option<TimerDiscard>) {
    let discarded = discarded.filter(|_| origin == Origin::Tray);
    n.timer_changed(TimerChanged { discarded });
}

/// Stops any running timer, then starts a new one.
pub fn start(
    db: &Db,
    n: &impl Notify,
    origin: Origin,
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
    notify(n, origin, r.previous_discarded.then_some(TimerDiscard::Previous));
    Ok(r)
}

pub fn stop(db: &Db, n: &impl Notify, origin: Origin) -> Result<StopTimerResult> {
    let r = timer::stop(&db.lock(), Utc::now(), &Local)?;
    notify(n, origin, r.discarded.then_some(TimerDiscard::Stopped));
    Ok(r)
}

/// Changes one field of the running timer. Only the UI does that.
pub fn patch(db: &Db, n: &impl Notify, patch: &RunningPatch) -> Result<()> {
    timer::patch_running(&db.lock(), patch, Utc::now())?;
    notify(n, Origin::Ui, None);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use jwl_core::db::open_in_memory;
    use std::cell::RefCell;

    /// Records notifications, and checks the lock is free when they come.
    struct Recorder<'a> {
        db: &'a Db,
        events: RefCell<Vec<TimerChanged>>,
    }

    impl Notify for Recorder<'_> {
        fn timer_changed(&self, event: TimerChanged) {
            drop(self.db.lock());
            self.events.borrow_mut().push(event);
        }
    }

    fn setup() -> Db {
        Db::new(open_in_memory().unwrap())
    }

    fn recorder(db: &Db) -> Recorder<'_> {
        Recorder {
            db,
            events: RefCell::new(Vec::new()),
        }
    }

    fn discards(r: &Recorder) -> Vec<Option<TimerDiscard>> {
        r.events.borrow().iter().map(|e| e.discarded).collect()
    }

    #[test]
    fn every_change_notifies_once() {
        let db = setup();
        let n = recorder(&db);

        start(&db, &n, Origin::Ui, "TXR-1 a", false, None, None).unwrap();
        let description = RunningPatch::Description {
            description: "TXR-1 b".into(),
        };
        patch(&db, &n, &description).unwrap();
        stop(&db, &n, Origin::Ui).unwrap();
        assert_eq!(n.events.borrow().len(), 3);
    }

    #[test]
    fn only_tray_changes_report_what_was_discarded() {
        // Each timer runs for well under a minute, so every stop discards it.
        let db = setup();
        let n = recorder(&db);

        start(&db, &n, Origin::Tray, "a", false, None, None).unwrap();
        start(&db, &n, Origin::Tray, "b", false, None, None).unwrap();
        stop(&db, &n, Origin::Tray).unwrap();
        start(&db, &n, Origin::Ui, "c", false, None, None).unwrap();
        start(&db, &n, Origin::Ui, "d", false, None, None).unwrap();
        stop(&db, &n, Origin::Ui).unwrap();

        assert_eq!(
            discards(&n),
            [
                None,
                Some(TimerDiscard::Previous),
                Some(TimerDiscard::Stopped),
                None,
                None,
                None,
            ]
        );
    }

    #[test]
    fn a_failed_change_does_not_notify() {
        let db = setup();
        let n = recorder(&db);
        let back_date = RunningPatch::StartedAt {
            started_at: "2026-01-01T00:00:00.000Z".into(),
        };
        assert!(patch(&db, &n, &back_date).is_err());
        assert!(n.events.borrow().is_empty());
    }
}
