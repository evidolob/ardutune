//! Configuration guide: ordered setup steps checked against the live
//! vehicle's parameters (and live status where it helps), each with plain
//! findings and the parameter changes that fix what can be fixed safely
//! without more information. Copter only.

use serde::Serialize;

use crate::diagnose::mode_name;
use crate::params::format_value;
use crate::readiness::{notch_config, recommend_params, ParamChange, Status, BAT_OPT_PRE_POST_BIT, RAW_LOG_OPT_PRE_POST_BIT, REQUIRED_LOG_BITS};

/// Live state that some checks use; all optional.
#[derive(Debug, Clone, Default)]
pub struct Live {
    /// SYS_STATUS sensor bits: (present, enabled, healthy).
    pub sensors: Option<(u32, u32, u32)>,
    pub battery_v: Option<f32>,
    /// Status texts the vehicle sent.
    pub messages: Vec<String>,
    /// RC input channels 1-8 in µs (0 when not received).
    pub rc: Option<[u16; 8]>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Guide {
    pub steps: Vec<Step>,
    /// What a check of the stick directions was made for (`sticks::signature`).
    pub sticks: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Step {
    pub id: &'static str,
    pub title: String,
    /// Why the step matters.
    pub why: String,
    /// The worst of the step's findings.
    pub status: Status,
    pub items: Vec<Item>,
    /// Changes that fix this step's problems.
    pub changes: Vec<ParamChange>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Item {
    pub status: Status,
    pub title: String,
    pub detail: String,
}

pub(crate) type Param<'a> = &'a dyn Fn(&str) -> Option<f64>;

const SENSOR_RC: u32 = 1 << 16;
const SENSOR_LOGGING: u32 = 1 << 24;
/// SYS_STATUS sensor bits and their names' message ids.
const SENSOR_NAMES: [(u32, &str); 8] = [
    (1, "setup-sensor-gyro"),
    (1 << 1, "setup-sensor-accelerometer"),
    (1 << 2, "setup-sensor-compass"),
    (1 << 3, "setup-sensor-barometer"),
    (1 << 17, "setup-second-gyro"),
    (1 << 18, "setup-second-accelerometer"),
    (1 << 19, "setup-second-compass"),
    (1 << 21, "setup-attitude-estimate-ahrs"),
];
/// Copter modes that need GPS.
const POSITION_MODES: [u32; 14] = [3, 4, 5, 6, 7, 11, 16, 17, 18, 19, 21, 23, 24, 27];

pub fn assess(param: impl Fn(&str) -> Option<f64>, live: &Live) -> Guide {
    let p: Param = &param;
    Guide {
        steps: vec![frame(p), esc_telemetry(p), radio(p, live), failsafes(p), battery(p, live), sensors(p, live), logging(p, live)],
        sticks: crate::sticks::signature(p),
    }
}

pub(crate) fn item(status: Status, title: impl Into<String>, detail: impl Into<String>) -> Item {
    Item { status, title: title.into(), detail: detail.into() }
}

/// A step's status is its worst warning or failure; a step with nothing to
/// check is Info ("not checked").
fn step(id: &'static str, title: impl Into<String>, why: impl Into<String>, items: Vec<Item>, changes: Vec<ParamChange>) -> Step {
    let (title, why) = (title.into(), why.into());
    if items.is_empty() {
        let note = item(Status::Info, crate::t!("setup-checked"), crate::t!("setup-vehicle-didn-t-report"));
        return Step { id, title, why, status: Status::Info, items: vec![note], changes };
    }
    // Notes (Info) don't lower a step's status; warnings and failures do.
    let status = items.iter().map(|i| i.status).filter(|s| rank(*s) >= 2).max_by_key(|s| rank(*s)).unwrap_or(Status::Pass);
    Step { id, title, why, status, items, changes }
}

fn rank(s: Status) -> u8 {
    match s {
        Status::Pass => 0,
        Status::Info => 1,
        Status::Warn => 2,
        Status::Fail => 3,
    }
}

pub(crate) fn change(p: Param, name: &str, value: f64, reason: impl Into<String>) -> Option<ParamChange> {
    let current = p(name)?;
    // The vehicle stores 32-bit floats: 0.075 reads back as 0.07500000298.
    (current as f32 != value as f32).then(|| ParamChange { name: name.to_owned(), current: Some(current), value, reason: reason.into() })
}

pub(crate) fn int(p: Param, name: &str) -> Option<i64> {
    p(name).map(|v| v as i64)
}

/// Serial ports with `SERIALn_PROTOCOL == protocol`.
pub(crate) fn ports_with(p: Param, protocol: f64) -> Vec<u32> {
    (0..10).filter(|n| p(&format!("SERIAL{n}_PROTOCOL")) == Some(protocol)).collect()
}

fn port_list(ports: &[u32]) -> String {
    ports.iter().map(|n| format!("SERIAL{n}")).collect::<Vec<_>>().join(", ")
}

// ---------- 1. Frame and motors ----------

pub(crate) fn frame_type_name(t: i64) -> &'static str {
    match t {
        0 => "Plus",
        1 => "X",
        2 => "V",
        3 => "H",
        4 => "V-Tail",
        5 => "A-Tail",
        10 => "Y6B",
        6 => "Plus reversed",
        11 => "Y6F",
        12 => "BetaFlight X",
        13 => "DJI X",
        14 => "Clockwise X",
        15 => "I",
        16 => "NYT Plus",
        17 => "NYT X",
        18 => "BetaFlight X reversed",
        19 => "Y4",
        _ => "other",
    }
}

pub(crate) fn motor_count(class: i64) -> Option<usize> {
    match class {
        1 => Some(4),
        2 | 5 => Some(6),
        3 | 4 => Some(8),
        7 => Some(3),
        12 => Some(12),
        14 => Some(10),
        _ => None,
    }
}

fn frame(p: Param) -> Step {
    let mut items = Vec::new();
    let class = int(p, "FRAME_CLASS");
    match class {
        Some(0) | None => items.push(item(Status::Fail, crate::t!("setup-frame-class-set"), crate::t!("setup-set-frame-class-quad"))),
        Some(c) => {
            let t = int(p, "FRAME_TYPE").unwrap_or(-1);
            let class_name = match c {
                1 => "Quad",
                2 => "Hexa",
                3 => "Octa",
                4 => "OctaQuad",
                5 => "Y6",
                7 => "Tri",
                _ => "Other",
            };
            items.push(item(
                Status::Pass,
                crate::t!(
                    "setup-layout-frame-class-frame",
                    class_name = class_name.to_string(),
                    v1 = (frame_type_name(t)).to_string(),
                    c = c.to_string(),
                    t = t.to_string()
                ),
                crate::t!("setup-check-layout-matches-motor"),
            ));
            if c == 1 && t == 19 {
                items.push(item(Status::Fail, crate::t!("setup-frame-type-y-x"), crate::t!("setup-y-has-two-motors")));
            }
            if let Some(n) = motor_count(c) {
                let missing: Vec<usize> = (1..=n).filter(|m| !(1..=16).any(|ch| p(&format!("SERVO{ch}_FUNCTION")) == Some(32.0 + *m as f64))).collect();
                if missing.is_empty() {
                    items.push(item(Status::Pass, crate::t!("setup-all-motors-have-output", n = n.to_string()), crate::t!("setup-servon-function")));
                } else {
                    let list = missing.iter().map(|m| format!("motor {m}")).collect::<Vec<_>>().join(", ");
                    items.push(item(
                        Status::Fail,
                        crate::t!("setup-no-output-assigned", list = list.to_string()),
                        crate::t!("setup-set-servon-function-outputs"),
                    ));
                }
            }
        }
    }
    let pwm = int(p, "MOT_PWM_TYPE");
    match pwm {
        Some(v @ 4..=7) => items.push(item(
            Status::Pass,
            crate::t!("setup-dshot-esc-protocol", v1 = ([150, 300, 600, 1200][(v - 4) as usize]).to_string()),
            crate::t!("setup-no-esc-calibration-needed"),
        )),
        Some(0..=2) => items.push(item(Status::Info, crate::t!("setup-analog-esc-protocol-pwm"), crate::t!("setup-needs-esc-calibration-if"))),
        Some(v) => items.push(item(Status::Info, crate::t!("setup-esc-protocol-mot-pwm", v = v.to_string()), "")),
        None => {}
    }
    if let (Some(arm), Some(min)) = (p("MOT_SPIN_ARM"), p("MOT_SPIN_MIN")) {
        if arm >= min {
            items.push(item(
                Status::Warn,
                crate::t!("setup-armed-spin-below-minimum", arm = arm.to_string(), min = min.to_string()),
                crate::t!("setup-mot-spin-arm-must"),
            ));
        }
    }
    step("frame", crate::t!("setup-frame-motors"), crate::t!("setup-flight-controller-must-know"), items, vec![])
}

// ---------- 2. ESC telemetry and RPM ----------

fn esc_telemetry(p: Param) -> Step {
    let mut items = Vec::new();
    let bdmask = int(p, "SERVO_BLH_BDMASK").unwrap_or(0);
    let dshot = matches!(int(p, "MOT_PWM_TYPE"), Some(4..=7));
    let serial_telem = ports_with(p, 16.0);
    let rpm = if bdmask != 0 && dshot {
        let outputs: Vec<String> = (0..16).filter(|b| bdmask >> b & 1 == 1).map(|b| (b + 1).to_string()).collect();
        items.push(item(
            Status::Pass,
            crate::t!("setup-bidirectional-dshot-outputs", v1 = (outputs.join(", ")).to_string()),
            crate::t!("setup-each-esc-reports-motor"),
        ));
        true
    } else if !serial_telem.is_empty() {
        items.push(item(
            Status::Pass,
            crate::t!("setup-serial-esc-telemetry", v1 = (port_list(&serial_telem)).to_string()),
            crate::t!("setup-escs-report-rpm-temperature"),
        ));
        true
    } else {
        items.push(item(
            Status::Info,
            crate::t!("setup-no-esc-rpm-telemetry"),
            if bdmask != 0 { crate::t!("setup-servo-blh-bdmask-set") } else { crate::t!("setup-without-rpm-notch-filter") },
        ));
        false
    };
    if rpm {
        if let Some(poles) = p("SERVO_BLH_POLES") {
            items.push(item(Status::Info, crate::t!("setup-motor-poles", v1 = (format_value(poles)).to_string()), crate::t!("setup-must-match-your-motors")));
        }
    }
    let mut changes = Vec::new();
    if p("INS_HNTCH_ENABLE") == Some(1.0) {
        let mode = int(p, "INS_HNTCH_MODE").unwrap_or(0);
        let freq = format_value(p("INS_HNTCH_FREQ").unwrap_or(80.0));
        if mode != 0 && p("INS_HNTCH_REF") == Some(0.0) {
            // ArduPilot skips tracking entirely when REF is 0.
            let (value, how) = match mode {
                1 => (p("MOT_THST_HOVER"), crate::t!("setup-hover-throttle-mot-thst")),
                2 | 3 | 5 => (Some(1.0), "1".to_owned()),
                _ => (None, crate::t!("setup-positive-value")),
            };
            items.push(item(
                Status::Warn,
                crate::t!("setup-harmonic-notch-doesn-t", freq = freq.to_string()),
                crate::t!("setup-ref-turns-tracking-off", how = how.to_string()),
            ));
            if let Some(v) = value {
                changes.extend(change(p, "INS_HNTCH_REF", v, crate::t!("setup-let-harmonic-notch-follow")));
            }
        }
        if rpm && mode != 3 && mode != 2 {
            items.push(item(
                Status::Warn,
                crate::t!("setup-harmonic-notch-follows-although", v1 = (if mode == 1 { "throttle" } else { "a fixed frequency" }).to_string()),
                crate::t!("setup-ins-hntch-mode-makes"),
            ));
            changes.extend(change(p, "INS_HNTCH_MODE", 3.0, crate::t!("setup-track-motor-rpm-from")));
        } else {
            let note = notch_config(p);
            items.push(item(Status::Info, note.title, note.detail));
        }
    } else if p("INS_HNTCH_ENABLE").is_some() {
        items.push(item(Status::Info, crate::t!("setup-harmonic-notch-filter-off"), crate::t!("setup-enable-ins-hntch-enable")));
    }
    step("esc", crate::t!("setup-esc-telemetry-rpm"), crate::t!("setup-motor-rpm-lets-notch"), items, changes)
}

// ---------- 3. Radio ----------

fn radio(p: Param, live: &Live) -> Step {
    let mut items = Vec::new();
    let mut changes = Vec::new();
    let rc_ports = ports_with(p, 23.0);
    let rc_options = int(p, "RC_OPTIONS").unwrap_or(0);
    let crsf = !rc_ports.is_empty() && (rc_options & (1 << 8) != 0 || rc_options & (1 << 13) != 0);
    match live.sensors {
        Some((present, _, healthy)) if present & SENSOR_RC != 0 && healthy & SENSOR_RC != 0 => {
            items.push(item(Status::Pass, crate::t!("setup-receiver-signal-present"), where_rc(&rc_ports)));
        }
        Some(_) => items.push(item(
            Status::Fail,
            crate::t!("setup-no-receiver-signal"),
            crate::t!("setup-check-receiver-has-power", v1 = (where_rc(&rc_ports)).to_string()),
        )),
        None => items.push(item(Status::Info, crate::t!("setup-receiver-input"), where_rc(&rc_ports))),
    }

    let defaults = (1..=4).all(|ch| p(&format!("RC{ch}_MIN")) == Some(1100.0) && p(&format!("RC{ch}_MAX")) == Some(1900.0));
    if p("RC1_MIN").is_none() {
        // Can't tell without the RC parameters.
    } else if defaults {
        items.push(item(Status::Fail, crate::t!("setup-radio-isn-t-calibrated"), crate::t!("setup-rc-still-have-default")));
    } else {
        items.push(item(Status::Pass, crate::t!("setup-radio-calibrated"), ""));
    }

    let rssi = int(p, "RSSI_TYPE");
    if crsf && rssi != Some(3) {
        items.push(item(Status::Warn, crate::t!("setup-rssi-isn-t-read"), crate::t!("setup-rssi-type-receiver-protocol")));
        changes.extend(change(p, "RSSI_TYPE", 3.0, crate::t!("setup-read-rssi-link-quality")));
    } else if rssi == Some(0) {
        items.push(item(Status::Info, crate::t!("setup-rssi-off"), crate::t!("setup-set-rssi-type-match")));
    }
    if crsf && rc_options & (1 << 8) != 0 {
        items.push(item(Status::Info, crate::t!("setup-crsf-passthrough-telemetry-yaapu"), crate::t!("setup-needs-generous-elrs-telemetry")));
    }

    let modes: Vec<u32> = (1..=6).filter_map(|i| p(&format!("FLTMODE{i}")).map(|m| m as u32)).collect();
    if !modes.is_empty() {
        let mut names: Vec<String> = Vec::new();
        for m in &modes {
            let n = mode_name(*m);
            if !names.contains(&n) {
                names.push(n);
            }
        }
        let has_basic = modes.iter().any(|m| !POSITION_MODES.contains(m));
        items.push(item(
            if has_basic { Status::Pass } else { Status::Warn },
            crate::t!("setup-flight-modes-channel", v1 = (format_value(p("FLTMODE_CH").unwrap_or(5.0))).to_string(), v2 = (names.join(", ")).to_string()),
            if has_basic { crate::t!("setup-includes-mode-flies-without") } else { crate::t!("setup-every-mode-needs-gps") },
        ));
    }

    let switch = (1..=16).find(|ch| matches!(p(&format!("RC{ch}_OPTION")), Some(41.0 | 153.0 | 154.0)));
    let rudder = int(p, "ARMING_RUDDER").unwrap_or(2);
    let how = match (switch, rudder) {
        (Some(ch), 0) => crate::t!("setup-arm-switch-channel", ch = ch.to_string()),
        (Some(ch), _) => crate::t!("setup-arm-switch-channel-throttle", ch = ch.to_string()),
        (None, 0) => crate::t!("setup-ground-station-only"),
        (None, _) => crate::t!("setup-throttle-down-yaw-right"),
    };
    items.push(item(Status::Info, format!("Arming: {how}"), ""));
    for ch in (1..=16).filter(|ch| p(&format!("RC{ch}_OPTION")) == Some(crate::switch::GPS_DISABLE)) {
        let now = live.rc.and_then(|rc| rc.get(ch - 1).copied()).filter(|v| *v > 0);
        let position = match now {
            Some(v) if v > 1800 => crate::t!("setup-high-now-gps-off"),
            Some(v) if v < 1200 => crate::t!("setup-low-now-gps"),
            _ => String::new(),
        };
        items.push(item(
            Status::Info,
            crate::t!("setup-gps-off-switch-channel", ch = ch.to_string()),
            crate::t!("setup-high-turns-gps-off", ch = ch.to_string(), position = position.to_string()),
        ));
    }
    step("radio", "Radio", crate::t!("setup-calibrated-reliable-radio-link"), items, changes)
}

fn where_rc(ports: &[u32]) -> String {
    if ports.is_empty() {
        crate::t!("setup-receiver-rc-input-pad")
    } else {
        crate::t!("setup-receiver-serialn-protocol", v1 = (port_list(ports)).to_string())
    }
}

// ---------- 4. Failsafes ----------

fn failsafes(p: Param) -> Step {
    let (items, changes) = failsafe_checks(p, pack(p).map(|k| (k, crate::t!("setup-from-mot-bat-volt"))));
    step("failsafes", "Failsafes", crate::t!("setup-what-vehicle-does-own"), items, changes)
}

/// The failsafe checks, with the battery pack and where it came from.
pub(crate) fn failsafe_checks(p: Param, pack_info: Option<((u32, Chemistry), String)>) -> (Vec<Item>, Vec<ParamChange>) {
    let mut items = Vec::new();
    let mut changes = Vec::new();
    match int(p, "FS_THR_ENABLE") {
        Some(0) => {
            items.push(item(Status::Fail, crate::t!("setup-radio-failsafe-off"), crate::t!("setup-if-radio-link-lost")));
            changes.extend(change(p, "FS_THR_ENABLE", 1.0, crate::t!("setup-return-home-land-when")));
        }
        Some(_) => {
            let fs = p("FS_THR_VALUE");
            let min = p(&format!("RC{}_MIN", format_value(p("RCMAP_THROTTLE").unwrap_or(3.0))));
            match (fs, min) {
                (Some(fs), Some(min)) if fs >= min - 10.0 => items.push(item(
                    Status::Fail,
                    crate::t!("setup-throttle-failsafe-value-below", fs = crate::i18n::num(fs, 0), min = crate::i18n::num(min, 0)),
                    crate::t!("setup-fs-thr-value-must"),
                )),
                _ => items.push(item(Status::Pass, crate::t!("setup-radio-failsafe"), "")),
            }
        }
        None => {}
    }
    battery_failsafe(p, pack_info, &mut items, &mut changes);
    if int(p, "FS_EKF_ACTION") == Some(0) {
        items.push(item(Status::Warn, crate::t!("setup-ekf-failsafe-off"), crate::t!("setup-fs-ekf-action-lands")));
    }
    if int(p, "FS_CRASH_CHECK") == Some(0) {
        items.push(item(Status::Warn, crate::t!("setup-crash-check-off"), crate::t!("setup-fs-crash-check-disarms")));
        changes.extend(change(p, "FS_CRASH_CHECK", 1.0, crate::t!("setup-disarm-automatically-after-crash")));
    }
    (items, changes)
}

/// Battery chemistry, from the per-cell voltages in MOT_BAT_VOLT_MAX/MIN
/// (as ArduPilot's initial tune setup sets them).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Chemistry {
    LiPo,
    LiPoHv,
    LiIon,
}

impl Chemistry {
    pub fn name(self) -> &'static str {
        match self {
            Chemistry::LiPo => "LiPo",
            Chemistry::LiPoHv => "LiPo HV",
            Chemistry::LiIon => "Li-ion",
        }
    }

    /// Low and critical failsafe voltages per cell, under load.
    fn thresholds(self) -> (f64, f64) {
        match self {
            Chemistry::LiPo | Chemistry::LiPoHv => (3.5, 3.3),
            Chemistry::LiIon => (3.1, 2.8),
        }
    }

    /// Full and empty voltage per cell, as ArduPilot's initial tune
    /// calculator uses them for MOT_BAT_VOLT_MAX/MIN.
    pub fn cell_range(self) -> (f64, f64) {
        match self {
            Chemistry::LiPo => (4.2, 3.3),
            Chemistry::LiPoHv => (4.35, 3.3),
            Chemistry::LiIon => (4.1, 2.8),
        }
    }
}

/// Cell count and chemistry from MOT_BAT_VOLT_MAX (4.05-4.45 V per full
/// cell; 4.3 V or more is high-voltage LiPo) and MOT_BAT_VOLT_MIN (below
/// 3.0 V per cell means Li-ion).
pub(crate) fn pack(p: Param) -> Option<(u32, Chemistry)> {
    let max = p("MOT_BAT_VOLT_MAX").filter(|v| *v > 0.0)?;
    let cells = (1..=14).find(|n| (4.05..=4.45).contains(&(max / f64::from(*n))))?;
    let min_cell = p("MOT_BAT_VOLT_MIN").filter(|v| *v > 0.0).map(|v| v / f64::from(cells));
    let chem = if min_cell.is_some_and(|v| v < 3.0) {
        Chemistry::LiIon
    } else if max / f64::from(cells) >= 4.3 {
        Chemistry::LiPoHv
    } else {
        Chemistry::LiPo
    };
    Some((cells, chem))
}

fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

fn battery_failsafe(p: Param, pack_info: Option<((u32, Chemistry), String)>, items: &mut Vec<Item>, changes: &mut Vec<ParamChange>) {
    let Some(low_act) = int(p, "BATT_FS_LOW_ACT") else { return };
    let gps = p("GPS1_TYPE").or_else(|| p("GPS_TYPE")).is_some_and(|t| t != 0.0);
    let (rtl, rtl_name) = if gps { (2.0, crate::t!("setup-return-home")) } else { (1.0, crate::t!("setup-action-land")) };
    let Some(((cells, chem), from)) = pack_info else {
        // Without the pack, only check that something is set.
        let none = p("BATT_LOW_VOLT").unwrap_or(0.0) == 0.0 && p("BATT_LOW_MAH").unwrap_or(0.0) == 0.0;
        if low_act == 0 || none {
            items.push(item(
                Status::Warn,
                if low_act == 0 { crate::t!("setup-no-action-low-battery") } else { crate::t!("setup-low-battery-action-set") },
                crate::t!("setup-set-batt-fs-low"),
            ));
        } else {
            items.push(item(Status::Pass, crate::t!("setup-low-battery-failsafe-set"), ""));
        }
        return;
    };
    let n = f64::from(cells);
    let (low_cell, crit_cell) = chem.thresholds();
    let (low, crit) = (round1(low_cell * n), round1(crit_cell * n));
    items.push(item(
        Status::Info,
        crate::t!("setup-battery-s", cells = cells.to_string(), v1 = (chem.name()).to_string(), from = from.to_string()),
        crate::t!(
            "setup-suggested-failsafes-pack-low",
            low = low.to_string(),
            low_cell = low_cell.to_string(),
            rtl_name = rtl_name.to_string(),
            crit = crit.to_string(),
            crit_cell = crit_cell.to_string()
        ),
    ));

    let low_level = Level {
        param: "BATT_LOW_VOLT",
        action: "BATT_FS_LOW_ACT",
        what: crate::t!("setup-level-low"),
        value: low,
        bounds: (crit_cell, 3.8),
        act: (rtl, rtl_name),
    };
    check_level(p, n, chem, &low_level, items, changes);
    if p("BATT_CRT_VOLT").is_some() {
        let crit_level = Level {
            param: "BATT_CRT_VOLT",
            action: "BATT_FS_CRT_ACT",
            what: crate::t!("setup-level-critical"),
            value: crit,
            bounds: (crit_cell - 0.3, low_cell),
            act: (1.0, crate::t!("setup-action-land")),
        };
        check_level(p, n, chem, &crit_level, items, changes);
    }
}

/// One battery failsafe level: its voltage and action parameters, the
/// suggested voltage, acceptable volts per cell and the suggested action.
struct Level {
    param: &'static str,
    action: &'static str,
    /// "low" or "critical", in the current language.
    what: String,
    value: f64,
    bounds: (f64, f64),
    act: (f64, String),
}

fn check_level(p: Param, cells: f64, chem: Chemistry, l: &Level, items: &mut Vec<Item>, changes: &mut Vec<ParamChange>) {
    // Vehicles store these as f32 (24.8 comes back as 24.799999).
    let now = (p(l.param).unwrap_or(0.0) * 1000.0).round() / 1000.0;
    let per_cell = now / cells;
    let what = l.what.as_str();
    if now == 0.0 || per_cell < l.bounds.0 || per_cell > l.bounds.1 {
        let why = if now == 0.0 {
            crate::t!("setup-isn-t-set", v1 = (l.param).to_string())
        } else if per_cell < l.bounds.0 {
            crate::t!(
                "setup-v-v-per-cell",
                v1 = (l.param).to_string(),
                v2 = (format_value(now)).to_string(),
                per_cell = crate::i18n::num(per_cell, 2),
                what = what.to_string(),
                v3 = (chem.name()).to_string()
            )
        } else {
            crate::t!("setup-v-v-per-cell-2", v1 = (l.param).to_string(), v2 = (format_value(now)).to_string(), per_cell = crate::i18n::num(per_cell, 2))
        };
        items.push(item(
            Status::Warn,
            why,
            crate::t!("setup-v-v-per-cell-3", v1 = (format_value(l.value)).to_string(), v2 = crate::i18n::num(l.value / cells, 1), what = what.to_string()),
        ));
        changes.extend(change(
            p,
            l.param,
            l.value,
            crate::t!("setup-failsafe-v-per-cell", v1 = (capitalise(what)).to_string(), v2 = crate::i18n::num(l.value / cells, 1)),
        ));
    } else {
        items.push(item(
            Status::Pass,
            crate::t!(
                "setup-level-v-v-per",
                v1 = (capitalise(what)).to_string(),
                v2 = (format_value(now)).to_string(),
                per_cell = crate::i18n::num(per_cell, 2)
            ),
            "",
        ));
    }
    if int(p, l.action) == Some(0) {
        let (value, name) = (l.act.0, l.act.1.as_str());
        items.push(item(
            Status::Warn,
            crate::t!("setup-nothing-happens-level-warning", what = what.to_string(), v1 = (l.action).to_string()),
            crate::t!("setup-makes-vehicle", v1 = (l.action).to_string(), v2 = (format_value(value)).to_string(), name = name.to_string()),
        ));
        changes.extend(change(p, l.action, value, crate::t!("setup-when-battery-reaches-level", v1 = (capitalise(name)).to_string(), what = what.to_string())));
    }
}

fn capitalise(s: &str) -> String {
    let mut c = s.chars();
    c.next().map_or_else(String::new, |f| f.to_uppercase().collect::<String>() + c.as_str())
}

// ---------- 5. Battery monitor ----------

pub(crate) fn battery(p: Param, live: &Live) -> Step {
    let mut items = Vec::new();
    match int(p, "BATT_MONITOR") {
        Some(0) => items.push(item(Status::Fail, crate::t!("setup-no-battery-monitor"), crate::t!("setup-battery-voltage-isn-t"))),
        Some(m) => {
            let kind = match m {
                3 => crate::t!("setup-voltage-only"),
                4 => crate::t!("setup-voltage-current"),
                5 => crate::t!("setup-solder-module"),
                8 => "DroneCAN".to_owned(),
                9 => crate::t!("setup-esc-telemetry"),
                _ => crate::t!("setup-monitor-configured"),
            };
            items.push(item(Status::Pass, crate::t!("setup-battery-monitor-batt-monitor", kind = kind.to_string(), m = m.to_string()), ""));
            match live.battery_v {
                Some(v) if v < 1.0 => items.push(item(
                    Status::Warn,
                    crate::t!("setup-reads-v", v = crate::i18n::num(f64::from(v), 1)),
                    crate::t!("setup-connect-flight-battery-if"),
                )),
                Some(v) => items.push(item(
                    Status::Info,
                    crate::t!("setup-reads-v-2", v = crate::i18n::num(f64::from(v), 2)),
                    crate::t!("setup-compare-voltmeter-battery-adjust"),
                )),
                None => {}
            }
            if m == 4 && p("BATT_CAPACITY") == Some(0.0) {
                items.push(item(Status::Info, crate::t!("setup-battery-capacity-set"), crate::t!("setup-set-batt-capacity-mah")));
            }
        }
        None => {}
    }
    step("battery", crate::t!("setup-battery-monitor"), crate::t!("setup-battery-voltage-drives-low"), items, vec![])
}

// ---------- 6. Sensors ----------

/// The accelerometer calibration and level as the parameters record them.
#[derive(Debug, Clone, Serialize)]
pub struct AccelState {
    /// None when the firmware doesn't report the calibration parameters.
    pub calibrated: Option<bool>,
    pub offsets: [f64; 3],
    pub scales: [f64; 3],
    /// Level (AHRS_TRIM_X/Y) as roll and pitch, degrees.
    pub level_deg: Option<(f64, f64)>,
}

pub fn accel_state(param: impl Fn(&str) -> Option<f64>) -> AccelState {
    let p: Param = &param;
    let offsets = ["X", "Y", "Z"].map(|a| p(&format!("INS_ACCOFFS_{a}")).unwrap_or(0.0));
    let scales = ["X", "Y", "Z"].map(|a| p(&format!("INS_ACCSCAL_{a}")).unwrap_or(1.0));
    let calibrated = p("INS_ACCOFFS_X").map(|_| !(offsets.iter().all(|v| *v == 0.0) && scales.iter().all(|v| *v == 1.0)));
    let level_deg = p("AHRS_TRIM_X").zip(p("AHRS_TRIM_Y")).map(|(x, y)| (x.to_degrees(), y.to_degrees()));
    AccelState { calibrated, offsets, scales, level_deg }
}

const SENSORS_WHY: &str = "setup-calibrated-accelerometers-compass-give";

fn sensors(p: Param, live: &Live) -> Step {
    let mut items = Vec::new();
    let offs = ["X", "Y", "Z"].map(|a| p(&format!("INS_ACCOFFS_{a}")).unwrap_or(0.0));
    let scal = ["X", "Y", "Z"].map(|a| p(&format!("INS_ACCSCAL_{a}")).unwrap_or(1.0));
    if p("INS_ACCOFFS_X").is_none() {
        // Can't tell without the calibration parameters.
    } else if offs.iter().all(|v| *v == 0.0) && scal.iter().all(|v| *v == 1.0) {
        items.push(item(Status::Fail, crate::t!("setup-accelerometer-calibrated"), crate::t!("setup-calibrate-accelerometer-page-six")));
    } else {
        items.push(item(Status::Pass, crate::t!("setup-accelerometer-calibrated-2"), ""));
    }

    if p("COMPASS_ENABLE") == Some(0.0) {
        items.push(item(Status::Info, crate::t!("setup-compass-disabled"), crate::t!("setup-fine-flying-without-gps")));
    } else {
        if p("COMPASS_DEV_ID").is_none() {
            return step("sensors", crate::t!("setup-sensors-calibration"), crate::t!(SENSORS_WHY), items, vec![]);
        }
        let found: Vec<&str> = ["", "2", "3"].into_iter().filter(|s| p(&format!("COMPASS_DEV_ID{s}")).is_some_and(|v| v != 0.0)).collect();
        if found.is_empty() {
            items.push(item(Status::Warn, crate::t!("setup-no-compass-found"), crate::t!("setup-gps-modes-need-compass")));
        }
        for s in found {
            let n = if s.is_empty() { "1".to_owned() } else { s.to_owned() };
            let ofs = ["X", "Y", "Z"].map(|a| p(&format!("COMPASS_OFS{s}_{a}")).unwrap_or(0.0));
            let external = p(&format!("COMPASS_EXTERN{}", if s.is_empty() { "AL" } else { s })) == Some(1.0);
            let used = p(&format!("COMPASS_USE{s}")) != Some(0.0);
            let kind = if external { "external" } else { "internal" };
            if !used {
                items.push(item(Status::Info, crate::t!("setup-compass-used", n = n.to_string(), kind = kind.to_string()), ""));
            } else if ofs.iter().all(|v| *v == 0.0) {
                items.push(item(
                    Status::Fail,
                    crate::t!("setup-compass-calibrated", n = n.to_string(), kind = kind.to_string()),
                    crate::t!("setup-calibrate-outdoors-battery-mounted"),
                ));
            } else {
                let size = ofs.iter().map(|v| v * v).sum::<f64>().sqrt();
                let max = p("COMPASS_OFFS_MAX").unwrap_or(1800.0);
                let orient = format_value(p(&format!("COMPASS_ORIENT{s}")).unwrap_or(0.0));
                if size > 0.8 * max {
                    items.push(item(
                        Status::Warn,
                        crate::t!(
                            "setup-compass-has-large-offsets",
                            n = n.to_string(),
                            kind = kind.to_string(),
                            size = crate::i18n::num(size, 0),
                            max = crate::i18n::num(max, 0)
                        ),
                        crate::t!("setup-strong-magnetic-interference-near"),
                    ));
                } else {
                    items.push(item(
                        Status::Pass,
                        crate::t!("setup-compass-calibrated-2", n = n.to_string(), kind = kind.to_string()),
                        if external {
                            crate::t!("setup-orientation-compass-orient-check", s = s.to_string(), orient = orient.to_string())
                        } else {
                            String::new()
                        },
                    ));
                }
            }
        }
    }

    if let Some((_, enabled, healthy)) = live.sensors {
        let bad: Vec<String> = SENSOR_NAMES.iter().filter(|(b, _)| enabled & b != 0 && healthy & b == 0).map(|(_, n)| crate::t!(n)).collect();
        if !bad.is_empty() {
            items.push(item(
                Status::Fail,
                crate::t!("setup-reported-unhealthy", v1 = (bad.join(", ")).to_string()),
                crate::t!("setup-reboot-vehicle-still-recalibrate"),
            ));
        }
    }
    step("sensors", crate::t!("setup-sensors-calibration-2"), crate::t!(SENSORS_WHY), items, vec![])
}

// ---------- 7. Logging for tuning ----------

/// Whether pre- and post-filter gyro logging is set up (raw IMU or batch sampler).
pub(crate) fn gyro_logging(p: Param) -> (bool, String) {
    let raw = int(p, "INS_RAW_LOG_OPT");
    let bat_mask = int(p, "INS_LOG_BAT_MASK").unwrap_or(0);
    let bat_opt = int(p, "INS_LOG_BAT_OPT").unwrap_or(0);
    let raw_ok = raw.is_some_and(|o| o & (1 << RAW_LOG_OPT_PRE_POST_BIT) != 0 && o & 0b11 != 0);
    let bat_ok = bat_mask != 0 && bat_opt & (1 << BAT_OPT_PRE_POST_BIT) != 0;
    if raw_ok {
        (true, crate::t!("setup-raw-gyro-logged-before", v1 = (raw.unwrap_or(0)).to_string()))
    } else if bat_ok {
        (true, crate::t!("setup-batch-sampler-logs-gyro", bat_mask = bat_mask.to_string(), bat_opt = bat_opt.to_string()))
    } else if bat_mask != 0 {
        (false, crate::t!("setup-batch-sampler-logs-only"))
    } else {
        (false, crate::t!("setup-high-rate-gyro-logging"))
    }
}

fn logging(p: Param, live: &Live) -> Step {
    let mut items = Vec::new();
    let backend = int(p, "LOG_BACKEND_TYPE").unwrap_or(1);
    let failed = live.messages.iter().any(|m| {
        let m = m.to_ascii_lowercase();
        m.contains("logging failed") || m.contains("no sd card") || m.contains("logging not started")
    });
    let health = live.sensors.and_then(|(_, enabled, healthy)| (enabled & SENSOR_LOGGING != 0).then_some(healthy & SENSOR_LOGGING != 0));
    if backend == 0 {
        items.push(item(Status::Fail, crate::t!("setup-logging-off-log-backend"), crate::t!("setup-set-log-backend-type")));
    } else if backend & 1 == 0 {
        items.push(item(Status::Warn, crate::t!("setup-logging-sd-card"), crate::t!("setup-onboard-flash-mavlink-logging")));
    } else if failed || health == Some(false) {
        items.push(item(Status::Fail, crate::t!("setup-logging-sd-card-fails"), crate::t!("setup-insert-sd-card-formatted")));
    } else {
        items.push(item(
            Status::Pass,
            crate::t!("setup-logging-sd-card-2"),
            if health == Some(true) { crate::t!("setup-vehicle-reports-logging-healthy") } else { String::new() },
        ));
    }

    let mask = int(p, "LOG_BITMASK").unwrap_or(0) as u32;
    let missing: Vec<&str> = REQUIRED_LOG_BITS.iter().filter(|(b, _)| mask & (1 << b) == 0).map(|(_, n)| *n).collect();
    if missing.is_empty() {
        items.push(item(Status::Pass, crate::t!("setup-log-bitmask-has-everything"), crate::t!("setup-attitude-loop-rate-attitude")));
    } else {
        items.push(item(
            Status::Fail,
            crate::t!("setup-log-bitmask-missing", v1 = (missing.join(", ")).to_string()),
            crate::t!("setup-without-these-step-response"),
        ));
    }

    let (gyro_ok, text) = gyro_logging(p);
    items.push(item(
        if gyro_ok { Status::Pass } else { Status::Fail },
        text,
        if gyro_ok { crate::t!("setup-enough-noise-spectrum-filter") } else { crate::t!("setup-needed-noise-filter-analysis") },
    ));
    if p("INS_RAW_LOG_OPT").is_some_and(|v| v != 0.0) && p("INS_LOG_BAT_MASK").is_some_and(|v| v != 0.0) {
        items.push(item(Status::Warn, crate::t!("setup-raw-imu-logging-batch"), crate::t!("setup-one-enough-both-make")));
    }
    if gyro_ok {
        items.push(item(Status::Info, crate::t!("setup-turn-high-rate-gyro"), crate::t!("setup-makes-large-logs-tens")));
    }
    if p("LOG_DISARMED") == Some(1.0) {
        items.push(item(Status::Info, crate::t!("setup-logging-while-disarmed"), crate::t!("setup-useful-setup-fills-sd")));
    }
    let changes = recommend_params(p, gyro_ok);
    step("logging", crate::t!("setup-logging-tuning"), crate::t!("setup-filter-pid-tuning-work"), items, changes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn params<S: AsRef<str>>(list: &[(S, f64)]) -> impl Fn(&str) -> Option<f64> {
        let map: HashMap<String, f64> = list.iter().map(|(k, v)| (k.as_ref().to_owned(), *v)).collect();
        move |n| map.get(n).copied()
    }

    /// The KakuteH7 quad from 2026-11-11, before RSSI_TYPE was fixed.
    fn kakute() -> Vec<(String, f64)> {
        let mut v: Vec<(String, f64)> = [
            ("FRAME_CLASS", 1.0),
            ("FRAME_TYPE", 18.0),
            ("MOT_PWM_TYPE", 6.0),
            ("MOT_SPIN_ARM", 0.1),
            ("MOT_SPIN_MIN", 0.15),
            ("SERVO_BLH_BDMASK", 15.0),
            ("SERVO_BLH_POLES", 14.0),
            ("SERIAL4_PROTOCOL", 5.0),
            ("SERIAL6_PROTOCOL", 23.0),
            ("SERIAL7_PROTOCOL", 16.0),
            ("RC_OPTIONS", 8480.0),
            ("RSSI_TYPE", 5.0),
            ("FLTMODE_CH", 6.0),
            ("RC5_OPTION", 153.0),
            ("ARMING_RUDDER", 2.0),
            ("FS_THR_ENABLE", 1.0),
            ("FS_THR_VALUE", 975.0),
            ("RCMAP_THROTTLE", 3.0),
            ("BATT_MONITOR", 4.0),
            ("BATT_FS_LOW_ACT", 0.0),
            ("BATT_LOW_VOLT", 10.5),
            ("BATT_CRT_VOLT", 0.0),
            ("BATT_FS_CRT_ACT", 0.0),
            ("MOT_BAT_VOLT_MAX", 32.8),
            ("MOT_BAT_VOLT_MIN", 22.4),
            ("GPS1_TYPE", 1.0),
            ("BATT_LOW_MAH", 0.0),
            ("BATT_CAPACITY", 1300.0),
            ("FS_EKF_ACTION", 1.0),
            ("FS_CRASH_CHECK", 1.0),
            ("INS_ACCOFFS_X", 0.017),
            ("INS_ACCOFFS_Y", -0.01),
            ("INS_ACCOFFS_Z", 0.19),
            ("COMPASS_ENABLE", 1.0),
            ("COMPASS_DEV_ID", 855297.0),
            ("COMPASS_EXTERNAL", 1.0),
            ("COMPASS_USE", 1.0),
            ("COMPASS_OFS_X", -38.6),
            ("COMPASS_OFS_Y", 117.8),
            ("COMPASS_OFS_Z", -129.7),
            ("COMPASS_ORIENT", 0.0),
            ("LOG_BACKEND_TYPE", 1.0),
            ("LOG_BITMASK", 2242303.0),
            ("LOG_DISARMED", 0.0),
            ("INS_RAW_LOG_OPT", 0.0),
            ("INS_LOG_BAT_MASK", 0.0),
            ("INS_LOG_BAT_OPT", 0.0),
            ("INS_HNTCH_ENABLE", 1.0),
            ("INS_HNTCH_MODE", 3.0),
            ("INS_HNTCH_FREQ", 80.0),
            ("INS_HNTCH_REF", 0.0),
        ]
        .into_iter()
        .map(|(k, v)| (k.to_owned(), v))
        .collect();
        for m in 1..=4 {
            v.push((format!("SERVO{m}_FUNCTION"), 32.0 + m as f64));
            v.push((format!("RC{m}_MIN"), 988.0));
            v.push((format!("RC{m}_MAX"), 2011.0));
        }
        for (i, m) in [0.0, 0.0, 2.0, 2.0, 5.0, 5.0].into_iter().enumerate() {
            v.push((format!("FLTMODE{}", i + 1), m));
        }
        v
    }

    fn set(p: &mut Vec<(String, f64)>, name: &str, value: f64) {
        p.retain(|(n, _)| n != name);
        p.push((name.to_owned(), value));
    }

    fn step<'a>(g: &'a Guide, id: &str) -> &'a Step {
        g.steps.iter().find(|s| s.id == id).unwrap()
    }

    #[test]
    fn kakute_setup() {
        let live = Live {
            sensors: Some((1 << 16 | 1 << 24, 1 << 16 | 1 << 24, 1 << 16 | 1 << 24)),
            battery_v: Some(16.4),
            messages: vec![],
            rc: Some([1500, 1500, 988, 1500, 999, 999, 2011, 999]),
        };
        let mut p = kakute();
        p.push(("RC7_OPTION".to_owned(), 65.0));
        let g = assess(params(&p), &live);
        assert!(step(&g, "radio").items.iter().any(|i| i.title == "GPS off switch on channel 7" && i.detail.contains("the GPS is off")));
        let g = assess(params(&kakute()), &live);
        assert_eq!(g.steps.len(), 7);
        assert_eq!(step(&g, "frame").status, Status::Pass);
        let esc = step(&g, "esc");
        assert_eq!(esc.status, Status::Warn, "REF 0: the notch doesn't track");
        assert_eq!((esc.changes[0].name.as_str(), esc.changes[0].value), ("INS_HNTCH_REF", 1.0));

        let radio = step(&g, "radio");
        assert_eq!(radio.status, Status::Warn);
        assert_eq!(radio.changes.len(), 1);
        assert_eq!((radio.changes[0].name.as_str(), radio.changes[0].value), ("RSSI_TYPE", 3.0));
        assert!(radio.items.iter().any(|i| i.title.contains("Stabilize, AltHold, Loiter")));

        let fs = step(&g, "failsafes");
        assert_eq!(fs.status, Status::Warn, "no low-battery action");
        assert!(fs.items.iter().any(|i| i.title.contains("8S Li-ion")), "{:?}", fs.items);
        let got: Vec<(&str, f64)> = fs.changes.iter().map(|c| (c.name.as_str(), c.value)).collect();
        assert_eq!(got, [("BATT_LOW_VOLT", 24.8), ("BATT_FS_LOW_ACT", 2.0), ("BATT_CRT_VOLT", 22.4), ("BATT_FS_CRT_ACT", 1.0)]);

        let logging = step(&g, "logging");
        assert_eq!(logging.status, Status::Fail, "no gyro logging");
        let names: Vec<&str> = logging.changes.iter().map(|c| c.name.as_str()).collect();
        assert!(names.contains(&"INS_RAW_LOG_OPT"), "{names:?}");

        assert_eq!(step(&g, "sensors").status, Status::Pass, "{:?}", step(&g, "sensors").items);
    }

    #[test]
    fn battery_failsafe_by_pack() {
        // 8S Li-ion with the low level at 20 V (2.5 V per cell): too low.
        let mut p = kakute();
        set(&mut p, "BATT_LOW_VOLT", 20.0);
        set(&mut p, "BATT_FS_LOW_ACT", 2.0);
        let g = assess(params(&p), &Live::default());
        let fs = step(&g, "failsafes");
        assert!(fs.items.iter().any(|i| i.title.contains("2.50 V per cell: too low")), "{:?}", fs.items);
        assert!(fs.changes.iter().any(|c| c.name == "BATT_LOW_VOLT" && c.value == 24.8));
        assert!(!fs.changes.iter().any(|c| c.name == "BATT_FS_LOW_ACT"), "action already set");

        // A good setup passes.
        set(&mut p, "BATT_LOW_VOLT", 25.0);
        set(&mut p, "BATT_CRT_VOLT", 22.6);
        set(&mut p, "BATT_FS_CRT_ACT", 1.0);
        let g = assess(params(&p), &Live::default());
        assert!(step(&g, "failsafes").changes.is_empty(), "{:?}", step(&g, "failsafes").items);

        // 4S LiPo: 3.5 / 3.3 V per cell; land instead of RTL without GPS.
        let lipo = params(&[
            ("MOT_BAT_VOLT_MAX", 16.8),
            ("MOT_BAT_VOLT_MIN", 13.2),
            ("BATT_FS_LOW_ACT", 0.0),
            ("BATT_LOW_VOLT", 0.0),
            ("BATT_CRT_VOLT", 0.0),
            ("BATT_FS_CRT_ACT", 0.0),
            ("GPS1_TYPE", 0.0),
        ]);
        let g = assess(lipo, &Live::default());
        let got: Vec<(String, f64)> = step(&g, "failsafes").changes.iter().map(|c| (c.name.clone(), c.value)).collect();
        assert_eq!(
            got,
            [("BATT_LOW_VOLT".to_owned(), 14.0), ("BATT_FS_LOW_ACT".to_owned(), 1.0), ("BATT_CRT_VOLT".to_owned(), 13.2), ("BATT_FS_CRT_ACT".to_owned(), 1.0)]
        );

        // Unknown pack: advice only, no numbers.
        let unknown = params(&[("BATT_FS_LOW_ACT", 0.0), ("BATT_LOW_VOLT", 0.0), ("BATT_LOW_MAH", 0.0)]);
        let g = assess(unknown, &Live::default());
        assert!(step(&g, "failsafes").changes.is_empty());
        assert_eq!(step(&g, "failsafes").status, Status::Warn);
    }

    #[test]
    fn logging_ready_and_sd_failures() {
        let mut p = kakute();
        set(&mut p, "INS_RAW_LOG_OPT", 9.0);
        let ok = Live { sensors: Some((1 << 24, 1 << 24, 1 << 24)), ..Default::default() };
        let g = assess(params(&p), &ok);
        let logging = step(&g, "logging");
        assert!(logging.changes.is_empty(), "{:?}", logging.changes);
        assert_ne!(logging.status, Status::Fail, "{:?}", logging.items);

        let failing = Live { messages: vec!["PreArm: Logging failed".into()], ..Default::default() };
        let g = assess(params(&p), &failing);
        assert_eq!(step(&g, "logging").status, Status::Fail);
        assert!(step(&g, "logging").items[0].title.contains("SD card fails"));
    }

    #[test]
    fn finds_basic_setup_problems() {
        let p = params(&[
            ("FRAME_CLASS", 0.0),
            ("RC1_MIN", 1100.0),
            ("RC1_MAX", 1900.0),
            ("RC2_MIN", 1100.0),
            ("RC2_MAX", 1900.0),
            ("RC3_MIN", 1100.0),
            ("RC3_MAX", 1900.0),
            ("RC4_MIN", 1100.0),
            ("RC4_MAX", 1900.0),
            ("FS_THR_ENABLE", 0.0),
            ("BATT_MONITOR", 0.0),
            ("INS_ACCOFFS_X", 0.0),
            ("FS_CRASH_CHECK", 0.0),
        ]);
        let g = assess(p, &Live::default());
        assert_eq!(step(&g, "frame").status, Status::Fail);
        assert!(step(&g, "radio").items.iter().any(|i| i.title.contains("isn't calibrated")));
        let fs = step(&g, "failsafes");
        assert_eq!(fs.status, Status::Fail);
        assert_eq!(fs.changes.iter().map(|c| c.name.as_str()).collect::<Vec<_>>(), ["FS_THR_ENABLE", "FS_CRASH_CHECK"]);
        assert_eq!(step(&g, "battery").status, Status::Fail);
        assert_eq!(step(&g, "sensors").status, Status::Fail);
    }
}
