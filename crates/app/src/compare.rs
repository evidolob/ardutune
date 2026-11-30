//! Comparing flights: several logs analysed (once, then cached) and set
//! side by side against a reference flight.

use std::path::Path;
use std::sync::Arc;
use std::time::SystemTime;

use ardutune_core::compare::{self, Comparison, Flight};
use ardutune_core::log::Log;
use tauri::{AppHandle, Manager, Runtime};

use crate::{blocking, lock, AppState, CmdResult, Reporter};

/// A flight's analyses, valid while the file keeps its size and time.
pub struct Cached {
    len: u64,
    modified: Option<SystemTime>,
    flight: Arc<Flight>,
}

/// The flight in `path`, from the cache or analysed now.
fn flight<R: Runtime>(app: &AppHandle<R>, path: &str) -> CmdResult<Arc<Flight>> {
    let meta = std::fs::metadata(path).map_err(|e| format!("reading {path}: {e}"))?;
    let (len, modified) = (meta.len(), meta.modified().ok());
    let state = app.state::<AppState>();
    if let Some(c) = lock(&state.flights).get(path).filter(|c| c.len == len && c.modified == modified) {
        return Ok(c.flight.clone());
    }
    let bytes = std::fs::read(path).map_err(|e| format!("reading {path}: {e}"))?;
    let log = Log::from_bytes(&bytes);
    let label = Path::new(path).file_stem().map_or_else(|| path.to_owned(), |s| s.to_string_lossy().into_owned());
    let flight = Arc::new(compare::analyse(&log, label));
    lock(&state.flights).insert(path.to_owned(), Cached { len, modified, flight: flight.clone() });
    Ok(flight)
}

/// Compares the logs at `paths` with the one at `reference` (an index into
/// `paths`): side-by-side numbers, parameter changes, findings and overlays.
#[tauri::command]
pub async fn compare_flights<R: Runtime>(
    app: AppHandle<R>,
    paths: Vec<String>,
    labels: Option<Vec<String>>,
    reference: Option<usize>,
) -> CmdResult<Comparison> {
    blocking(app, move |app| {
        let mut progress = Reporter::new(app, "Analysing the flights");
        let mut flights = Vec::new();
        for (i, path) in paths.iter().enumerate() {
            progress.update(i, paths.len());
            let mut f = (*flight(app, path)?).clone();
            // The page's names for the flights ("#4 · 2026-11-22"), where it has them.
            if let Some(label) = labels.as_ref().and_then(|l| l.get(i)).filter(|l| !l.is_empty()) {
                f.label = label.clone();
            }
            flights.push(f);
        }
        progress.update(paths.len(), paths.len());
        compare::compare(&flights, reference.unwrap_or(0))
    })
    .await
}
