//! Why a vehicle won't arm: ArduPilot's pre-arm and arm messages grouped
//! by cause with advice, the GPS state and setup, and how this vehicle is
//! armed (switch or sticks). Input is what the vehicle reported live plus its
//! parameters; Copter only.

use serde::Serialize;

use crate::diagnose::mode_name;
use crate::readiness::{ParamChange, Status};
use crate::setup::change;

/// What the vehicle reported while its pre-arm checks ran.
#[derive(Debug, Clone, Default)]
pub struct Snapshot {
    /// Status texts in the order received, without repeats.
    pub messages: Vec<String>,
    pub gps: Vec<Gps>,
    /// SYS_STATUS sensor bits: (present, enabled, healthy).
    pub sensors: Option<(u32, u32, u32)>,
    pub mode: Option<u32>,
    pub armed: bool,
    /// RC input channels 1-8 in µs (0 when not received).
    pub rc: Option<[u16; 8]>,
}

#[derive(Debug, Clone, Copy, Default)]
pub struct Gps {
    pub instance: u8,
    /// MAVLink GPS_FIX_TYPE: 0 no GPS, 1 no fix, 2 2D, 3 3D, 4+ better.
    pub fix_type: u8,
    pub satellites: Option<u8>,
    pub hdop: Option<f32>,
    /// Ground speed (m/s) and course over ground (degrees).
    pub speed: Option<f32>,
    pub course: Option<f32>,
    /// Latitude, longitude (degrees) and altitude (m).
    pub position: Option<(f64, f64, f32)>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Report {
    pub armed: bool,
    /// Nothing reported that blocks arming.
    pub ready: bool,
    pub mode: Option<String>,
    /// Most serious first.
    pub problems: Vec<Problem>,
    pub gps: Vec<GpsView>,
    /// How this vehicle is armed, with the current switch state.
    pub how_to_arm: Vec<String>,
    /// Every message the vehicle sent, as received.
    pub messages: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Problem {
    pub status: Status,
    pub area: &'static str,
    pub title: String,
    /// The vehicle's own messages behind this problem.
    pub messages: Vec<String>,
    pub advice: String,
    /// Parameter changes that fix (or work around) it.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub changes: Vec<ParamChange>,
}

#[derive(Debug, Clone, Serialize)]
pub struct GpsView {
    pub instance: u8,
    pub fix: String,
    pub fix_type: u8,
    pub satellites: Option<u8>,
    pub hdop: Option<f32>,
    pub speed: Option<f32>,
    /// Latitude, longitude (degrees) and altitude (m), for the pilot to
    /// check against where the vehicle really is.
    pub position: Option<(f64, f64, f32)>,
}

/// A disarmed vehicle on the ground doesn't move faster than someone
/// walking with it; a GPS that says so is being spoofed or is faulty.
const STILL_MAX_SPEED: f32 = 3.0;

/// Copter modes that need a position estimate (GPS) to arm in.
const POSITION_MODES: [u32; 14] = [3, 4, 5, 6, 7, 11, 16, 17, 18, 19, 21, 23, 24, 27];
/// Message ids of the sensors in SYS_STATUS, by bit.
/// Sensors (SYS_STATUS bits) that are used and not healthy, by name.
pub fn unhealthy_sensors(enabled: u32, healthy: u32) -> Vec<String> {
    SENSOR_NAMES.iter().filter(|(bit, _)| enabled & bit != 0 && healthy & bit == 0).map(|(_, id)| crate::t!(id)).collect()
}

const SENSOR_NAMES: [(u32, &str); 14] = [
    (1, "arming-sensor-gyro"),
    (1 << 1, "arming-sensor-accelerometer"),
    (1 << 2, "arming-sensor-compass"),
    (1 << 3, "arming-sensor-barometer"),
    (1 << 5, "arming-sensor-gps"),
    (1 << 15, "arming-sensor-motors"),
    (1 << 16, "arming-sensor-rc"),
    (1 << 17, "arming-sensor-gyro2"),
    (1 << 18, "arming-sensor-accel2"),
    (1 << 19, "arming-sensor-compass2"),
    (1 << 21, "arming-sensor-ahrs"),
    (1 << 24, "arming-sensor-logging"),
    (1 << 25, "arming-sensor-battery"),
    (1 << 26, "arming-sensor-proximity"),
];
const ARM_SWITCH_OPTIONS: [f64; 3] = [41.0, 153.0, 154.0];

/// Areas in the order they should be fixed: a bad compass can also upset
/// the attitude estimate, so it comes first.
const AREAS: [&str; 10] = ["Compass", "Attitude", "Radio", "Logging", "GPS", "Battery", "Safety switch", "Motors", "Throttle", "Other"];

pub fn assess(s: &Snapshot, param: impl Fn(&str) -> Option<f64>) -> Report {
    let mut problems: Vec<Problem> = Vec::new();

    // The vehicle's own reasons, grouped by area.
    let reasons: Vec<&str> = s.messages.iter().filter_map(|m| reason(m)).collect();
    for area in AREAS {
        let msgs: Vec<String> = latest_variants(reasons.iter().copied().filter(|r| area_of(r) == area));
        if msgs.is_empty() {
            continue;
        }
        problems.push(Problem {
            status: Status::Fail,
            area,
            title: title_for(area, &msgs),
            advice: advice_for(area, &msgs, &param),
            messages: msgs,
            changes: Vec::new(),
        });
    }

    let gps = s
        .gps
        .iter()
        .map(|g| GpsView {
            instance: g.instance,
            fix: fix_name(g.fix_type),
            fix_type: g.fix_type,
            satellites: g.satellites,
            hdop: g.hdop,
            speed: g.speed,
            position: g.position,
        })
        .collect();
    let mode_needs_gps = s.mode.is_some_and(|m| POSITION_MODES.contains(&m));
    if let Some(p) = gps_problem(s, &param, mode_needs_gps, problems.iter().any(|p| p.area == "GPS")) {
        match problems.iter_mut().find(|q| q.area == "GPS") {
            Some(q) => {
                q.title = p.title;
                q.advice = format!("{} {}", p.advice, q.advice);
            }
            None => problems.push(p),
        }
    }
    if let (Some(mode), true) = (s.mode, mode_needs_gps) {
        if !gps_good(s, &param) {
            problems.push(Problem {
                status: Status::Warn,
                area: "Mode",
                title: crate::t!("arming-arming-which-needs-gps", v1 = (mode_name(mode)).to_string()),
                messages: vec![],
                advice: crate::t!("arming-switch-stabilize-althold-arm"),
                changes: Vec::new(),
            });
        }
    }
    // A false GPS position also fails the compass check (it compares with
    // the field expected there) and tilts the EKF: explain that first.
    if let Some(p) = spoofing(s, &param) {
        for q in problems.iter_mut().filter(|q| q.area == "Compass" || q.area == "Attitude") {
            q.status = Status::Warn;
            q.advice = crate::t!("arming-most-likely-caused-false", v1 = (q.advice).to_string());
        }
        problems.insert(0, p);
    }
    problems.extend(rc_problems(s, &param));
    if let Some(p) = unhealthy(s) {
        problems.push(p);
    }
    problems.sort_by_key(|p| std::cmp::Reverse(rank(p.status)));

    let ready = !s.armed && !problems.iter().any(|p| p.status == Status::Fail);
    Report { armed: s.armed, ready, mode: s.mode.map(mode_name), problems, gps, how_to_arm: how_to_arm(s, &param), messages: s.messages.clone() }
}

fn rank(s: Status) -> u8 {
    match s {
        Status::Fail => 3,
        Status::Warn => 2,
        Status::Info => 1,
        Status::Pass => 0,
    }
}

/// The reason in a "PreArm: …" or "Arm: …" message.
fn reason(message: &str) -> Option<&str> {
    message.strip_prefix("PreArm: ").or_else(|| message.strip_prefix("Arm: ")).map(str::trim)
}

/// Keeps one message per kind, the latest: numbers in brackets change from
/// one report to the next ("xy diff:262>100", "xy diff:117>100").
fn latest_variants<'a>(reasons: impl Iterator<Item = &'a str>) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for r in reasons {
        let key = shape(r);
        match out.iter_mut().find(|o| shape(o) == key) {
            Some(o) => *o = r.to_owned(),
            None => out.push(r.to_owned()),
        }
    }
    out
}

fn shape(s: &str) -> String {
    s.chars().filter(|c| !c.is_ascii_digit() && *c != '.').collect::<String>().replace(" Wait or reboot", "")
}

fn area_of(reason: &str) -> &'static str {
    let r = reason.to_ascii_lowercase();
    let has = |words: &[&str]| words.iter().any(|w| r.contains(w));
    if has(&["mag field", "compass", "mag anomaly", "magnetometer"]) {
        "Compass"
    } else if has(&["ahrs", "dcm", "accels", "gyros", "ins:", "accel", "gyro", "imu"]) {
        "Attitude"
    } else if has(&["rc ", "rc:", "radio", "receiver", "throttle below failsafe"]) || r.starts_with("rc") {
        "Radio"
    } else if has(&["logging", "sd card", "log "]) {
        "Logging"
    } else if has(&["gps", "position", "hdop", "ekf", "fence", "home"]) {
        "GPS"
    } else if has(&["battery", "voltage", "batt"]) {
        "Battery"
    } else if has(&["safety"]) {
        "Safety switch"
    } else if has(&["motor", "frame", "servo", "esc"]) {
        "Motors"
    } else if has(&["throttle"]) {
        "Throttle"
    } else {
        "Other"
    }
}

fn title_for(area: &str, msgs: &[String]) -> String {
    let any = |w: &str| msgs.iter().any(|m| m.to_ascii_lowercase().contains(w));
    match area {
        "Compass" => crate::t!("arming-compass-reading-doesn-t"),
        "Attitude" if any("inconsistent") && any("dcm") => crate::t!("arming-two-attitude-estimates-disagree"),
        "Attitude" => crate::t!("arming-accelerometer-gyro-check-failed"),
        "Radio" if any("not found") => crate::t!("arming-no-rc-receiver-signal"),
        "Radio" if any("calibrating") => crate::t!("arming-flight-controller-thinks-radio"),
        "Radio" => crate::t!("arming-radio-check-failed"),
        "Logging" => crate::t!("arming-logging-sd-card-failed"),
        "GPS" => crate::t!("arming-no-usable-gps-position"),
        "Battery" => crate::t!("arming-battery-check-failed"),
        "Safety switch" => crate::t!("arming-safety-switch-4"),
        "Motors" => crate::t!("arming-motor-frame-setup-check"),
        "Throttle" => crate::t!("arming-throttle-check-failed"),
        _ => msgs.first().cloned().unwrap_or_default(),
    }
}

fn advice_for(area: &str, msgs: &[String], param: &impl Fn(&str) -> Option<f64>) -> String {
    let any = |w: &str| msgs.iter().any(|m| m.to_ascii_lowercase().contains(w));
    match area {
        "Compass" => {
            let orient = param("COMPASS_ORIENT").map_or(String::new(), |o| {
                if o == 0.0 {
                    crate::t!("arming-compass-orient-so-gps")
                } else {
                    crate::t!("arming-compass-orient-check-matches", o = o.to_string())
                }
            });
            format!(
                "Move away from metal, cars, laptops and phones and check again. If it still fails, calibrate the \
                 compass outdoors with the battery mounted as it flies (ArduTune's Compass and GPS page), then reboot.{orient} If a good calibration \
                 still fails, the compass is too close to power wiring: raise or move it."
            )
        }
        "Attitude" if any("dcm") || any("ahrs") => crate::t!("arming-reboot-vehicle-level-still"),
        "Attitude" => crate::t!("arming-calibrate-accelerometers-vehicle-level"),
        "Radio" if any("not found") => crate::t!("arming-power-receiver-many-boards"),
        "Radio" if any("calibrating") => crate::t!("arming-close-any-ground-station"),
        "Radio" => crate::t!("arming-calibrate-radio-ground-station"),
        "Logging" => crate::t!("arming-insert-sd-card-formatted"),
        "GPS" => "".to_owned(),
        "Battery" => crate::t!("arming-connect-flight-battery-if"),
        "Safety switch" => crate::t!("arming-press-safety-switch-gps"),
        "Motors" => crate::t!("arming-check-frame-class-frame"),
        "Throttle" => crate::t!("arming-put-throttle-stick-all"),
        _ => crate::t!("arming-see-ardupilot-s-pre"),
    }
}

fn fix_name(fix: u8) -> String {
    crate::gps::fix_label(fix)
}

fn gps_type(param: &impl Fn(&str) -> Option<f64>) -> Option<f64> {
    param("GPS1_TYPE").or_else(|| param("GPS_TYPE"))
}

fn gps_good(s: &Snapshot, param: &impl Fn(&str) -> Option<f64>) -> bool {
    let hdop_good = param("GPS_HDOP_GOOD").unwrap_or(140.0) / 100.0;
    s.gps.iter().any(|g| g.fix_type >= 3 && g.hdop.is_none_or(|h| f64::from(h) <= hdop_good))
}

/// Serial ports set to GPS, as "SERIAL4 (230400 baud)".
fn gps_ports(param: &impl Fn(&str) -> Option<f64>) -> Vec<String> {
    (0..10)
        .filter(|n| param(&format!("SERIAL{n}_PROTOCOL")) == Some(5.0))
        .map(|n| match param(&format!("SERIAL{n}_BAUD")) {
            Some(b) => crate::t!("arming-serial-baud", n = n.to_string(), v1 = (baud(b)).to_string()),
            None => format!("SERIAL{n}"),
        })
        .collect()
}

fn baud(code: f64) -> String {
    match code as i64 {
        1 => "1200".to_owned(),
        2 => "2400".to_owned(),
        4 => "4800".to_owned(),
        9 => "9600".to_owned(),
        19 => "19200".to_owned(),
        38 => "38400".to_owned(),
        57 => "57600".to_owned(),
        111 => "111100".to_owned(),
        115 => "115200".to_owned(),
        230 => "230400".to_owned(),
        256 => "256000".to_owned(),
        460 => "460800".to_owned(),
        500 => "500000".to_owned(),
        921 => "921600".to_owned(),
        1500 => "1500000".to_owned(),
        c => c.to_string(),
    }
}

/// A GPS that reports movement while the vehicle stands disarmed: spoofed
/// (fake satellite signals, which also give a false position) or faulty.
fn spoofing(s: &Snapshot, param: &impl Fn(&str) -> Option<f64>) -> Option<Problem> {
    if s.armed {
        return None;
    }
    let g = s.gps.iter().filter(|g| g.fix_type >= 3).find(|g| g.speed.is_some_and(|v| v > STILL_MAX_SPEED))?;
    let speed = g.speed.unwrap_or(0.0);
    let heading = g.course.map_or(String::new(), |c| crate::t!("arming-towards", c = crate::i18n::num(f64::from(c), 0)));
    let at = g.position.map_or(String::new(), |(lat, lon, alt)| {
        crate::t!("arming-puts-m-altitude", lat = format!("{lat:.5}"), lon = format!("{lon:.5}"), alt = crate::i18n::num(f64::from(alt), 0))
    });
    let glitch: Vec<String> = s.messages.iter().filter(|m| m.contains("GPS Glitch") || m.contains("EKF variance")).cloned().collect();
    Some(Problem {
        status: Status::Fail,
        area: "GPS",
        title: crate::t!("arming-gps-says-vehicle-moving", speed = crate::i18n::num(f64::from(speed), 0)),
        messages: glitch,
        advice: format!(
            "The GPS reports {speed:.1} m/s{heading}{at}. If that isn't where the vehicle is, the receiver is getting \
             fake satellite signals (GPS spoofing); a faulty receiver can do the same. The attitude estimate (EKF) tilts \
             itself to explain the false speed, and ArduPilot stabilises with that estimate in every mode, Stabilize \
             included: don't fly like this, and don't turn arming checks off. Compare with a phone's GPS, or try \
             outdoors somewhere else. To fly here, turn the GPS off with the changes below, reboot, and fly \
             Stabilize or AltHold only (position modes, return home and missions need GPS). Or put the GPS on a \
             switch (RCn_OPTION = 65: high turns it off) to choose before each flight: set it before powering up, \
             because a false position seen at start-up stays until the next reboot."
        ),
        changes: spoofing_changes(param),
    })
}

/// Turning the GPS off, and failsafes that land instead of flying to a
/// home position that would be false.
pub(crate) fn spoofing_changes(param: &impl Fn(&str) -> Option<f64>) -> Vec<ParamChange> {
    let p: crate::setup::Param = param;
    let mut out = Vec::new();
    // GPS_TYPE before ArduPilot 4.6.
    let gps = if param("GPS1_TYPE").is_some() { "GPS1_TYPE" } else { "GPS_TYPE" };
    out.extend(change(p, gps, 0.0, crate::t!("arming-turn-gps-off-ekf")));
    // 1 RTL, 4 SmartRTL or RTL, 5 SmartRTL or land, 6 DO_LAND_START or RTL.
    if param("FS_THR_ENABLE").is_some_and(|v| [1.0, 4.0, 5.0, 6.0].contains(&v)) {
        out.extend(change(p, "FS_THR_ENABLE", 3.0, crate::t!("arming-land-when-radio-link")));
    }
    // 2 RTL, 3 SmartRTL or RTL, 4 SmartRTL or land, 6 DO_LAND_START or RTL.
    for (name, what) in [("BATT_FS_LOW_ACT", "setup-level-low"), ("BATT_FS_CRT_ACT", "setup-level-critical")] {
        if param(name).is_some_and(|v| [2.0, 3.0, 4.0, 6.0].contains(&v)) {
            out.extend(change(p, name, 1.0, crate::t!("arming-land-battery-return-home", what = crate::t!(what))));
        }
    }
    out
}

/// GPS problems from its live state and setup. `blocking` is set when the
/// vehicle's own messages complain about GPS or position.
fn gps_problem(s: &Snapshot, param: &impl Fn(&str) -> Option<f64>, mode_needs_gps: bool, blocking: bool) -> Option<Problem> {
    let kind = gps_type(param);
    let needed = mode_needs_gps || blocking;
    let status = if needed { Status::Fail } else { Status::Warn };
    let problem = |status, title: String, advice: String| Some(Problem { status, area: "GPS", title, messages: vec![], advice, changes: Vec::new() });

    if kind == Some(0.0) {
        return problem(if needed { Status::Fail } else { Status::Info }, crate::t!("arming-gps-turned-off-gps"), crate::t!("arming-set-gps-type-gps"));
    }
    // DroneCAN, MAVLink, MSP and external AHRS GPS don't use a GPS serial port.
    let serial_gps = kind.is_none_or(|t| ![9.0, 14.0, 19.0, 21.0, 22.0, 23.0].contains(&t));
    let ports = gps_ports(param);
    if serial_gps && ports.is_empty() {
        return problem(status, crate::t!("arming-no-serial-port-set"), crate::t!("arming-find-which-serialn-your"));
    }
    let gps = s.gps.iter().find(|g| g.instance == 0);
    // Fix type 0 (or no GPS message at all) means no GPS is talking.
    let detected = gps.is_some_and(|g| g.fix_type >= 1);
    let on = if ports.is_empty() { String::new() } else { crate::t!("arming-on-ports", ports = ports.join(", ")) };
    if !detected {
        let advice = if kind == Some(9.0) {
            crate::t!("arming-check-can-wiring-can")
        } else {
            format!(
                "Check, in this order: the GPS has power (LED on; many boards power it only from the battery); its TX \
                 goes to the flight controller's RX and RX to TX; it is wired to the port set up for GPS{on}. With \
                 GPS1_TYPE = 1 the baud rate is found automatically."
            )
        };
        return problem(status, crate::t!("arming-no-gps-detected", on = on.to_string()), advice);
    }
    let g = gps.expect("detected");
    let sats = g.satellites.unwrap_or(0);
    let interference = crate::t!("arming-common-causes-indoors-under");
    match g.fix_type {
        1 if sats == 0 => {
            problem(status, crate::t!("arming-gps-connected-but-sees"), crate::t!("arming-go-outside-clear-view", interference = interference.to_string()))
        }
        1 => problem(
            status,
            crate::t!("arming-gps-sees-satellite-but", sats = sats),
            crate::t!("arming-wait-clear-view-sky", interference = interference.to_string()),
        ),
        2 => problem(status, crate::t!("arming-only-d-fix"), crate::t!("arming-d-fix-needs-more", interference = interference.to_string())),
        _ if !gps_good(s, param) => problem(
            status,
            crate::t!("arming-fix-accurate-enough-yet", v1 = crate::i18n::num(f64::from(g.hdop.unwrap_or(99.0)), 1)),
            crate::t!("arming-ardupilot-wants-hdop-below", v1 = crate::i18n::num(param("GPS_HDOP_GOOD").unwrap_or(140.0) / 100.0, 1)),
        ),
        _ if blocking => problem(Status::Fail, crate::t!("arming-gps-has-fix-but"), crate::t!("arming-wait-minute-ekf-settle")),
        _ => None,
    }
}

fn rc_problems(s: &Snapshot, param: &impl Fn(&str) -> Option<f64>) -> Vec<Problem> {
    let Some(rc) = s.rc else { return vec![] };
    let mut out = Vec::new();
    let thr_ch = param("RCMAP_THROTTLE").unwrap_or(3.0) as usize;
    let Some(&thr) = rc.get(thr_ch.wrapping_sub(1)) else { return out };
    if thr == 0 {
        return out;
    }
    let thr = f64::from(thr);
    let min = param(&format!("RC{thr_ch}_MIN")).unwrap_or(1000.0);
    if param("FS_THR_ENABLE").unwrap_or(0.0) > 0.0 && param("FS_THR_VALUE").is_some_and(|fs| thr < fs) {
        out.push(Problem {
            status: Status::Fail,
            area: "Radio",
            title: crate::t!("arming-throttle-input-s-below", thr = crate::i18n::num(thr, 0)),
            messages: vec![],
            advice: crate::t!("arming-recalibrate-radio-lower-fs"),
            changes: Vec::new(),
        });
    } else if thr > min + 50.0 {
        out.push(Problem {
            status: Status::Warn,
            area: "Throttle",
            title: crate::t!("arming-throttle-isn-t-bottom", thr = crate::i18n::num(thr, 0), min = crate::i18n::num(min, 0)),
            messages: vec![],
            advice: crate::t!("arming-put-throttle-stick-all-2"),
            changes: Vec::new(),
        });
    }
    out
}

/// Sensors the vehicle uses that it reports as unhealthy.
fn unhealthy(s: &Snapshot) -> Option<Problem> {
    let (_, enabled, healthy) = s.sensors?;
    let bad: Vec<String> = unhealthy_sensors(enabled, healthy);
    if bad.is_empty() {
        return None;
    }
    Some(Problem {
        status: Status::Info,
        area: "Sensors",
        title: crate::t!("arming-reported-unhealthy", v1 = (bad.join(", ")).to_string()),
        messages: vec![],
        advice: crate::t!("arming-these-usually-match-problems"),
        changes: Vec::new(),
    })
}

fn how_to_arm(s: &Snapshot, param: &impl Fn(&str) -> Option<f64>) -> Vec<String> {
    let mut out = Vec::new();
    for ch in 1..=16 {
        let Some(opt) = param(&format!("RC{ch}_OPTION")) else { continue };
        if !ARM_SWITCH_OPTIONS.contains(&opt) {
            continue;
        }
        let now = s.rc.and_then(|rc| rc.get(ch - 1).copied()).filter(|v| *v > 0);
        let position = match now {
            Some(v) if v > 1800 => crate::t!("arming-now-switch-off-again"),
            Some(v) if v < 1200 => crate::t!("arming-off-now"),
            _ => String::new(),
        };
        out.push(crate::t!("arming-arm-switch-channel-flip", ch = ch.to_string(), position = position.to_string()));
    }
    match param("ARMING_RUDDER").unwrap_or(2.0) as i64 {
        1 => out.push(crate::t!("arming-sticks-throttle-down-yaw")),
        2 => out.push(crate::t!("arming-sticks-throttle-down-yaw-2")),
        _ => {}
    }
    if out.is_empty() {
        out.push(crate::t!("arming-no-arm-switch-stick"));
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn params(list: &[(&str, f64)]) -> impl Fn(&str) -> Option<f64> {
        let map: HashMap<String, f64> = list.iter().map(|(k, v)| ((*k).to_owned(), *v)).collect();
        move |n| map.get(n).copied()
    }

    /// The KakuteH7 from 2026-11-11: GPS indoors, then outside.
    fn kakute() -> Vec<(&'static str, f64)> {
        vec![
            ("GPS1_TYPE", 1.0),
            ("GPS_HDOP_GOOD", 140.0),
            ("SERIAL4_PROTOCOL", 5.0),
            ("SERIAL4_BAUD", 230.0),
            ("SERIAL6_PROTOCOL", 23.0),
            ("RC5_OPTION", 153.0),
            ("ARMING_RUDDER", 2.0),
            ("RCMAP_THROTTLE", 3.0),
            ("RC3_MIN", 988.0),
            ("FS_THR_ENABLE", 1.0),
            ("BATT_FS_LOW_ACT", 2.0),
            ("BATT_FS_CRT_ACT", 1.0),
            ("FS_THR_VALUE", 975.0),
            ("COMPASS_ORIENT", 0.0),
        ]
    }

    #[test]
    fn groups_arm_failures_by_cause_compass_first() {
        let s = Snapshot {
            messages: [
                "PreArm: Check mag field (xy diff:262>100)",
                "PreArm: AHRS: DCM Roll/Pitch inconsistent 20 deg. Wait or reboot",
                "PreArm: Logging failed",
                "PreArm: RC calibrating",
                "Arm: Check mag field (xy diff:117>100)",
            ]
            .map(str::to_owned)
            .to_vec(),
            gps: vec![Gps { instance: 0, fix_type: 3, satellites: Some(26), hdop: Some(0.55), ..Default::default() }],
            mode: Some(0),
            rc: Some([1501, 1500, 988, 1499, 999, 999, 999, 999]),
            ..Default::default()
        };
        let r = assess(&s, params(&kakute()));
        assert!(!r.ready);
        let areas: Vec<&str> = r.problems.iter().map(|p| p.area).collect();
        assert_eq!(areas, ["Compass", "Attitude", "Radio", "Logging"]);
        assert_eq!(r.problems[0].messages, ["Check mag field (xy diff:117>100)"], "latest reading kept");
        assert!(r.problems[2].title.contains("radio calibration"));
        assert_eq!(r.mode.as_deref(), Some("Stabilize"));
        assert!(r.how_to_arm[0].starts_with("Arm switch on channel 5"));
        assert!(r.how_to_arm[0].contains("off now"));
    }

    #[test]
    fn spoofed_gps_explains_compass_and_attitude_failures() {
        // The KakuteH7 on 2026-11-12: 56 m/s while on the floor, "in" Lima.
        let s = Snapshot {
            messages: [
                "PreArm: Check mag field (xy diff:176>100)",
                "PreArm: AHRS: DCM Roll/Pitch inconsistent 19 deg. Wait or reboot",
                "GPS Glitch or Compass error",
            ]
            .map(str::to_owned)
            .to_vec(),
            gps: vec![Gps {
                instance: 0,
                fix_type: 3,
                satellites: Some(26),
                hdop: Some(0.59),
                speed: Some(55.99),
                course: Some(7.0),
                position: Some((-12.03831, -77.05871, 985.0)),
            }],
            mode: Some(0),
            ..Default::default()
        };
        let r = assess(&s, params(&kakute()));
        assert!(!r.ready);
        let first = &r.problems[0];
        assert_eq!(first.area, "GPS");
        assert!(first.title.contains("56 m/s"), "{}", first.title);
        assert!(first.advice.contains("-12.03831, -77.05871"));
        assert_eq!(first.messages, ["GPS Glitch or Compass error"]);
        let compass = r.problems.iter().find(|p| p.area == "Compass").unwrap();
        assert_eq!(compass.status, Status::Warn);
        assert!(compass.advice.starts_with("Most likely caused by the false GPS"));
        assert!(!compass.advice.contains("  "), "{}", compass.advice);
        assert_eq!(r.gps[0].speed, Some(55.99));
        let changes: Vec<(&str, f64)> = first.changes.iter().map(|c| (c.name.as_str(), c.value)).collect();
        assert_eq!(changes, [("GPS1_TYPE", 0.0), ("FS_THR_ENABLE", 3.0), ("BATT_FS_LOW_ACT", 1.0)]);

        // Walking with it, or armed and flying, is not spoofing.
        let mut walking = s.clone();
        walking.gps[0].speed = Some(1.4);
        assert!(assess(&walking, params(&kakute())).problems[0].area != "GPS");
        let flying = Snapshot { armed: true, ..s.clone() };
        assert!(!assess(&flying, params(&kakute())).problems.iter().any(|p| p.title.contains("spoofed")));
    }

    #[test]
    fn explains_a_gps_without_satellites() {
        let s = Snapshot {
            gps: vec![Gps { instance: 0, fix_type: 1, satellites: Some(0), hdop: Some(99.99), ..Default::default() }],
            mode: Some(5),
            ..Default::default()
        };
        let r = assess(&s, params(&kakute()));
        let gps = r.problems.iter().find(|p| p.area == "GPS").unwrap();
        assert_eq!(gps.status, Status::Fail, "Loiter needs GPS");
        assert!(gps.title.contains("no satellites"));
        assert!(r.problems.iter().any(|p| p.area == "Mode" && p.title.contains("Loiter")));

        // In Stabilize the same GPS state doesn't block arming.
        let r = assess(&Snapshot { mode: Some(0), ..s.clone() }, params(&kakute()));
        assert!(r.ready);
        assert_eq!(r.problems.iter().find(|p| p.area == "GPS").unwrap().status, Status::Warn);
    }

    #[test]
    fn finds_gps_setup_problems() {
        let missing = Snapshot { gps: vec![Gps { instance: 0, fix_type: 0, ..Default::default() }], mode: Some(5), ..Default::default() };
        let r = assess(&missing, params(&kakute()));
        assert!(r.problems[0].title.contains("No GPS detected on SERIAL4 (230400 baud)"), "{:?}", r.problems[0]);

        let mut p = kakute();
        p.retain(|(n, _)| *n != "SERIAL4_PROTOCOL");
        let r = assess(&missing, params(&p));
        assert!(r.problems[0].title.contains("No serial port"));

        let r = assess(&missing, params(&[("GPS1_TYPE", 0.0)]));
        assert!(r.problems[0].title.contains("turned off"));
    }

    #[test]
    fn ready_with_a_good_fix_and_no_messages() {
        let s = Snapshot {
            gps: vec![Gps { instance: 0, fix_type: 3, satellites: Some(29), hdop: Some(0.57), ..Default::default() }],
            mode: Some(0),
            rc: Some([1500, 1500, 988, 1500, 1900, 999, 999, 999]),
            ..Default::default()
        };
        let r = assess(&s, params(&kakute()));
        assert!(r.ready);
        assert!(r.problems.is_empty(), "{:?}", r.problems);
        assert!(r.how_to_arm[0].contains("switch it off and on again"));
    }

    #[test]
    fn throttle_checks() {
        let base = Snapshot { mode: Some(0), ..Default::default() };
        let raised = Snapshot { rc: Some([1500, 1500, 1300, 1500, 0, 0, 0, 0]), ..base.clone() };
        assert!(assess(&raised, params(&kakute())).problems.iter().any(|p| p.area == "Throttle"));
        let low = Snapshot { rc: Some([1500, 1500, 950, 1500, 0, 0, 0, 0]), ..base };
        let r = assess(&low, params(&kakute()));
        assert!(r.problems.iter().any(|p| p.title.contains("below the failsafe")));
        assert!(!r.ready);
    }
}
