//! Log readiness: does this log contain what filter and PID tuning need?
//!
//! Each check reports a status with a plain-language explanation. When data
//! is missing, [`Report::recommended_params`] lists the logging parameters to
//! set before the next test flight and [`Report::flight_plan`] says what to fly.

use serde::Serialize;

use crate::log::{in_any, total_duration, FlightSource, Interval, Log, Table, Vehicle};
use crate::stats;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Pass,
    Info,
    Warn,
    Fail,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Area {
    General,
    Vibration,
    Filters,
    Pid,
}

#[derive(Debug, Clone, Serialize)]
pub struct Check {
    pub id: &'static str,
    pub area: Area,
    pub status: Status,
    pub title: String,
    pub detail: String,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ParamChange {
    pub name: String,
    pub current: Option<f64>,
    pub value: f64,
    pub reason: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Report {
    pub firmware: Option<String>,
    pub log_duration_s: f64,
    /// Time analysed as flight, and how it was found.
    pub flight_duration_s: f64,
    pub flight_source: FlightSource,
    pub checks: Vec<Check>,
    /// The log has what gyro-noise / notch filter analysis needs.
    pub filter_ready: bool,
    /// The log has what rate-loop PID analysis needs.
    pub pid_ready: bool,
    pub recommended_params: Vec<ParamChange>,
    pub flight_plan: Vec<String>,
    #[serde(skip)]
    gyro_complete: bool,
}

impl Report {
    pub fn check(&self, id: &str) -> Option<&Check> {
        self.checks.iter().find(|c| c.id == id)
    }

    /// A Mission Planner style `.param` file with the recommended changes,
    /// also accepted by MAVProxy (`param load`).
    pub fn param_file(&self) -> String {
        // A parameter file: its comments stay English, like the parameter names.
        let mut out = String::from(
            "# ArduTune: logging parameters for the next tuning test flight.\n\
             # Load with Mission Planner (Config > Full Parameter List > Load from file)\n\
             # or MAVProxy (param load <file>), then reboot the flight controller.\n",
        );
        for p in &self.recommended_params {
            let current = p.current.map_or(crate::t!("readiness-log"), format_value);
            out += &format!("\n# {} (was {current})\n{},{}\n", p.reason, p.name, format_value(p.value));
        }
        out
    }

    /// The recommendations recomputed against other parameter values, such
    /// as those read from the vehicle just before applying them.
    pub fn recommendations_for(&self, param: impl Fn(&str) -> Option<f64>) -> Vec<ParamChange> {
        recommend_params(&param, self.gyro_complete)
    }
}

pub use crate::params::format_value;

// LOG_BITMASK bits (Copter 4.x).
pub(crate) const BIT_ATTITUDE_FAST: u32 = 0;
const BIT_ATTITUDE_MED: u32 = 1;
const BIT_CTUN: u32 = 4;
const BIT_IMU: u32 = 7;
const BIT_RCOUT: u32 = 10;
pub(crate) const BIT_PID: u32 = 12;
pub(crate) const BIT_IMU_RAW: u32 = 19;
pub(crate) const REQUIRED_LOG_BITS: [(u32, &str); 6] =
    [(BIT_ATTITUDE_FAST, "ATTITUDE_FAST"), (BIT_ATTITUDE_MED, "ATTITUDE_MED"), (BIT_CTUN, "CTUN"), (BIT_IMU, "IMU"), (BIT_RCOUT, "RCOUT"), (BIT_PID, "PID")];

/// INS_RAW_LOG_OPT: primary gyro only (bit 0) + pre and post filter (bit 3).
const RAW_LOG_OPT_RECOMMENDED: f64 = 9.0;
pub(crate) const RAW_LOG_OPT_PRE_POST_BIT: u32 = 3;
/// INS_LOG_BAT_OPT value for pre- and post-filter batch sampling.
/// INS_LOG_BAT_OPT bits: sensor-rate sampling, post-filter only, pre and post filter.
pub(crate) const BAT_OPT_POST_ONLY_BIT: u32 = 1;
pub(crate) const BAT_OPT_PRE_POST_BIT: u32 = 2;

const MIN_ARMED_S: f64 = 30.0;
const VIBE_OK: f64 = 30.0;
const VIBE_BAD: f64 = 60.0;
/// Gyro sample rate that resolves noise up to 500 Hz.
const GYRO_RATE_OK_HZ: f64 = 1000.0;
const GYRO_RATE_MIN_HZ: f64 = 400.0;
const HOVER_OK_S: f64 = 30.0;
const HOVER_MIN_S: f64 = 10.0;
const HOVER_BLOCK_S: f64 = 2.0;
const HOVER_MIN_THROTTLE: f64 = 0.1;
const HOVER_MAX_THROTTLE_STD: f64 = 0.04;
const HOVER_MIN_HEIGHT_M: f64 = 1.0;
const HOVER_MAX_ALT_STD_M: f64 = 0.3;
const HOVER_MAX_RATE_DEG_S: f64 = 30.0;
/// PID targets this small across a whole flight must be rad/s, not deg/s.
const MAX_RAD_S_TARGET: f64 = 30.0;
const PID_RATE_OK_HZ: f64 = 100.0;
/// A 1 s window counts as a stick input when the rate target spans this much.
const SNAP_RANGE_DEG_S: [f64; 3] = [60.0, 60.0, 30.0];
const SNAPS_OK: [usize; 3] = [5, 5, 3];

struct Ctx<'a> {
    log: &'a Log,
    /// Armed periods, or the whole log when arming isn't recorded.
    flight: Vec<Interval>,
    flight_s: f64,
}

impl Ctx<'_> {
    /// Samples of `field` (with times) that fall inside the flight.
    fn flight_series(&self, table: &Table, field: &str) -> Option<(Vec<f64>, Vec<f64>)> {
        let t = table.time_s()?;
        let v = table.num(field)?;
        Some(t.into_iter().zip(v).filter(|(t, _)| in_any(&self.flight, *t)).map(|(t, v)| (t, *v)).unzip())
    }

    /// Message rate during the flight.
    fn flight_rate(&self, table: &Table) -> f64 {
        let Some(t) = table.time_s() else { return 0.0 };
        if self.flight_s <= 0.0 {
            return 0.0;
        }
        t.iter().filter(|t| in_any(&self.flight, **t)).count() as f64 / self.flight_s
    }

    /// Splits flight samples into consecutive windows of `len` seconds.
    fn windows(&self, t: &[f64], v: &[f64], len: f64) -> Vec<Vec<f64>> {
        let mut out = Vec::new();
        for iv in &self.flight {
            let n = (iv.duration() / len).floor() as usize;
            let mut w = vec![Vec::new(); n];
            for (t, v) in t.iter().zip(v) {
                if iv.contains(*t) {
                    let k = ((t - iv.start) / len) as usize;
                    if k < n {
                        w[k].push(*v);
                    }
                }
            }
            out.extend(w);
        }
        out
    }
}

/// Runs every readiness check on a parsed log.
pub fn assess(log: &Log) -> Report {
    let span = log.time_span();
    let (flight, flight_source) = log.flight();
    let flight_s = total_duration(&flight);
    let armed_check = check_flight(&flight, flight_source, flight_s);
    let ctx = Ctx { log, flight, flight_s };

    let mut checks = vec![check_firmware(log), armed_check, check_integrity(log), check_vibration(&ctx), check_clipping(&ctx)];
    let gyro = check_gyro_data(&ctx);
    let gyro_complete = gyro.status == Status::Pass;
    checks.push(gyro);
    checks.push(check_hover(&ctx));
    checks.push(check_rpm_source(&ctx));
    checks.push(check_notch_config(log));
    checks.push(check_pid_logging(&ctx));
    checks.extend(check_excitation(&ctx));

    let not_failed = |id: &str| checks.iter().any(|c| c.id == id && c.status != Status::Fail);
    let filter_ready = ["vibration.levels", "filters.gyro_data", "filters.hover"].iter().all(|id| not_failed(id));
    let pid_ready = ["vibration.levels", "pid.logging", "pid.excitation.roll", "pid.excitation.pitch"].iter().all(|id| not_failed(id));

    let recommended_params = recommend_params(&|n| log.param(n), gyro_complete);
    let flight_plan = flight_plan(&recommended_params, filter_ready, pid_ready);

    Report {
        firmware: log.firmware().map(|f| f.text).filter(|t| !t.is_empty()),
        log_duration_s: span.map_or(0.0, |s| s.duration()),
        flight_duration_s: flight_s,
        flight_source,
        checks,
        filter_ready,
        pid_ready,
        recommended_params,
        flight_plan,
        gyro_complete,
    }
}

pub(crate) fn check(id: &'static str, area: Area, status: Status, title: impl Into<String>, detail: impl Into<String>) -> Check {
    Check { id, area, status, title: title.into(), detail: detail.into() }
}

fn check_firmware(log: &Log) -> Check {
    let id = "general.firmware";
    match log.firmware() {
        Some(fw) if fw.vehicle == Vehicle::Copter => {
            let status = if fw.at_least(4, 3) { Status::Pass } else { Status::Warn };
            let detail = if status == Status::Pass { crate::t!("readiness-copter-firmware-detected") } else { crate::t!("readiness-firmware-older-than-some") };
            check(id, Area::General, status, crate::t!("readiness-firmware", v = fw.text.to_string()), detail)
        }
        Some(fw) if fw.vehicle == Vehicle::Unknown => check(
            id,
            Area::General,
            Status::Warn,
            crate::t!("readiness-firmware-vehicle-type-unknown", v1 = (fw.major).to_string(), v2 = (fw.minor).to_string(), v3 = (fw.patch).to_string()),
            crate::t!("readiness-could-confirm-arducopter-log"),
        ),
        Some(fw) => check(
            id,
            Area::General,
            Status::Warn,
            crate::t!("readiness-copter-log", v1 = (fw.text).to_string()),
            crate::t!("readiness-ardutune-targets-multicopters-checks"),
        ),
        None => check(id, Area::General, Status::Warn, crate::t!("readiness-firmware-version-found"), crate::t!("readiness-log-has-no-firmware")),
    }
}

fn check_flight(flight: &[Interval], source: FlightSource, flight_s: f64) -> Check {
    let id = "general.armed";
    if source == FlightSource::WholeLog {
        return check(id, Area::General, Status::Warn, crate::t!("readiness-flight-found"), crate::t!("readiness-no-arming-events-motor"));
    }
    let status = if flight_s >= MIN_ARMED_S { Status::Pass } else { Status::Warn };
    let title = match source {
        FlightSource::Arming => crate::t!("readiness-armed-s-period-s", flight_s = crate::i18n::num(flight_s, 0), v1 = (flight.len()).to_string()),
        _ => crate::t!("readiness-motors-running-s-period", flight_s = crate::i18n::num(flight_s, 0), v1 = (flight.len()).to_string()),
    };
    let mut detail = if status == Status::Pass { crate::t!("readiness-enough-flight-time-analyse") } else { crate::t!("readiness-short-flight-aim-least") };
    if source == FlightSource::MotorOutput {
        detail = crate::t!("readiness-arming-isn-t-recorded", detail = detail.to_string());
    }
    check(id, Area::General, status, title, detail)
}

fn check_integrity(log: &Log) -> Check {
    let id = "general.integrity";
    let dropped = log.table("DSF").and_then(|t| t.num("Dp")).and_then(|v| v.iter().copied().reduce(f64::max)).unwrap_or(0.0);
    let s = &log.stats;
    let mut problems = Vec::new();
    if dropped > 0.0 {
        problems.push(crate::t!("readiness-messages-were-dropped-while", dropped = crate::i18n::num(dropped, 0)));
    }
    if s.skipped_bytes > 0 {
        problems.push(crate::t!("readiness-corrupt-bytes-skipped", v1 = (s.skipped_bytes).to_string()));
    }
    if s.undecodable > 0 {
        problems.push(crate::t!("readiness-messages-unreadable-formats", v1 = (s.undecodable).to_string()));
    }
    if s.bad_timestamps > 0 {
        problems.push(crate::t!("readiness-corrupt-messages-dropped", v1 = (s.bad_timestamps).to_string()));
    }
    if s.truncated {
        problems.push(crate::t!("readiness-file-ends-mid-message"));
    }
    if problems.is_empty() {
        check(id, Area::General, Status::Pass, crate::t!("readiness-log-intact"), crate::t!("readiness-messages-read", v1 = (s.messages).to_string()))
    } else {
        check(id, Area::General, Status::Warn, crate::t!("readiness-log-has-gaps-damage"), problems.join("; ") + ".")
    }
}

fn primary_imu_filter(table: &Table, field: &str) -> Option<Vec<bool>> {
    let inst = table.num(field)?;
    let primary = inst.iter().copied().fold(f64::INFINITY, f64::min);
    Some(inst.iter().map(|i| *i == primary).collect())
}

fn check_vibration(ctx: &Ctx) -> Check {
    let id = "vibration.levels";
    let Some(vibe) = ctx.log.table("VIBE") else {
        return check(id, Area::Vibration, Status::Warn, crate::t!("readiness-no-vibration-data-vibe"), crate::t!("readiness-enable-imu-bit-log"));
    };
    let Some((axis, level)) = worst_vibration(ctx, vibe) else {
        return check(id, Area::Vibration, Status::Warn, crate::t!("readiness-vibration-data-empty"), crate::t!("readiness-vibe-has-no-samples"));
    };
    let (status, detail) = if level < VIBE_OK {
        (Status::Pass, crate::t!("readiness-vibration-within-limits"))
    } else if level <= VIBE_BAD {
        (Status::Warn, crate::t!("readiness-vibration-elevated-check-prop"))
    } else {
        (Status::Fail, crate::t!("readiness-vibration-too-high-tune"))
    };
    check(id, Area::Vibration, status, crate::t!("readiness-vibration-m-s-th", level = crate::i18n::num(level, 0), axis = axis.to_string()), detail)
}

/// The most vibrating axis and its 95th percentile during flight.
fn worst_vibration(ctx: &Ctx, vibe: &Table) -> Option<(&'static str, f64)> {
    let mut worst: Option<(&'static str, f64)> = None;
    for axis in ["VibeX", "VibeY", "VibeZ"] {
        let v = primary_flight_values(ctx, vibe, "IMU", axis);
        if let Some(p95) = stats::percentile(&v, 95.0) {
            if worst.is_none_or(|(_, w)| p95 > w) {
                worst = Some((axis, p95));
            }
        }
    }
    worst
}

/// Vibration during flight: the worst axis' 95th percentile, m/s².
pub fn vibration_level(log: &Log) -> Option<f64> {
    let (flight, _) = log.flight();
    let flight_s = total_duration(&flight);
    let ctx = Ctx { log, flight, flight_s };
    worst_vibration(&ctx, log.table("VIBE")?).map(|(_, v)| v)
}

/// Flight values of `field`, restricted to the lowest sensor instance when
/// the table has an instance column.
fn primary_flight_values(ctx: &Ctx, table: &Table, instance_field: &str, field: &str) -> Vec<f64> {
    let (Some(t), Some(v)) = (table.time_s(), table.num(field)) else { return Vec::new() };
    let keep = primary_imu_filter(table, instance_field);
    t.iter().zip(v).enumerate().filter(|(i, (t, _))| keep.as_ref().is_none_or(|k| k[*i]) && in_any(&ctx.flight, **t)).map(|(_, (_, v))| *v).collect()
}

fn check_clipping(ctx: &Ctx) -> Check {
    let id = "vibration.clipping";
    let Some(vibe) = ctx.log.table("VIBE") else {
        return check(id, Area::Vibration, Status::Info, crate::t!("readiness-clipping-checked"), crate::t!("readiness-no-vibe-data"));
    };
    let field = ["Clip", "Clip0"].into_iter().find(|f| vibe.num(f).is_some());
    let clips = field.map(|f| primary_flight_values(ctx, vibe, "IMU", f)).unwrap_or_default();
    let (Some(min), Some(max)) = (clips.iter().copied().reduce(f64::min), clips.iter().copied().reduce(f64::max)) else {
        return check(id, Area::Vibration, Status::Info, crate::t!("readiness-clipping-checked-2"), crate::t!("readiness-no-clip-counter-vibe"));
    };
    let n = max - min;
    if n == 0.0 {
        check(id, Area::Vibration, Status::Pass, crate::t!("readiness-no-accelerometer-clipping"), "")
    } else {
        check(
            id,
            Area::Vibration,
            if n > 100.0 { Status::Fail } else { Status::Warn },
            crate::t!("readiness-accelerometer-clipped-times", n = crate::i18n::num(n, 0)),
            crate::t!("readiness-accelerometer-hit-limit-vibration"),
        )
    }
}

fn check_gyro_data(ctx: &Ctx) -> Check {
    let id = "filters.gyro_data";
    let log = ctx.log;

    if let Some(gyr) = log.table("GYR") {
        let rate = raw_gyro_rate(gyr);
        let opt = log.param("INS_RAW_LOG_OPT").unwrap_or(0.0) as u32;
        let pre_post = opt & (1 << RAW_LOG_OPT_PRE_POST_BIT) != 0;
        let title = crate::t!(
            "readiness-raw-gyro-logging",
            v1 = rate.map_or_else(|| crate::t!("readiness-unknown-rate"), |r| crate::t!("readiness-rate-hz", r = crate::i18n::num(r, 0)))
        );
        return rate_status(
            id,
            rate,
            title,
            &if pre_post { crate::t!("readiness-pre-post-filter-gyro") } else { crate::t!("readiness-pre-filter-gyro-only") },
            pre_post,
        );
    }

    if let Some(isbh) = log.table("ISBH") {
        let gyro_batches = isbh.num("type").map_or(isbh.len(), |t| t.iter().filter(|t| **t == 1.0).count());
        let rate = isbh.num_any(&["smp_rate", "SmpRate"]).and_then(stats::median);
        let opt = log.param("INS_LOG_BAT_OPT").unwrap_or(0.0) as u32;
        let (pre_post, note) = if opt & (1 << BAT_OPT_PRE_POST_BIT) != 0 {
            (true, crate::t!("readiness-pre-post-filter-batches"))
        } else if opt & (1 << BAT_OPT_POST_ONLY_BIT) != 0 {
            (false, crate::t!("readiness-only-post-filter-batches"))
        } else {
            (false, crate::t!("readiness-pre-filter-batches-only"))
        };
        if gyro_batches == 0 {
            return check(id, Area::Filters, Status::Fail, crate::t!("readiness-batch-sampler-logged-no"), crate::t!("readiness-set-ins-log-bat"));
        }
        let title = crate::t!(
            "readiness-batch-sampled-gyro-batches",
            gyro_batches = gyro_batches.to_string(),
            v1 = rate.map_or_else(|| crate::t!("readiness-unknown-rate"), |r| crate::t!("readiness-rate-hz", r = crate::i18n::num(r, 0)))
        );
        return rate_status(id, rate, title, &note, pre_post);
    }

    check(id, Area::Filters, Status::Fail, crate::t!("readiness-no-high-rate-gyro"), crate::t!("readiness-noise-analysis-needs-raw"))
}

/// Pass needs a good rate and both pre- and post-filter data.
fn rate_status(id: &'static str, rate: Option<f64>, title: String, note: &str, pre_post: bool) -> Check {
    match rate {
        Some(r) if r < GYRO_RATE_MIN_HZ => {
            check(id, Area::Filters, Status::Fail, title, crate::t!("readiness-sample-rate-too-low", v1 = crate::i18n::num(r / 2.0, 0)))
        }
        Some(r) if r < GYRO_RATE_OK_HZ => check(
            id,
            Area::Filters,
            Status::Warn,
            title,
            crate::t!("readiness-only-noise-below-hz", v1 = crate::i18n::num(r / 2.0, 0), note = note.to_string()),
        ),
        _ => check(id, Area::Filters, if pre_post { Status::Pass } else { Status::Warn }, title, note),
    }
}

/// Median sample rate of the primary gyro in GYR messages.
fn raw_gyro_rate(gyr: &Table) -> Option<f64> {
    let t_us = gyr.num_any(&["SampleUS", "TimeUS"])?;
    let keep = primary_imu_filter(gyr, "I");
    let ts: Vec<f64> = match &keep {
        Some(k) => t_us.iter().zip(k).filter(|(_, k)| **k).map(|(t, _)| *t).collect(),
        None => t_us.to_vec(),
    };
    let dt: Vec<f64> = ts.windows(2).map(|w| w[1] - w[0]).filter(|d| *d > 0.0).collect();
    stats::median(&dt).map(|d| 1e6 / d)
}

fn check_hover(ctx: &Ctx) -> Check {
    let id = "filters.hover";
    let ctun = ctx.log.table("CTUN");
    let (hover_s, method) = if let Some((t, alt)) = ctun.and_then(|c| ctx.flight_series(c, "Alt")) {
        (hover_from_altitude(ctx, &t, &alt), crate::t!("readiness-altitude-held-no-manoeuvres"))
    } else if let Some((t, th)) = ctun.and_then(|c| ctx.flight_series(c, "ThO")) {
        (hover_from_throttle(ctx, &t, &th), crate::t!("readiness-steady-throttle"))
    } else {
        return check(id, Area::Filters, Status::Warn, crate::t!("readiness-hover-checked-no-ctun"), crate::t!("readiness-enable-ctun-bit-log"));
    };
    let status = if hover_s >= HOVER_OK_S {
        Status::Pass
    } else if hover_s >= HOVER_MIN_S {
        Status::Warn
    } else {
        Status::Fail
    };
    check(
        id,
        Area::Filters,
        status,
        crate::t!("readiness-s-steady-hover", hover_s = crate::i18n::num(hover_s, 0), method = method.to_string()),
        match status {
            Status::Pass => crate::t!("readiness-enough-steady-hover-clean"),
            Status::Warn => crate::t!("readiness-some-hover-found-s"),
            _ => crate::t!("readiness-no-steady-hover-found"),
        },
    )
}

/// Seconds in 2 s windows that are airborne, hold altitude and (when RATE
/// is logged) have no large roll/pitch rate demands.
fn hover_from_altitude(ctx: &Ctx, t: &[f64], alt: &[f64]) -> f64 {
    let Some(ground) = stats::percentile(alt, 2.0) else { return 0.0 };
    let alt_w = ctx.windows(t, alt, HOVER_BLOCK_S);
    // Same flight intervals and window length, so window k lines up across signals.
    let demand_w: Vec<Vec<Vec<f64>>> = ["RDes", "PDes"]
        .iter()
        .filter_map(|f| ctx.log.table("RATE").and_then(|r| ctx.flight_series(r, f)))
        .map(|(t, v)| ctx.windows(&t, &v, HOVER_BLOCK_S))
        .collect();
    let calm = |k: usize| {
        demand_w.iter().all(|w| {
            let abs: Vec<f64> = w[k].iter().map(|v| v.abs()).collect();
            stats::percentile(&abs, 95.0).is_none_or(|p| p < HOVER_MAX_RATE_DEG_S)
        })
    };
    let blocks = alt_w
        .iter()
        .enumerate()
        .filter(|(k, w)| {
            w.len() >= 5
                && stats::mean(w).is_some_and(|m| m - ground > HOVER_MIN_HEIGHT_M)
                && stats::std_dev(w).is_some_and(|s| s < HOVER_MAX_ALT_STD_M)
                && calm(*k)
        })
        .count();
    blocks as f64 * HOVER_BLOCK_S
}

/// Fallback for logs without altitude: windows with steady throttle.
fn hover_from_throttle(ctx: &Ctx, t: &[f64], th: &[f64]) -> f64 {
    ctx.windows(t, th, HOVER_BLOCK_S)
        .iter()
        .filter(|w| w.len() >= 5 && stats::mean(w).is_some_and(|m| m > HOVER_MIN_THROTTLE) && stats::std_dev(w).is_some_and(|s| s < HOVER_MAX_THROTTLE_STD))
        .count() as f64
        * HOVER_BLOCK_S
}

fn check_rpm_source(ctx: &Ctx) -> Check {
    let id = "filters.rpm_source";
    let any_spinning = |table: &str, fields: &[&str]| {
        ctx.log.table(table).is_some_and(|t| fields.iter().any(|f| ctx.flight_series(t, f).is_some_and(|(_, v)| v.iter().any(|r| *r > 0.0))))
    };
    if any_spinning("ESC", &["RPM"]) {
        check(id, Area::Filters, Status::Pass, crate::t!("readiness-esc-rpm-telemetry-available"), crate::t!("readiness-best-source-harmonic-notch"))
    } else if any_spinning("RPM", &["rpm1", "RPM"]) {
        check(id, Area::Filters, Status::Pass, crate::t!("readiness-rpm-sensor-available"), crate::t!("readiness-harmonic-notch-can-track"))
    } else {
        check(id, Area::Filters, Status::Info, crate::t!("readiness-no-motor-rpm-data"), crate::t!("readiness-notch-will-follow-throttle"))
    }
}

fn check_notch_config(log: &Log) -> Check {
    notch_config(&|n| log.param(n))
}

/// The harmonic notch and gyro low-pass settings, described.
pub(crate) fn notch_config(p: &dyn Fn(&str) -> Option<f64>) -> Check {
    let id = "filters.notch_config";
    let describe = |prefix: &str| -> Option<String> {
        if p(&format!("{prefix}_ENABLE"))? == 0.0 {
            return None;
        }
        let get = |s: &str| p(&format!("{prefix}_{s}")).map_or("?".to_owned(), format_value);
        Some(crate::t!(
            "readiness-mode-hz-bandwidth-hz",
            prefix = prefix.to_string(),
            v1 = (get("MODE")).to_string(),
            v2 = (get("FREQ")).to_string(),
            v3 = (get("BW")).to_string(),
            v4 = (get("REF")).to_string()
        ))
    };
    let notches: Vec<String> = ["INS_HNTCH", "INS_HNTC2"].iter().filter_map(|n| describe(n)).collect();
    let lpf = p("INS_GYRO_FILTER").map_or(String::new(), |v| crate::t!("readiness-gyro-low-pass-ins", v1 = (format_value(v)).to_string()));
    if notches.is_empty() {
        check(
            id,
            Area::Filters,
            Status::Info,
            crate::t!("readiness-no-harmonic-notch-enabled"),
            crate::t!("readiness-current-filters-low-pass", lpf = lpf.to_string()),
        )
    } else {
        check(id, Area::Filters, Status::Info, crate::t!("readiness-harmonic-notch-enabled"), notches.join("; ") + "." + &lpf)
    }
}

fn check_pid_logging(ctx: &Ctx) -> Check {
    let id = "pid.logging";
    let tables: Vec<&Table> = ["PIDR", "PIDP", "PIDY"].iter().filter_map(|n| ctx.log.table(n)).collect();
    if tables.len() < 3 {
        return check(id, Area::Pid, Status::Fail, crate::t!("readiness-rate-pid-messages-missing"), crate::t!("readiness-enable-pid-attitude-fast"));
    }
    let rate = tables.iter().map(|t| ctx.flight_rate(t)).fold(f64::INFINITY, f64::min);
    if rate >= PID_RATE_OK_HZ {
        check(
            id,
            Area::Pid,
            Status::Pass,
            crate::t!("readiness-rate-pids-logged-hz", rate = crate::i18n::num(rate, 0)),
            crate::t!("readiness-fast-enough-step-response"),
        )
    } else {
        check(
            id,
            Area::Pid,
            Status::Fail,
            crate::t!("readiness-rate-pids-logged-only", rate = crate::i18n::num(rate, 0)),
            crate::t!("readiness-step-response-analysis-needs"),
        )
    }
}

/// Rate targets in deg/s for one axis: RATE.RDes/PDes/YDes when logged,
/// otherwise the PID target, which some firmware logs in rad/s.
fn rate_target_deg_s(ctx: &Ctx, rate_field: &str, pid_table: &str) -> Option<(Vec<f64>, Vec<f64>)> {
    if let Some(series) = ctx.log.table("RATE").and_then(|r| ctx.flight_series(r, rate_field)) {
        return Some(series);
    }
    let (t, tar) = ctx.log.table(pid_table).and_then(|p| ctx.flight_series(p, "Tar"))?;
    let max = tar.iter().fold(0.0f64, |m, v| m.max(v.abs()));
    let scale = if max < MAX_RAD_S_TARGET { 180.0 / std::f64::consts::PI } else { 1.0 };
    Some((t, tar.iter().map(|v| v * scale).collect()))
}

fn check_excitation(ctx: &Ctx) -> Vec<Check> {
    const AXES: [(&str, &str, &str, &str); 3] =
        [("RDes", "PIDR", "pid.excitation.roll", "roll"), ("PDes", "PIDP", "pid.excitation.pitch", "pitch"), ("YDes", "PIDY", "pid.excitation.yaw", "yaw")];
    AXES.iter()
        .enumerate()
        .map(|(axis, (rate_field, pid_table, id, name))| {
            let Some((t, tar)) = rate_target_deg_s(ctx, rate_field, pid_table) else {
                return check(id, Area::Pid, Status::Fail, crate::t!("readiness-no-rate-target-logged", name = crate::i18n::axis(name)), "");
            };
            let snaps = ctx.windows(&t, &tar, 1.0).iter().filter(|w| stats::range(w).is_some_and(|r| r >= SNAP_RANGE_DEG_S[axis])).count();
            let status = if snaps >= SNAPS_OK[axis] {
                Status::Pass
            } else if snaps > 0 {
                Status::Warn
            } else {
                Status::Fail
            };
            check(
                id,
                Area::Pid,
                status,
                crate::t!("readiness-sharp-inputs", snaps = snaps.to_string(), name = crate::i18n::axis(name)),
                match status {
                    Status::Pass => crate::t!("readiness-enough-stick-inputs-estimate"),
                    _ => crate::t!("readiness-do-least-quick-stick", v1 = (SNAPS_OK[axis]).to_string(), name = crate::i18n::axis(name)),
                },
            )
        })
        .collect()
}

pub(crate) fn recommend_params(param: &dyn Fn(&str) -> Option<f64>, gyro_complete: bool) -> Vec<ParamChange> {
    let mut out = Vec::new();
    let mut set = |name: &str, value: f64, reason: String| {
        let current = param(name);
        // Compared as the vehicle stores them: 32-bit floats.
        if current.map(|c| c as f32) != Some(value as f32) {
            out.push(ParamChange { name: name.to_owned(), current, value, reason });
        }
    };

    // Raw IMU logging exists from 4.5 on; older firmware uses the batch sampler.
    let raw_supported = param("INS_RAW_LOG_OPT").is_some();
    let current_mask = param("LOG_BITMASK").map_or(0, |m| m as u32);
    let mut mask = REQUIRED_LOG_BITS.iter().fold(current_mask, |m, (bit, _)| m | (1 << bit));
    if !gyro_complete && !raw_supported {
        // The batch sampler must not run alongside IMU_RAW logging.
        mask &= !(1 << BIT_IMU_RAW);
    }
    let missing: Vec<&str> = REQUIRED_LOG_BITS.iter().filter(|(bit, _)| current_mask & (1 << bit) == 0).map(|(_, n)| *n).collect();
    let reason = if missing.is_empty() { crate::t!("readiness-imu-raw-off") } else { crate::t!("readiness-add-logging", list = missing.join(", ")) };
    set("LOG_BITMASK", mask as f64, reason);

    if !gyro_complete {
        if raw_supported {
            set("INS_RAW_LOG_OPT", RAW_LOG_OPT_RECOMMENDED, crate::t!("readiness-raw-log"));
            set("INS_LOG_BAT_MASK", 0.0, crate::t!("readiness-batch-off"));
            set("INS_LOG_BAT_OPT", 0.0, crate::t!("readiness-batch-off"));
        } else {
            set("INS_LOG_BAT_MASK", 1.0, crate::t!("readiness-batch-first-imu"));
            // Keep sensor-rate sampling if set; pre-and-post replaces post-only.
            let opt = param("INS_LOG_BAT_OPT").map_or(0, |v| v as u32);
            let opt = (opt | (1 << BAT_OPT_PRE_POST_BIT)) & !(1 << BAT_OPT_POST_ONLY_BIT);
            set("INS_LOG_BAT_OPT", opt as f64, crate::t!("readiness-batch-pre-post"));
        }
    }
    out
}

/// Steps for the next test flight; empty when this log already has everything.
fn flight_plan(params: &[ParamChange], filter_ready: bool, pid_ready: bool) -> Vec<String> {
    let mut plan = Vec::new();
    if params.is_empty() && filter_ready && pid_ready {
        return plan;
    }
    if !params.is_empty() {
        plan.push(crate::t!("readiness-load-recommended-parameters-reboot"));
    }
    plan.push(crate::t!("readiness-check-props-motors-undamaged"));
    plan.push(crate::t!("readiness-take-off-althold-climb"));
    if !filter_ready || !pid_ready {
        plan.push(crate::t!("readiness-hover-hands-off-s"));
    }
    plan.push(crate::t!("readiness-stick-snaps-one-axis").to_owned());
    plan.push(crate::t!("readiness-land-disarm-download-latest"));
    if params.iter().any(|p| p.name == "INS_RAW_LOG_OPT" || p.name == "INS_LOG_BAT_MASK") {
        plan.push(crate::t!("readiness-when-tuning-finished-set").to_owned());
    }
    plan
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::synth::{sample_flight, Preset, DEFAULT_LOG_BITMASK};

    fn status(r: &Report, id: &str) -> Status {
        r.check(id).unwrap_or_else(|| panic!("missing check {id}")).status
    }

    #[test]
    fn ready_log_passes() {
        let log = Log::from_bytes(&sample_flight(Preset::Ready));
        let r = assess(&log);
        for c in &r.checks {
            assert!(c.status != Status::Fail && c.status != Status::Warn, "{c:?}");
        }
        assert!(r.filter_ready && r.pid_ready);
        assert!(r.recommended_params.is_empty(), "{:?}", r.recommended_params);
        assert!(r.flight_plan.is_empty());
        assert_eq!(r.firmware.as_deref(), Some("ArduCopter V4.6.2 (a1b2c3d4)"));
        assert!((r.flight_duration_s - 60.0).abs() < 1e-6);
        assert_eq!(r.flight_source, FlightSource::Arming);
        assert!(r.check("filters.gyro_data").unwrap().title.contains("2000 Hz"));
        assert!(r.check("pid.logging").unwrap().title.contains("400 Hz"));
    }

    #[test]
    fn default_logging_needs_changes() {
        let log = Log::from_bytes(&sample_flight(Preset::DefaultLogging));
        let r = assess(&log);
        assert!(!r.filter_ready && !r.pid_ready);
        assert_eq!(status(&r, "filters.gyro_data"), Status::Fail);
        assert_eq!(status(&r, "pid.logging"), Status::Fail);
        assert_eq!(status(&r, "pid.excitation.roll"), Status::Fail);
        assert_eq!(status(&r, "filters.hover"), Status::Pass);
        assert_eq!(status(&r, "vibration.levels"), Status::Pass);
        assert_eq!(status(&r, "filters.rpm_source"), Status::Info);

        let changes: Vec<(&str, f64)> = r.recommended_params.iter().map(|p| (p.name.as_str(), p.value)).collect();
        let mask = (DEFAULT_LOG_BITMASK | 1 | (1 << 12)) as f64;
        assert_eq!(changes, vec![("LOG_BITMASK", mask), ("INS_RAW_LOG_OPT", 9.0)]);
        let file = r.param_file();
        assert!(file.contains("LOG_BITMASK,180223\n"));
        assert!(file.contains("INS_RAW_LOG_OPT,9\n"));
        assert!(r.flight_plan.iter().any(|s| s.contains("INS_RAW_LOG_OPT=0")));
    }

    #[test]
    fn old_firmware_gets_batch_sampler() {
        // No INS_RAW_LOG_OPT parameter: firmware before 4.5.
        let mut w = crate::synth::LogWriter::new();
        let parm = w.define("PARM", "QNff", "TimeUS,Name,Value,Default");
        let mask = (DEFAULT_LOG_BITMASK | (1 << BIT_IMU_RAW)) as f64;
        w.write(parm, &[crate::synth::V::I(1), crate::synth::V::S("LOG_BITMASK"), crate::synth::V::F(mask), crate::synth::V::F(0.0)]);
        let r = assess(&Log::from_bytes(&w.into_bytes()));
        let get = |n: &str| r.recommended_params.iter().find(|p| p.name == n).map(|p| p.value);
        assert_eq!(get("INS_LOG_BAT_MASK"), Some(1.0));
        assert_eq!(get("INS_LOG_BAT_OPT"), Some(4.0));
        assert_eq!(get("INS_RAW_LOG_OPT"), None);
        let new_mask = get("LOG_BITMASK").unwrap() as u32;
        assert_eq!(new_mask & (1 << BIT_IMU_RAW), 0);
        assert_eq!(new_mask & 1, 1);
    }

    /// Mirrors a real 4.7 log: PID targets in rad/s, no RATE message, and a
    /// throttle too small for throttle-based hover detection.
    #[test]
    fn handles_rad_s_targets_and_altitude_hover() {
        use crate::synth::{LogWriter, V};
        let mut w = LogWriter::new();
        let ev = w.define("EV", "QB", "TimeUS,Id");
        let ctun = w.define("CTUN", "Qff", "TimeUS,ThO,Alt");
        let pidr = w.define("PIDR", "Qf", "TimeUS,Tar");
        w.write(ev, &[V::I(0), V::I(10)]);
        w.write(ev, &[V::I(60_000_000), V::I(11)]);
        for i in 0..600 {
            let t = i as f64 * 0.1;
            let alt = if t < 5.0 { 0.0 } else { 3.0 + 0.05 * (t * 3.0).sin() };
            w.write(ctun, &[V::I((t * 1e6) as i64), V::F(0.02), V::F(alt)]);
        }
        for i in 0..6000 {
            let t = i as f64 * 0.01;
            // 2.6 rad/s (150 deg/s) pulses during 45-55 s.
            let tar = if (45.0..55.0).contains(&t) && t.fract() < 0.5 { 2.6 } else { 0.0 };
            w.write(pidr, &[V::I((t * 1e6) as i64), V::F(tar)]);
        }
        let r = assess(&Log::from_bytes(&w.into_bytes()));
        let hover = r.check("filters.hover").unwrap();
        assert_eq!(hover.status, Status::Pass, "{hover:?}");
        assert!(hover.title.contains("altitude"));
        let roll = r.check("pid.excitation.roll").unwrap();
        assert_eq!(roll.status, Status::Pass, "{roll:?}");
        assert_eq!(roll.title, "10 sharp roll inputs");
    }

    #[test]
    fn recomputes_against_live_params() {
        let r = assess(&Log::from_bytes(&sample_flight(Preset::DefaultLogging)));
        let live = |n: &str| match n {
            "LOG_BITMASK" => Some((DEFAULT_LOG_BITMASK | 1 | (1 << 12)) as f64),
            "INS_RAW_LOG_OPT" => Some(9.0),
            "INS_LOG_BAT_MASK" | "INS_LOG_BAT_OPT" => Some(0.0),
            _ => None,
        };
        assert!(r.recommendations_for(live).is_empty());
        // A vehicle whose LOG_BITMASK changed since the flight keeps its extra bits.
        let live = |n: &str| if n == "LOG_BITMASK" { Some(1.0 + 4.0) } else { live(n) };
        let changes = r.recommendations_for(live);
        let mask = changes[0].value as u32;
        assert_eq!(mask & 4, 4);
        assert_eq!(mask & (1 << 12), 1 << 12);
    }
}
