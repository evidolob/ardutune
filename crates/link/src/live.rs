//! What the vehicle reports right now: the newest copy of each message it
//! streams and the texts it sent, gathered from everything the link reads,
//! whichever page asked. Can be read while a long task holds the link.

use std::collections::{BTreeMap, HashMap, VecDeque};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Duration;

use mavlink::dialects::ardupilotmega::MavMessage;
use mavlink::{MavHeader, MavlinkVersion, Message};
use serde::Serialize;

use crate::Instant;

/// How much the vehicle is asked to stream.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Level {
    /// The status bar: a few messages, once a second.
    Bar,
    /// Also the attitude, fast enough to look alive.
    Attitude,
    /// Everything the status page shows.
    Full,
}

impl Level {
    pub fn from_name(name: &str) -> Self {
        match name {
            "full" => Level::Full,
            "attitude" => Level::Attitude,
            _ => Level::Bar,
        }
    }
}

/// SYS_STATUS, GPS_RAW_INT, RC_CHANNELS, BATTERY_STATUS, EKF_STATUS_REPORT.
const BAR: [u32; 5] = [1, 24, 65, 147, 193];
const ATTITUDE: u32 = 30;
/// SYSTEM_TIME, RAW_IMU, SCALED_PRESSURE, GLOBAL_POSITION_INT,
/// SERVO_OUTPUT_RAW, VFR_HUD, GPS2_RAW, POWER_STATUS, MEMINFO, AHRS2,
/// VIBRATION, HOME_POSITION, MCU_STATUS, ESC_TELEMETRY_1_TO_4, _5_TO_8.
const REST: [u32; 15] = [2, 27, 29, 33, 36, 74, 124, 125, 152, 178, 241, 242, 11039, 11030, 11031];

/// (message, interval in µs) to ask for when going from one level to
/// another; 0 gives a message its own rate back.
pub(crate) fn intervals(from: Option<Level>, to: Level) -> Vec<(u32, f32)> {
    let mut out: Vec<(u32, f32)> = BAR.iter().map(|id| (*id, if to == Level::Full { 500_000.0 } else { 1_000_000.0 })).collect();
    if to != Level::Bar {
        out.push((ATTITUDE, 100_000.0));
    } else if from.is_some() {
        out.push((ATTITUDE, 0.0));
    }
    if to == Level::Full {
        out.extend(REST.iter().map(|id| (*id, 500_000.0)));
    } else if from == Some(Level::Full) {
        out.extend(REST.iter().map(|id| (*id, 0.0)));
    }
    out
}

/// Older values aren't "now" any more.
const FRESH: Duration = Duration::from_secs(5);
const TEXTS: usize = 300;
/// Texts are numbered across connections, so a reader can ask for the new ones.
static TEXT_NUMBER: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, Clone)]
struct Text {
    n: u64,
    at: Instant,
    severity: u8,
    text: String,
    /// The last piece was full: the next one continues it.
    open: bool,
}

#[derive(Debug, Default)]
pub struct Live {
    /// By message ID and instance (batteries).
    latest: BTreeMap<(u32, u8), (Instant, MavMessage)>,
    texts: VecDeque<Text>,
    traffic: Traffic,
}

/// What arrives from the vehicle, and what got lost on the way.
#[derive(Debug, Default)]
struct Traffic {
    /// When this measurement began and the bytes since; then the rate of the last one.
    since: Option<Instant>,
    bytes: usize,
    rate: Option<f64>,
    /// The last sequence number of each component.
    seen: HashMap<u8, u8>,
    lost: u32,
}

/// Bytes of a MAVLink 2 frame around its payload.
const FRAME: usize = 12;
const RATE_OVER: Duration = Duration::from_secs(2);

impl Traffic {
    fn count(&mut self, component: u8, sequence: u8, bytes: usize) {
        let since = *self.since.get_or_insert_with(Instant::now);
        self.bytes += bytes;
        if since.elapsed() >= RATE_OVER {
            self.rate = Some(self.bytes as f64 / since.elapsed().as_secs_f64());
            (self.since, self.bytes) = (Some(Instant::now()), 0);
        }
        if let Some(last) = self.seen.insert(component, sequence) {
            let gap = sequence.wrapping_sub(last).wrapping_sub(1);
            // A big jump is a restart or a late message, not a loss.
            if gap < 64 {
                self.lost += u32::from(gap);
            }
        }
    }

    /// Bytes per second; nothing arriving for a while is 0.
    fn rate(&self) -> Option<f64> {
        let quiet = self.since.is_some_and(|t| t.elapsed() > FRESH) && self.bytes == 0;
        if quiet {
            Some(0.0)
        } else {
            self.rate
        }
    }
}

/// A sensor of the header's row: "ok", "bad", or "off" when there is none or
/// it isn't used.
#[derive(Debug, Clone, Serialize)]
pub struct Sensor {
    pub id: &'static str,
    pub state: &'static str,
}

/// SYS_STATUS bits; the second gyro, accelerometer and compass count too.
const SENSORS: [(&str, u32); 7] =
    [("gyro", 1 | 1 << 17), ("accel", 1 << 1 | 1 << 18), ("mag", 1 << 2 | 1 << 19), ("baro", 1 << 3), ("gps", 1 << 5), ("rx", 1 << 16), ("sd", 1 << 24)];

fn sensors(present: u32, enabled: u32, health: u32) -> Vec<Sensor> {
    SENSORS
        .iter()
        .map(|(id, bits)| {
            let used = present & enabled & bits;
            let state = if used == 0 {
                "off"
            } else if used & !health != 0 {
                "bad"
            } else {
                "ok"
            };
            Sensor { id, state }
        })
        .collect()
}

/// One value of the status page. `id` names it in the UI's catalogs.
#[derive(Debug, Clone, Serialize)]
pub struct Value {
    pub group: &'static str,
    pub id: &'static str,
    /// Which motor, channel or GPS, where there are several (1-based).
    pub index: Option<u8>,
    pub value: f64,
    pub unit: &'static str,
    pub decimals: u8,
    /// Where it comes from, in ArduPilot's names.
    pub field: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct StatusText {
    pub n: u64,
    pub age_s: f64,
    /// MAVLink's: 0-3 errors, 4 warning, 5 and up information.
    pub severity: u8,
    pub text: String,
}

/// A message as it came, field by field.
#[derive(Debug, Clone, Serialize)]
pub struct Raw {
    pub name: String,
    pub age_s: f64,
    pub fields: Vec<(String, String)>,
}

/// What the status bar and the horizon show; `None` when not reported lately.
#[derive(Debug, Clone, Default, Serialize)]
pub struct Status {
    pub armed: bool,
    pub mode: Option<String>,
    pub volts: Option<f64>,
    pub amps: Option<f64>,
    pub remaining_pct: Option<i8>,
    pub gps_fix: Option<u8>,
    pub gps_label: Option<String>,
    pub satellites: Option<u8>,
    pub rssi_pct: Option<u8>,
    /// The largest EKF innovation ratio: above 0.8 is poor, above 1 rejected.
    pub ekf_worst: Option<f64>,
    /// Whether the pre-arm checks pass, when the firmware reports it.
    pub ready: Option<bool>,
    /// Sensors that are used and not healthy.
    pub unhealthy: Vec<String>,
    /// The header's row; empty until reported.
    pub sensors: Vec<Sensor>,
    /// Bytes per second from the vehicle, and messages lost since connecting.
    pub traffic: Option<f64>,
    pub lost: u32,
    pub load_pct: Option<f64>,
    /// Degrees; yaw 0-360.
    pub roll: Option<f64>,
    pub pitch: Option<f64>,
    pub yaw: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct View {
    pub status: Status,
    pub texts: Vec<StatusText>,
    pub values: Vec<Value>,
    pub raw: Vec<Raw>,
}

const PREARM_CHECK: u32 = 1 << 28;

impl Live {
    /// Counts a message towards the link's traffic, whatever it is.
    pub(crate) fn count(&mut self, header: &MavHeader, msg: &MavMessage) {
        let mut payload = [0u8; 280];
        let bytes = msg.ser(MavlinkVersion::V2, &mut payload);
        self.traffic.count(header.component_id, header.sequence, bytes + FRAME);
    }

    pub(crate) fn take(&mut self, msg: &MavMessage) {
        let instance = match msg {
            // Bulk transfers, not status.
            MavMessage::PARAM_VALUE(_)
            | MavMessage::LOG_DATA(_)
            | MavMessage::LOG_ENTRY(_)
            | MavMessage::FILE_TRANSFER_PROTOCOL(_)
            | MavMessage::COMMAND_ACK(_) => return,
            MavMessage::STATUSTEXT(t) => return self.text(t.severity as u8, t.text.to_str().unwrap_or_default()),
            MavMessage::HEARTBEAT(hb) if hb.autopilot == mavlink::dialects::ardupilotmega::MavAutopilot::MAV_AUTOPILOT_INVALID => return,
            MavMessage::BATTERY_STATUS(b) => b.id,
            _ => 0,
        };
        self.latest.insert((msg.message_id(), instance), (Instant::now(), msg.clone()));
    }

    fn text(&mut self, severity: u8, piece: &str) {
        let open = piece.len() >= crate::STATUSTEXT_LEN;
        if let Some(last) = self.texts.back_mut().filter(|t| t.open && t.severity == severity && t.at.elapsed() < Duration::from_secs(1)) {
            last.text.push_str(piece);
            last.open = open;
            return;
        }
        let n = TEXT_NUMBER.fetch_add(1, Ordering::Relaxed) + 1;
        self.texts.push_back(Text { n, at: Instant::now(), severity, text: piece.to_owned(), open });
        if self.texts.len() > TEXTS {
            self.texts.pop_front();
        }
    }

    fn fresh(&self) -> impl Iterator<Item = &MavMessage> {
        self.latest.values().filter(|(at, _)| at.elapsed() < FRESH).map(|(_, m)| m)
    }

    pub fn status(&self) -> Status {
        let mut s = Status { traffic: self.traffic.rate(), lost: self.traffic.lost, ..Default::default() };
        for msg in self.fresh() {
            match msg {
                MavMessage::HEARTBEAT(hb) => {
                    s.armed = hb.base_mode.contains(mavlink::dialects::ardupilotmega::MavModeFlag::MAV_MODE_FLAG_SAFETY_ARMED);
                    s.mode = Some(ardutune_core::diagnose::mode_name(hb.custom_mode));
                }
                MavMessage::SYS_STATUS(x) => {
                    s.volts = s.volts.or((x.voltage_battery != u16::MAX).then_some(f64::from(x.voltage_battery) / 1000.0));
                    s.amps = s.amps.or((x.current_battery >= 0).then_some(f64::from(x.current_battery) / 100.0));
                    s.remaining_pct = s.remaining_pct.or((x.battery_remaining >= 0).then_some(x.battery_remaining));
                    s.load_pct = Some(f64::from(x.load) / 10.0);
                    let (present, enabled, health) =
                        (x.onboard_control_sensors_present.bits(), x.onboard_control_sensors_enabled.bits(), x.onboard_control_sensors_health.bits());
                    s.sensors = sensors(present, enabled, health);
                    s.unhealthy = ardutune_core::arming::unhealthy_sensors(enabled, health);
                    s.ready = (present & enabled & PREARM_CHECK != 0).then_some(health & PREARM_CHECK != 0);
                }
                MavMessage::BATTERY_STATUS(b) if b.id == 0 => {
                    let mv = pack_mv(&b.voltages);
                    s.volts = (mv > 0.0).then_some(mv / 1000.0).or(s.volts);
                    s.amps = (b.current_battery >= 0).then_some(f64::from(b.current_battery) / 100.0).or(s.amps);
                    s.remaining_pct = (b.battery_remaining >= 0).then_some(b.battery_remaining).or(s.remaining_pct);
                }
                MavMessage::GPS_RAW_INT(g) => {
                    s.gps_fix = Some(g.fix_type as u8);
                    s.gps_label = Some(ardutune_core::gps::fix_label(g.fix_type as u8));
                    s.satellites = (g.satellites_visible != u8::MAX).then_some(g.satellites_visible);
                }
                MavMessage::RC_CHANNELS(r) => s.rssi_pct = (r.rssi != u8::MAX).then_some(((u32::from(r.rssi) * 100 + 127) / 254) as u8),
                MavMessage::EKF_STATUS_REPORT(e) => {
                    s.ekf_worst = Some(f64::from(e.velocity_variance.max(e.pos_horiz_variance).max(e.pos_vert_variance).max(e.compass_variance)));
                }
                MavMessage::ATTITUDE(a) => {
                    s.roll = Some(f64::from(a.roll).to_degrees());
                    s.pitch = Some(f64::from(a.pitch).to_degrees());
                    s.yaw = Some(f64::from(a.yaw).to_degrees().rem_euclid(360.0));
                }
                _ => {}
            }
        }
        s
    }

    /// The status, texts numbered above `since` and, when `full`, every value.
    pub fn view(&self, since: u64, full: bool, cells: Option<u32>) -> View {
        View {
            status: self.status(),
            texts: self
                .texts
                .iter()
                // A text still arriving waits for its next piece.
                .filter(|t| t.n > since && !(t.open && t.at.elapsed() < Duration::from_secs(1)))
                .map(|t| StatusText { n: t.n, age_s: t.at.elapsed().as_secs_f64(), severity: t.severity, text: t.text.clone() })
                .collect(),
            values: if full { self.values(cells) } else { Vec::new() },
            raw: if full { self.latest.values().map(|(at, m)| raw(at.elapsed(), m)).collect() } else { Vec::new() },
        }
    }

    fn values(&self, cells: Option<u32>) -> Vec<Value> {
        let mut out = Vec::new();
        let mut position = None;
        let mut home = None;
        for msg in self.fresh() {
            let name = msg.message_name();
            let mut add = |group, id, index: Option<u8>, value: f64, unit, decimals, field: &str| {
                out.push(Value { group, id, index, value, unit, decimals, field: format!("{name}.{field}") });
            };
            match msg {
                MavMessage::ATTITUDE(a) => {
                    let deg = |v: f32| f64::from(v).to_degrees();
                    add("attitude", "roll", None, deg(a.roll), "deg", 1, "roll");
                    add("attitude", "pitch", None, deg(a.pitch), "deg", 1, "pitch");
                    add("attitude", "yaw", None, deg(a.yaw).rem_euclid(360.0), "deg", 1, "yaw");
                    add("attitude", "roll-rate", None, deg(a.rollspeed), "degs", 1, "rollspeed");
                    add("attitude", "pitch-rate", None, deg(a.pitchspeed), "degs", 1, "pitchspeed");
                    add("attitude", "yaw-rate", None, deg(a.yawspeed), "degs", 1, "yawspeed");
                }
                MavMessage::VFR_HUD(v) => {
                    add("position", "ground-speed", None, v.groundspeed.into(), "ms", 1, "groundspeed");
                    add("position", "climb", None, v.climb.into(), "ms", 1, "climb");
                    add("outputs", "throttle", None, v.throttle.into(), "pct", 0, "throttle");
                }
                MavMessage::GLOBAL_POSITION_INT(g) => {
                    add("position", "altitude", None, f64::from(g.relative_alt) / 1000.0, "m", 1, "relative_alt");
                    add("position", "altitude-sea", None, f64::from(g.alt) / 1000.0, "m", 1, "alt");
                    if (g.lat, g.lon) != (0, 0) {
                        add("position", "latitude", None, f64::from(g.lat) / 1e7, "deg", 6, "lat");
                        add("position", "longitude", None, f64::from(g.lon) / 1e7, "deg", 6, "lon");
                        position = Some((f64::from(g.lat) / 1e7, f64::from(g.lon) / 1e7));
                    }
                }
                MavMessage::HOME_POSITION(h) if (h.latitude, h.longitude) != (0, 0) => home = Some((f64::from(h.latitude) / 1e7, f64::from(h.longitude) / 1e7)),
                MavMessage::BATTERY_STATUS(b) => {
                    let n = (b.id > 0).then_some(b.id + 1);
                    let mv = pack_mv(&b.voltages);
                    if mv > 0.0 {
                        add("battery", "voltage", n, mv / 1000.0, "v", 2, "voltages");
                        if let Some(c) = cells.filter(|c| *c > 0 && b.id == 0) {
                            add("battery", "cell-voltage", None, mv / 1000.0 / f64::from(c), "v", 2, "voltages");
                        }
                    }
                    if b.current_battery >= 0 {
                        add("battery", "current", n, f64::from(b.current_battery) / 100.0, "a", 1, "current_battery");
                    }
                    if b.current_consumed >= 0 {
                        add("battery", "used", n, b.current_consumed.into(), "mah", 0, "current_consumed");
                    }
                    if b.battery_remaining >= 0 {
                        add("battery", "remaining", n, b.battery_remaining.into(), "pct", 0, "battery_remaining");
                    }
                }
                MavMessage::GPS_RAW_INT(g) => gps(&mut add, 1, g.fix_type as u8, g.satellites_visible, g.eph, g.h_acc),
                MavMessage::GPS2_RAW(g) if g.fix_type as u8 > 0 => gps(&mut add, 2, g.fix_type as u8, g.satellites_visible, g.eph, g.h_acc),
                MavMessage::EKF_STATUS_REPORT(e) => {
                    add("ekf", "ekf-velocity", None, e.velocity_variance.into(), "", 2, "velocity_variance");
                    add("ekf", "ekf-position", None, e.pos_horiz_variance.into(), "", 2, "pos_horiz_variance");
                    add("ekf", "ekf-height", None, e.pos_vert_variance.into(), "", 2, "pos_vert_variance");
                    add("ekf", "ekf-compass", None, e.compass_variance.into(), "", 2, "compass_variance");
                }
                MavMessage::VIBRATION(v) => {
                    add("vibration", "vibe-x", None, v.vibration_x.into(), "mss", 1, "vibration_x");
                    add("vibration", "vibe-y", None, v.vibration_y.into(), "mss", 1, "vibration_y");
                    add("vibration", "vibe-z", None, v.vibration_z.into(), "mss", 1, "vibration_z");
                    add("vibration", "clipping", None, f64::from(v.clipping_0) + f64::from(v.clipping_1) + f64::from(v.clipping_2), "", 0, "clipping_0..2");
                }
                MavMessage::RC_CHANNELS(r) => {
                    let ch = [
                        r.chan1_raw,
                        r.chan2_raw,
                        r.chan3_raw,
                        r.chan4_raw,
                        r.chan5_raw,
                        r.chan6_raw,
                        r.chan7_raw,
                        r.chan8_raw,
                        r.chan9_raw,
                        r.chan10_raw,
                        r.chan11_raw,
                        r.chan12_raw,
                        r.chan13_raw,
                        r.chan14_raw,
                        r.chan15_raw,
                        r.chan16_raw,
                    ];
                    for (i, v) in ch.into_iter().enumerate().filter(|(_, v)| *v > 0 && *v != u16::MAX) {
                        add("rc", "channel", Some(i as u8 + 1), v.into(), "us", 0, &format!("chan{}_raw", i + 1));
                    }
                }
                MavMessage::SERVO_OUTPUT_RAW(s) if s.port == 0 => {
                    let out = [s.servo1_raw, s.servo2_raw, s.servo3_raw, s.servo4_raw, s.servo5_raw, s.servo6_raw, s.servo7_raw, s.servo8_raw];
                    for (i, v) in out.into_iter().enumerate().filter(|(_, v)| *v > 0) {
                        add("outputs", "output", Some(i as u8 + 1), v.into(), "us", 0, &format!("servo{}_raw", i + 1));
                    }
                }
                MavMessage::ESC_TELEMETRY_1_TO_4(e) => esc(&mut add, 0, &e.rpm, &e.temperature, &e.current, &e.voltage, &e.count),
                MavMessage::ESC_TELEMETRY_5_TO_8(e) => esc(&mut add, 4, &e.rpm, &e.temperature, &e.current, &e.voltage, &e.count),
                MavMessage::SYS_STATUS(s) => add("system", "cpu-load", None, f64::from(s.load) / 10.0, "pct", 0, "load"),
                MavMessage::POWER_STATUS(p) => add("system", "board-voltage", None, f64::from(p.Vcc) / 1000.0, "v", 2, "Vcc"),
                MavMessage::MCU_STATUS(m) => add("system", "mcu-temperature", None, f64::from(m.MCU_temperature) / 100.0, "c", 0, "MCU_temperature"),
                MavMessage::MEMINFO(m) => {
                    let free = if m.freemem32 > 0 { f64::from(m.freemem32) } else { f64::from(m.freemem) };
                    add("system", "free-memory", None, free / 1024.0, "kb", 0, "freemem");
                }
                MavMessage::SYSTEM_TIME(t) => add("system", "uptime", None, f64::from(t.time_boot_ms) / 1000.0, "s", 0, "time_boot_ms"),
                _ => {}
            }
        }
        if let (Some(from), Some(to)) = (position, home) {
            let (distance, bearing) = way(from, to);
            let mut add = |id, value, unit| out.push(Value { group: "position", id, index: None, value, unit, decimals: 0, field: "HOME_POSITION".to_owned() });
            add("home-distance", distance, "m");
            // A direction means nothing on top of home.
            if distance > 3.0 {
                add("home-direction", bearing, "deg");
            }
        }
        out
    }
}

type Add<'a> = dyn FnMut(&'static str, &'static str, Option<u8>, f64, &'static str, u8, &str) + 'a;

fn gps(add: &mut Add, n: u8, fix: u8, satellites: u8, eph: u16, h_acc: u32) {
    let i = (n > 1).then_some(n);
    add("gps", "gps-fix", i, fix.into(), "fix", 0, "fix_type");
    if satellites != u8::MAX {
        add("gps", "satellites", i, satellites.into(), "", 0, "satellites_visible");
    }
    if eph != u16::MAX {
        add("gps", "hdop", i, f64::from(eph) / 100.0, "", 2, "eph");
    }
    if h_acc > 0 && h_acc != u32::MAX {
        add("gps", "gps-accuracy", i, f64::from(h_acc) / 1000.0, "m", 1, "h_acc");
    }
}

fn esc(add: &mut Add, first: u8, rpm: &[u16; 4], temperature: &[u8; 4], current: &[u16; 4], voltage: &[u16; 4], count: &[u16; 4]) {
    for i in (0..4).filter(|i| count[*i] > 0) {
        let n = Some(first + i as u8 + 1);
        add("esc", "esc-rpm", n, rpm[i].into(), "rpm", 0, &format!("rpm[{i}]"));
        add("esc", "esc-temperature", n, temperature[i].into(), "c", 0, &format!("temperature[{i}]"));
        add("esc", "esc-current", n, f64::from(current[i]) / 100.0, "a", 1, &format!("current[{i}]"));
        add("esc", "esc-voltage", n, f64::from(voltage[i]) / 100.0, "v", 2, &format!("voltage[{i}]"));
    }
}

/// Cell voltages add up to the pack.
fn pack_mv(voltages: &[u16]) -> f64 {
    voltages.iter().filter(|v| **v != u16::MAX).map(|v| f64::from(*v)).sum()
}

/// Metres and compass direction from one place to another nearby.
fn way(from: (f64, f64), to: (f64, f64)) -> (f64, f64) {
    const M_PER_DEG: f64 = 111_320.0;
    let north = (to.0 - from.0) * M_PER_DEG;
    let east = (to.1 - from.1) * M_PER_DEG * from.0.to_radians().cos();
    (north.hypot(east), east.atan2(north).to_degrees().rem_euclid(360.0))
}

fn raw(age: Duration, msg: &MavMessage) -> Raw {
    Raw { name: msg.message_name().to_owned(), age_s: age.as_secs_f64(), fields: fields(&format!("{msg:?}")) }
}

/// The fields in a message's debug text, `NAME(NAME_DATA { a: 1, b: [2, 3] })`.
fn fields(debug: &str) -> Vec<(String, String)> {
    let Some(body) = debug.split_once('{').and_then(|(_, b)| b.rsplit_once('}')).map(|(b, _)| b.trim()) else { return Vec::new() };
    let mut out = Vec::new();
    let (mut depth, mut start) = (0i32, 0);
    let mut push = |part: &str| {
        if let Some((name, value)) = part.split_once(':') {
            out.push((name.trim().to_owned(), value.trim().to_owned()));
        }
    };
    for (i, c) in body.char_indices() {
        match c {
            '[' | '(' | '{' => depth += 1,
            ']' | ')' | '}' => depth -= 1,
            ',' if depth == 0 => {
                push(&body[start..i]);
                start = i + 1;
            }
            _ => {}
        }
    }
    push(&body[start..]);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_fields_and_finds_the_way_home() {
        let f = fields("X(X_DATA { a: 1.5, b: [1, 2], c: Flags(A | B) })");
        assert_eq!(f, [("a", "1.5"), ("b", "[1, 2]"), ("c", "Flags(A | B)")].map(|(a, b)| (a.to_owned(), b.to_owned())));
        assert!(fields("EMPTY").is_empty());
        let (d, dir) = way((50.0, 30.0), (50.001, 30.0));
        assert!((d - 111.3).abs() < 0.5 && dir.abs() < 0.1, "{d} {dir}");
        let (_, dir) = way((50.0, 30.0), (50.0, 29.999));
        assert!((dir - 270.0).abs() < 0.1, "{dir}");
    }

    #[test]
    fn joins_long_texts_and_numbers_them() {
        let mut live = Live::default();
        live.text(4, &"x".repeat(50));
        assert!(live.view(0, false, None).texts.is_empty(), "waits for the rest");
        live.text(4, "end");
        live.text(6, "EKF3 active");
        let texts = live.view(0, false, None).texts;
        assert_eq!((texts.len(), texts[0].text.len(), texts[1].severity), (2, 53, 6));
        assert_eq!(live.view(texts[0].n, false, None).texts.len(), 1);
    }

    #[test]
    fn counts_what_was_lost() {
        let mut t = Traffic::default();
        for (component, sequence) in [(1, 254), (1, 255), (1, 0), (1, 3), (2, 9), (2, 10), (1, 200), (1, 201)] {
            t.count(component, sequence, 20);
        }
        assert_eq!((t.lost, t.bytes), (2, 160));
        assert_eq!(t.rate(), None, "not measured yet");
    }

    #[test]
    fn sensors_are_ok_bad_or_off() {
        let all = sensors(u32::MAX, u32::MAX ^ (1 << 5), u32::MAX ^ (1 << 19));
        let state = |id: &str| all.iter().find(|s| s.id == id).unwrap().state;
        assert_eq!((state("gyro"), state("mag"), state("gps"), state("sd")), ("ok", "bad", "off", "ok"));
    }

    #[test]
    fn asks_only_for_what_is_shown() {
        assert!(intervals(None, Level::Bar).iter().all(|(_, us)| *us == 1_000_000.0));
        assert!(intervals(Some(Level::Full), Level::Bar).contains(&(ATTITUDE, 0.0)));
        assert!(intervals(Some(Level::Full), Level::Attitude).contains(&(241, 0.0)));
        assert!(!intervals(Some(Level::Bar), Level::Attitude).iter().any(|(id, _)| *id == 241));
    }
}
