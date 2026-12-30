//! The on-screen display page: ArduPilot's OSD items with sample texts as
//! wide as the real ones, what is wrong with the setup, starting layouts, and
//! the settings. The interface draws the items on the goggles' grid.

use std::collections::BTreeMap;

use serde::Serialize;

use crate::form::{setting, Group, Setting};
use crate::readiness::{ParamChange, Status};
use crate::setup::{change, int, Param};

const DISPLAYPORT_PORT: i64 = 42;
/// MSP_OPTIONS: push telemetry without being asked (not for DisplayPort).
const MSP_PUSH: i64 = 1;
/// MSP_OPTIONS: Betaflight's and INAV's symbol numbers.
const MSP_FONTS: i64 = 4 | 8;

/// What draws the OSD, by OSD_TYPE.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Off,
    /// The analog chip on the board.
    Analog,
    /// DJI's older goggles draw the items themselves from MSP telemetry.
    Msp,
    /// HD goggles showing ArduPilot's own screen.
    DisplayPort,
    Other,
}

/// An OSD item. In a sample each character is one cell of the grid; "{km/h}"
/// is a single symbol.
struct Def {
    id: &'static str,
    group: &'static str,
    rows: &'static [&'static str],
    /// Cells drawn left of the item's position.
    left: i64,
    /// Only for goggles that draw MSP telemetry themselves.
    msp_only: bool,
}

const fn item(group: &'static str, id: &'static str, rows: &'static [&'static str]) -> Def {
    Def { id, group, rows, left: 0, msp_only: false }
}

const fn msp(group: &'static str, id: &'static str, rows: &'static [&'static str]) -> Def {
    Def { id, group, rows, left: 0, msp_only: true }
}

/// From ArduPilot's AP_OSD_Screen.cpp, with typical values.
const ITEMS: &[Def] = &[
    item("battery", "BAT_VOLT", &["▮24.1V"]),
    item("battery", "AVGCELLV", &["▮3.98V"]),
    item("battery", "RESTVOLT", &["▮24.6V"]),
    item("battery", "ACRVOLT", &["▮4.05V"]),
    item("battery", "CURRENT", &["18.4A"]),
    item("battery", "BATUSED", &["1250{mAh}"]),
    item("battery", "EFF", &["η 85{mAh}"]),
    item("battery", "CLIMBEFF", &["↑η2.1{mAh}"]),
    item("battery", "BAT2_VLT", &["▮24.0V"]),
    item("battery", "CURRENT2", &["17.9A"]),
    item("battery", "BAT2USED", &["1180{mAh}"]),
    msp("battery", "CELLVOLT", &["▮3.98V"]),
    msp("battery", "BATTBAR", &["▮▮▮▮▮"]),
    msp("battery", "POWER", &["443W"]),
    item("flight", "FLTMODE", &["LOIT●"]),
    item("flight", "MESSAGE", &["EKF3 IMU0 IS USING GPS NOW"]),
    item("flight", "ALTITUDE", &["  42m"]),
    item("flight", "VSPEED", &["↑1.2{m/s}"]),
    item("flight", "GSPEED", &["G↑ 35{km/h}"]),
    item("flight", "THROTTLE", &[" 38%"]),
    item("flight", "FLTIME", &["◔  4:32"]),
    item("flight", "HEADING", &["128°"]),
    Def { id: "COMPASS", group: "flight", rows: &["|·N·|·E·|"], left: 4, msp_only: false },
    Def { id: "HORIZON", group: "flight", rows: &["────┼────"], left: 4, msp_only: false },
    item(
        "flight",
        "SIDEBARS",
        &[
            "    ┤           ├",
            "    ┤           ├",
            "    ┤           ├",
            " 35{km/h}▸           ◂42m",
            "    ┤           ├",
            "    ┤           ├",
            "    ┤           ├",
        ],
    ),
    item("flight", "ROLL", &["↻ 12°"]),
    item("flight", "PITCH", &["↕  3°"]),
    msp("flight", "ARMING", &["ARMED"]),
    msp("flight", "CRSSHAIR", &["─┼─"]),
    item("position", "HOME", &["⌂↑ 120m"]),
    item("position", "SATS", &["◖◗14"]),
    item("position", "HDOP", &["◖◗0.80"]),
    item("position", "GPSLAT", &["φ  51.5007000"]),
    item("position", "GPSLONG", &["λ  -0.1246000"]),
    item("position", "DIST", &["↦ 850m"]),
    item("position", "WAYPOINT", &["⚑ 3↑ 240m"]),
    item("position", "XTRACK", &["×  12m"]),
    item("position", "WIND", &["W↓ 12{km/h}"]),
    item("position", "TER_HGT", &["▲  40m"]),
    item("position", "RNGF", &["▼ 3.2m"]),
    item("position", "FENCE", &["◇"]),
    item("position", "PLUSCODE", &["9C3XGV2F+XX"]),
    msp("position", "HOMEDIR", &["↑"]),
    msp("position", "HOMEDIST", &[" 120m"]),
    item("radio", "RSSI", &["▂85"]),
    item("radio", "LINK_Q", &["≋98"]),
    item("radio", "RC_LQ", &["{LQ}98"]),
    item("radio", "RSSIDBM", &["▂ -62{dBm}"]),
    item("radio", "RC_SNR", &["▂  9{dB}"]),
    item("radio", "RC_ANT", &["Ψ0"]),
    item("radio", "RC_PWR", &["250{mW}"]),
    item("radio", "VTX_PWR", &[" 800{mW}"]),
    item("radio", "CALLSIGN", &["CALLSIGN"]),
    item("motors", "ESCTEMP", &[" 52°"]),
    item("motors", "ESCRPM", &["8.4k{rpm}"]),
    item("motors", "ESCAMPS", &[" 4.6A"]),
    item("motors", "RPM", &["8400{rpm}"]),
    item("other", "STATS", &["  MAX", "G  62{km/h}", " 41.5A", "  120m", "⌂ 640m", "↦2450m"]),
    item("other", "CLK", &["◔14:05"]),
    item("other", "TEMP", &[" 41°"]),
    item("other", "BTEMP", &[" 31°"]),
    item("other", "ATEMP", &[" 18°"]),
    item("other", "ASPEED", &["A↑ 36{km/h}"]),
    item("other", "ASPD1", &["1 36{km/h}"]),
    item("other", "ASPD2", &["2 36{km/h}"]),
];

/// Items whose cells others may share: thin lines across the picture.
const SEE_THROUGH: [&str; 1] = ["HORIZON"];

/// Cells in a row of a sample.
fn width(row: &str) -> i64 {
    let mut inside = false;
    row.chars()
        .filter(|c| {
            let counts = !inside;
            inside = match c {
                '{' => true,
                '}' => false,
                _ => inside,
            };
            counts
        })
        .count() as i64
}

impl Def {
    fn width(&self) -> i64 {
        self.rows.iter().map(|r| width(r)).max().unwrap_or(0)
    }

    fn label(&self) -> String {
        crate::t!(&format!("osd-item-{}", self.id.to_ascii_lowercase().replace('_', "-")))
    }
}

fn def(id: &str) -> Option<&'static Def> {
    ITEMS.iter().find(|d| d.id == id)
}

#[derive(Debug, Clone, Serialize)]
pub struct Item {
    pub id: &'static str,
    pub label: String,
    pub group: &'static str,
    pub rows: &'static [&'static str],
    pub left: i64,
    /// This OSD draws it; false for items only MSP telemetry goggles show.
    pub drawn: bool,
    pub see_through: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct Screen {
    pub number: u8,
    pub enabled: bool,
    /// Its items are on the drone: ArduPilot hides those of a screen that's off.
    pub items: bool,
    pub settings: Vec<Setting>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Check {
    pub status: Status,
    pub title: String,
    pub detail: String,
    pub changes: Vec<ParamChange>,
    /// Where the changes come from, for the save bar ("osd:…").
    pub source: String,
    /// Fixed on the Serial ports page.
    pub ports_link: bool,
    /// Fixed by entering the battery's cell count.
    pub cells: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct Page {
    pub kind: Kind,
    /// Item groups in order, with their names.
    pub item_groups: Vec<(&'static str, String)>,
    pub items: Vec<Item>,
    pub screens: Vec<Screen>,
    /// The items' parameters (OSD1_ALTITUDE_X…) and their values.
    pub values: BTreeMap<String, f64>,
    pub groups: Vec<Group>,
    pub checks: Vec<Check>,
    pub layouts: Vec<(&'static str, String, String)>,
}

fn kind(p: Param) -> Kind {
    let of = |name| int(p, name).unwrap_or(0);
    let types = [of("OSD_TYPE"), of("OSD_TYPE2")];
    // With two OSDs the goggles count: that's the one with room to lay out.
    if types.contains(&5) {
        return Kind::DisplayPort;
    }
    match types[0] {
        0 => Kind::Off,
        1 => Kind::Analog,
        3 => Kind::Msp,
        _ => Kind::Other,
    }
}

fn on(p: Param, screen: u8, id: &str) -> bool {
    p(&format!("OSD{screen}_{id}_EN")).is_some_and(|v| v != 0.0)
}

fn enabled(p: Param, screen: u8) -> bool {
    p(&format!("OSD{screen}_ENABLE")).is_some_and(|v| v != 0.0)
}

fn labels<'a>(ids: impl Iterator<Item = &'a str>) -> String {
    ids.filter_map(def).map(Def::label).collect::<Vec<_>>().join(", ")
}

/// Items on `screen` that HD goggles and the analog chip never draw: off, with
/// the item that shows the same in their place.
fn never_drawn(p: Param, screen: u8) -> Vec<ParamChange> {
    let mut out = Vec::new();
    let mut taken: Vec<&str> = Vec::new();
    for d in ITEMS.iter().filter(|d| d.msp_only && on(p, screen, d.id)) {
        let name = |id: &str, field: &str| format!("OSD{screen}_{id}_{field}");
        out.extend(change(p, &name(d.id, "EN"), 0.0, crate::t!("osd-reason-never-drawn", item = d.label())));
        let instead = match d.id {
            "CELLVOLT" => "AVGCELLV",
            "ARMING" => "FLTMODE",
            "HOMEDIR" | "HOMEDIST" => "HOME",
            "CRSSHAIR" => "HORIZON",
            _ => continue,
        };
        if on(p, screen, instead) || taken.contains(&instead) || p(&name(instead, "EN")).is_none() {
            continue;
        }
        taken.push(instead);
        let why = crate::t!("osd-reason-instead", item = def(instead).map(Def::label).unwrap_or_default(), of = d.label());
        out.extend(change(p, &name(instead, "EN"), 1.0, why.clone()));
        for axis in ["X", "Y"] {
            if let Some(at) = p(&name(d.id, axis)) {
                out.extend(change(p, &name(instead, axis), at, why.clone()));
            }
        }
    }
    out
}

fn checks(p: Param, kind: Kind) -> Vec<Check> {
    let check = |status, id: &str| Check {
        status,
        title: crate::t!(&format!("osd-check-{id}")),
        detail: crate::t!(&format!("osd-check-{id}-detail")),
        changes: Vec::new(),
        source: String::new(),
        ports_link: false,
        cells: false,
    };
    let mut out = Vec::new();
    let port = (0..=9).find(|n| int(p, &format!("SERIAL{n}_PROTOCOL")) == Some(DISPLAYPORT_PORT));
    match (kind, port) {
        (Kind::DisplayPort, None) => out.push(Check { ports_link: true, ..check(Status::Fail, "no-port") }),
        (Kind::DisplayPort, Some(_)) => {}
        (_, Some(_)) => {
            let changes: Vec<_> = change(p, "OSD_TYPE", 5.0, crate::t!("osd-reason-type")).into_iter().collect();
            out.push(Check { changes, source: "osd:type".into(), ..check(Status::Warn, "type") });
        }
        (Kind::Off, None) => out.push(Check { ports_link: true, ..check(Status::Info, "off") }),
        _ => {}
    }
    if kind == Kind::DisplayPort && int(p, "MSP_OPTIONS").is_some_and(|o| o & MSP_PUSH != 0) {
        out.push(Check { changes: no_push(p), source: "osd:push".into(), ..check(Status::Warn, "push") });
    }
    let screens: Vec<u8> = (1..=4).filter(|n| enabled(p, *n)).collect();
    if matches!(kind, Kind::DisplayPort | Kind::Analog) {
        for n in &screens {
            let ids: Vec<&str> = ITEMS.iter().filter(|d| d.msp_only && on(p, *n, d.id)).map(|d| d.id).collect();
            if !ids.is_empty() {
                out.push(Check {
                    title: crate::t!("osd-check-never-drawn", n = i64::from(*n), items = labels(ids.into_iter())),
                    changes: never_drawn(p, *n),
                    source: format!("osd:drawn:{n}"),
                    ..check(Status::Warn, "never-drawn")
                });
            }
        }
    }
    // The cell voltage of older goggles counts: its replacement needs the cells.
    if int(p, "OSD_CELL_COUNT") == Some(-1) && kind != Kind::Msp && screens.iter().any(|n| ["AVGCELLV", "ACRVOLT", "CELLVOLT"].iter().any(|id| on(p, *n, id))) {
        out.push(Check { cells: true, ..check(Status::Warn, "cells") });
    }
    let channel = int(p, "OSD_CHAN").unwrap_or(0);
    if screens.len() > 1 && channel == 0 && p("OSD_CHAN").is_some() {
        out.push(check(Status::Info, "no-switch"));
    }
    if channel != 0 {
        let modes = int(p, "FLTMODE_CH") == Some(channel);
        if modes || int(p, &format!("RC{channel}_OPTION")).is_some_and(|o| o != 0) {
            let what = crate::t!(if modes { "osd-channel-modes" } else { "osd-channel-function" });
            out.push(Check { title: crate::t!("osd-check-channel", ch = channel, what = what), ..check(Status::Warn, "channel") });
        }
    }
    out
}

fn no_push(p: Param) -> Vec<ParamChange> {
    let now = int(p, "MSP_OPTIONS").unwrap_or(0);
    change(p, "MSP_OPTIONS", (now & !MSP_PUSH) as f64, crate::t!("osd-reason-push")).into_iter().collect()
}

/// Corners and lines of the starting layouts.
#[derive(Clone, Copy)]
enum At {
    /// Down from the top.
    Left(&'static [&'static str]),
    Right(&'static [&'static str]),
    /// Up from the bottom.
    LowLeft(&'static [&'static str]),
    LowRight(&'static [&'static str]),
    /// Centred, on this row; negative from the bottom.
    Middle(&'static str, i64),
    Horizon,
}

const LAYOUTS: &[(&str, &[At])] = &[
    (
        "minimal",
        &[
            At::Left(&["RSSI"]),
            At::Right(&["BAT_VOLT"]),
            At::LowLeft(&["FLTMODE"]),
            At::LowRight(&["FLTIME"]),
            At::Middle("HOME", 1),
            At::Middle("MESSAGE", -5),
        ],
    ),
    (
        "everyday",
        &[
            At::Left(&["RSSI", "SATS"]),
            At::Right(&["BAT_VOLT", "CURRENT", "BATUSED", "ALTITUDE", "VSPEED"]),
            At::LowLeft(&["FLTMODE", "GSPEED"]),
            At::LowRight(&["FLTIME", "GPSLONG", "GPSLAT"]),
            At::Middle("HOME", 1),
            At::Middle("COMPASS", 2),
            At::Middle("MESSAGE", -5),
            At::Horizon,
        ],
    ),
    // AutoTune and other tuning flights: the messages, and what the motors do.
    (
        "tuning",
        &[
            At::Left(&["RSSI", "SATS", "WIND"]),
            At::Right(&["BAT_VOLT", "CURRENT", "THROTTLE", "ESCTEMP", "ESCRPM"]),
            At::LowLeft(&["FLTMODE", "ALTITUDE", "VSPEED"]),
            At::LowRight(&["FLTIME", "GSPEED"]),
            At::Middle("HOME", 1),
            At::Middle("MESSAGE", -5),
            At::Horizon,
        ],
    ),
];

/// Where a starting layout puts its items on a grid: (id, x, y).
fn place(layout: &str, cols: i64, rows: i64) -> Option<Vec<(&'static str, i64, i64)>> {
    let (_, parts) = LAYOUTS.iter().find(|(id, _)| *id == layout)?;
    let mut out = Vec::new();
    let w = |id: &str| def(id).map_or(0, Def::width);
    for part in *parts {
        match *part {
            At::Left(ids) => out.extend(ids.iter().zip(1..).map(|(id, y)| (*id, 1, y))),
            At::Right(ids) => out.extend(ids.iter().zip(1..).map(|(id, y)| (*id, cols - 1 - w(id), y))),
            At::LowLeft(ids) => out.extend(ids.iter().zip(2..).map(|(id, up)| (*id, 1, rows - up))),
            At::LowRight(ids) => out.extend(ids.iter().zip(2..).map(|(id, up)| (*id, cols - 1 - w(id), rows - up))),
            At::Middle(id, y) => {
                let left = def(id).map_or(0, |d| d.left);
                out.push((id, (cols - w(id)) / 2 + left, if y < 0 { rows + y } else { y }));
            }
            At::Horizon => out.push(("HORIZON", cols / 2, rows / 2)),
        }
    }
    Some(out)
}

/// Puts a starting layout on a screen, and turns its other items off.
fn layout(p: Param, screen: u8, name: &str, cols: i64, rows: i64) -> Result<Vec<ParamChange>, String> {
    if p(&format!("OSD{screen}_ALTITUDE_EN")).is_none() {
        return Err(crate::t!("osd-screen-hidden", n = i64::from(screen)));
    }
    let placed = place(name, cols, rows).ok_or(format!("unknown OSD layout {name}"))?;
    let why = crate::t!("osd-reason-layout", name = crate::t!(&format!("osd-layout-{name}")));
    let mut out = Vec::new();
    for d in ITEMS {
        let param = |field: &str| format!("OSD{screen}_{}_{field}", d.id);
        let at = placed.iter().find(|(id, ..)| *id == d.id);
        out.extend(change(p, &param("EN"), f64::from(at.is_some()), why.clone()));
        if let Some((_, x, y)) = at {
            out.extend(change(p, &param("X"), *x as f64, why.clone()));
            out.extend(change(p, &param("Y"), *y as f64, why.clone()));
        }
    }
    Ok(out)
}

/// The changes behind "osd:<rest>": "type", "push", "drawn:<screen>" or
/// "layout:<screen>:<name>:<columns>:<rows>".
pub fn changes(p: Param, rest: &str) -> Result<Vec<ParamChange>, String> {
    let parts: Vec<&str> = rest.split(':').collect();
    let number = |s: &str| s.parse::<i64>().map_err(|e| e.to_string());
    match parts[..] {
        ["type"] => Ok(change(p, "OSD_TYPE", 5.0, crate::t!("osd-reason-type")).into_iter().collect()),
        ["push"] => Ok(no_push(p)),
        ["drawn", screen] => Ok(never_drawn(p, number(screen)? as u8)),
        ["layout", screen, name, cols, rows] => layout(p, number(screen)? as u8, name, number(cols)?, number(rows)?),
        _ => Err(format!("unknown OSD change {rest}")),
    }
}

pub fn page(param: impl Fn(&str) -> Option<f64>) -> Page {
    let p: Param = &param;
    let kind = kind(p);
    let drawn = |d: &Def| !d.msp_only || !matches!(kind, Kind::DisplayPort | Kind::Analog);
    let known = |d: &&Def| (1..=4).any(|n| p(&format!("OSD{n}_{}_EN", d.id)).is_some());
    let items = ITEMS
        .iter()
        .filter(known)
        .map(|d| Item { id: d.id, label: d.label(), group: d.group, rows: d.rows, left: d.left, drawn: drawn(d), see_through: SEE_THROUGH.contains(&d.id) })
        .collect();
    let mut values = BTreeMap::new();
    for n in 1..=4 {
        for name in ITEMS.iter().flat_map(|d| ["EN", "X", "Y"].map(|f| format!("OSD{n}_{}_{f}", d.id))) {
            if let Some(v) = p(&name) {
                values.insert(name, v);
            }
        }
    }
    let text = |key: &str| crate::t!(&format!("osd-set-{key}"));
    let get = |name: &str, key: &str, unit: &'static str| setting(p, name, text(key), unit);
    let yes_no = || vec![(0.0, crate::t!("osd-no")), (1.0, crate::t!("osd-yes"))];
    let channel_mode = int(p, "OSD_SW_METHOD") == Some(1);
    let screens = (1..=4u8)
        .filter(|n| p(&format!("OSD{n}_ENABLE")).is_some())
        .map(|n| {
            let name = |f: &str| format!("OSD{n}_{f}");
            let mut settings = Vec::new();
            settings.extend(get(&name("ENABLE"), "enable", "").map(|s| s.choices(yes_no())));
            if kind == Kind::DisplayPort {
                settings.extend(get(&name("TXT_RES"), "grid", "").map(|s| s.help(crate::t!("osd-help-grid"))));
                settings.extend(get(&name("FONT"), "font", "").map(|s| s.help(crate::t!("osd-help-font"))));
            }
            if channel_mode {
                settings.extend(get(&name("CHAN_MIN"), "from", "µs"));
                settings.extend(get(&name("CHAN_MAX"), "to", "µs"));
            }
            Screen { number: n, enabled: enabled(p, n), items: p(&name("ALTITUDE_EN")).is_some(), settings }
        })
        .collect();

    let mut display = Vec::new();
    display.extend(
        get("OSD_UNITS", "units", "")
            .map(|s| s.choices(["metric", "imperial", "si", "aviation"].iter().zip(0..).map(|(u, v)| (f64::from(v), text(u))).collect())),
    );
    if kind == Kind::DisplayPort {
        let others = int(p, "MSP_OPTIONS").unwrap_or(0) & !MSP_FONTS;
        let fonts = [(0, "ArduPilot"), (4, "Betaflight"), (8, "INAV")].map(|(bits, name)| ((others | bits) as f64, name.to_owned()));
        display.extend(get("MSP_OPTIONS", "symbols", "").map(|s| s.choices(fonts.to_vec()).help(crate::t!("osd-help-symbols"))));
    }
    display.extend(get("OSD_CELL_COUNT", "cells", "").map(|s| s.help(crate::t!("osd-help-cells"))));
    display.extend(get("OSD_MSG_TIME", "message-time", "s"));
    display.extend(get("OSD_OPTIONS", "options", "").map(|mut s| {
        for (bit, name) in &mut s.options {
            if (0.0..=7.0).contains(bit) {
                *name = text(&format!("option-{bit}"));
            }
        }
        s
    }));

    let warnings: Vec<Setting> = [
        ("OSD_W_BATVOLT", "V"),
        ("OSD_W_RESTVOLT", "V"),
        ("OSD_W_AVGCELLV", "V"),
        ("OSD_W_ACRVOLT", "V"),
        ("OSD_W_RSSI", "%"),
        ("OSD_W_LQ", "%"),
        ("OSD_W_SNR", "dB"),
        ("OSD_W_NSAT", ""),
        ("OSD_W_TERR", "m"),
    ]
    .iter()
    .filter_map(|(name, unit)| get(name, &name["OSD_W_".len()..].to_ascii_lowercase().replace('_', "-"), unit))
    .collect();

    let mut switching = Vec::new();
    let which = |none: &str| std::iter::once((0.0, text(none))).chain((1..=4).map(|n| (f64::from(n), crate::t!("osd-screen-n", n = n)))).collect::<Vec<_>>();
    switching.extend(get("OSD_CHAN", "channel", "").map(|s| {
        let channels = std::iter::once((0.0, text("no-channel"))).chain((5..=16).map(|n| (f64::from(n), crate::t!("osd-channel-n", n = n)))).collect();
        s.choices(channels)
    }));
    switching.extend(get("OSD_SW_METHOD", "method", "").map(|s| s.choices((0..=2).map(|m| (f64::from(m), text(&format!("method-{m}")))).collect())));
    for (name, key) in [("OSD_ARM_SCR", "on-arm"), ("OSD_DSARM_SCR", "on-disarm"), ("OSD_FS_SCR", "on-failsafe")] {
        switching.extend(get(name, key, "").map(|s| s.choices(which("keep"))));
    }

    let groups = [("display", display), ("warnings", warnings), ("switching", switching)]
        .into_iter()
        .filter(|(_, s)| !s.is_empty())
        .map(|(id, settings)| Group { title: crate::t!(&format!("osd-group-{id}")), settings })
        .collect();
    Page {
        kind,
        item_groups: ["battery", "flight", "position", "radio", "motors", "other"].map(|g| (g, crate::t!(&format!("osd-items-{g}")))).to_vec(),
        items,
        screens,
        values,
        groups,
        checks: checks(p, kind),
        layouts: LAYOUTS.iter().map(|(id, _)| (*id, crate::t!(&format!("osd-layout-{id}")), crate::t!(&format!("osd-layout-{id}-detail")))).collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    /// A drone with HD goggles whose layout uses the older items.
    pub fn drone() -> HashMap<String, f64> {
        let mut m = HashMap::new();
        for d in ITEMS {
            for f in ["EN", "X", "Y"] {
                m.insert(format!("OSD1_{}_{f}", d.id), 0.0);
            }
        }
        for (id, x, y) in [
            ("ALTITUDE", 46.0, 8.0),
            ("ARMING", 24.0, 16.0),
            ("BATTBAR", 23.0, 14.0),
            ("BATUSED", 46.0, 6.0),
            ("BAT_VOLT", 47.0, 4.0),
            ("CELLVOLT", 47.0, 3.0),
            ("COMPASS", 26.0, 3.0),
            ("CURRENT", 48.0, 5.0),
            ("FLTMODE", 1.0, 16.0),
            ("GPSLAT", 40.0, 16.0),
            ("GPSLONG", 40.0, 15.0),
            ("GSPEED", 1.0, 15.0),
            ("HEADING", 24.0, 2.0),
            ("HOME", 23.0, 1.0),
            ("HORIZON", 26.0, 9.0),
            ("MESSAGE", 20.0, 12.0),
            ("POWER", 24.0, 13.0),
            ("RSSI", 1.0, 1.0),
            ("SATS", 1.0, 3.0),
            ("THROTTLE", 47.0, 11.0),
            ("VSPEED", 47.0, 10.0),
        ] {
            for (f, v) in [("EN", 1.0), ("X", x), ("Y", y)] {
                m.insert(format!("OSD1_{id}_{f}"), v);
            }
        }
        for (name, v) in [
            ("OSD1_ENABLE", 1.0),
            ("OSD1_TXT_RES", 0.0),
            ("OSD1_FONT", 0.0),
            ("OSD1_CHAN_MIN", 900.0),
            ("OSD1_CHAN_MAX", 2100.0),
            ("OSD2_ENABLE", 0.0),
            ("OSD3_ENABLE", 0.0),
            ("OSD4_ENABLE", 0.0),
            ("OSD_TYPE", 5.0),
            ("OSD_TYPE2", 0.0),
            ("OSD_CELL_COUNT", -1.0),
            ("OSD_CHAN", 0.0),
            ("OSD_SW_METHOD", 0.0),
            ("OSD_ARM_SCR", 0.0),
            ("OSD_DSARM_SCR", 0.0),
            ("OSD_FS_SCR", 0.0),
            ("OSD_UNITS", 0.0),
            ("OSD_MSG_TIME", 10.0),
            ("OSD_OPTIONS", 1.0),
            ("OSD_W_BATVOLT", 10.0),
            ("OSD_W_AVGCELLV", 3.6),
            ("OSD_W_RSSI", 30.0),
            ("OSD_W_LQ", 50.0),
            ("OSD_W_NSAT", 9.0),
            ("MSP_OPTIONS", 0.0),
            ("SERIAL6_PROTOCOL", 42.0),
        ] {
            m.insert(name.to_owned(), v);
        }
        m
    }

    const GRIDS: [(i64, i64); 4] = [(30, 16), (50, 18), (53, 20), (60, 22)];

    #[test]
    fn layouts_fit_every_grid_without_overlaps() {
        for (cols, rows) in GRIDS {
            for (name, _) in LAYOUTS {
                let mut cells: HashMap<(i64, i64), &str> = HashMap::new();
                for (id, x, y) in place(name, cols, rows).unwrap() {
                    let d = def(id).unwrap();
                    let x0 = x - d.left;
                    assert!(x0 >= 0 && x0 + d.width() <= cols && y >= 0 && y < rows, "{name} {id} at {x},{y} on {cols}x{rows}");
                    if SEE_THROUGH.contains(&id) {
                        continue;
                    }
                    for x in x0..x0 + d.width() {
                        if let Some(other) = cells.insert((x, y), id) {
                            panic!("{name} on {cols}x{rows}: {id} over {other}");
                        }
                    }
                }
            }
        }
    }

    #[test]
    fn sample_widths() {
        assert_eq!(width("1250{mAh}"), 5);
        assert_eq!(def("GPSLAT").unwrap().width(), 13);
        assert_eq!(def("MESSAGE").unwrap().width(), 26);
        assert_eq!(def("COMPASS").unwrap().width(), 9);
    }

    #[test]
    fn every_text_is_in_the_catalogs() {
        let mut m = drone();
        m.insert("OSD_SW_METHOD".into(), 1.0);
        let p = |n: &str| m.get(n).copied();
        let changes = ["drawn:1", "layout:1:tuning:53:20"].map(|c| changes(&p, c).unwrap());
        let json = serde_json::to_string(&(page(p), changes)).unwrap();
        // A missing message comes out as its id.
        let missing: Vec<_> = json.split('"').filter(|s| s.starts_with("osd-")).collect();
        assert!(missing.is_empty(), "no text for {missing:?}");
        for d in ITEMS {
            assert!(!d.label().starts_with("osd-"), "{}", d.label());
        }
    }

    #[test]
    fn items_hd_goggles_never_draw_are_replaced() {
        let m = drone();
        let page = page(|n| m.get(n).copied());
        assert_eq!(page.kind, Kind::DisplayPort);
        let c = page.checks.iter().find(|c| c.source == "osd:drawn:1").expect("the check");
        let get = |n: &str| c.changes.iter().find(|x| x.name == n).map(|x| x.value);
        assert_eq!(get("OSD1_CELLVOLT_EN"), Some(0.0));
        assert_eq!((get("OSD1_AVGCELLV_EN"), get("OSD1_AVGCELLV_X"), get("OSD1_AVGCELLV_Y")), (Some(1.0), Some(47.0), Some(3.0)));
        assert_eq!(get("OSD1_POWER_EN"), Some(0.0));
        assert_eq!(get("OSD1_FLTMODE_X"), None, "the mode is shown already");
        assert!(!page.items.iter().find(|i| i.id == "POWER").unwrap().drawn);
        assert!(page.checks.iter().any(|c| c.cells), "the replacement needs the cell count");
    }

    #[test]
    fn setup_checks() {
        let ids = |m: &HashMap<String, f64>| page(|n| m.get(n).copied()).checks;
        let mut m = drone();
        m.insert("SERIAL6_PROTOCOL".into(), -1.0);
        assert!(ids(&m).iter().any(|c| c.status == Status::Fail && c.ports_link));
        let mut m = drone();
        m.insert("OSD_TYPE".into(), 1.0);
        assert!(ids(&m).iter().any(|c| c.source == "osd:type" && c.changes[0].value == 5.0));
        let mut m = drone();
        m.insert("MSP_OPTIONS".into(), 5.0);
        assert!(ids(&m).iter().any(|c| c.source == "osd:push" && c.changes[0].value == 4.0), "the font choice stays");
        let mut m = drone();
        m.insert("OSD_CELL_COUNT".into(), 6.0);
        assert!(!ids(&m).iter().any(|c| c.cells));
        let mut m = drone();
        m.insert("OSD2_ENABLE".into(), 1.0);
        let before = ids(&m).len();
        m.insert("OSD_CHAN".into(), 5.0);
        m.insert("FLTMODE_CH".into(), 5.0);
        let after = ids(&m);
        assert_eq!(after.len(), before, "the switch check is replaced by the shared channel");
        assert!(after.iter().any(|c| c.title.contains('5')));
    }

    #[test]
    fn layout_changes() {
        let m = drone();
        let p = |n: &str| m.get(n).copied();
        let c = changes(&p, "layout:1:minimal:53:20").unwrap();
        let get = |n: &str| c.iter().find(|x| x.name == n).map(|x| x.value);
        assert_eq!(get("OSD1_ALTITUDE_EN"), Some(0.0));
        assert_eq!(get("OSD1_FLTIME_EN"), Some(1.0));
        assert_eq!(get("OSD1_BAT_VOLT_X"), Some(46.0));
        assert!(changes(&p, "layout:2:minimal:53:20").is_err(), "screen 2 is off, its items unknown");
        assert!(changes(&p, "layout:1:nonsense:53:20").is_err());
    }

    /// `cargo test -p ardutune-core export_osd_fixture -- --ignored`: the
    /// interface preview's OSD page; in Ukrainian with OSD_LANG=uk.
    #[test]
    #[ignore]
    fn export_osd_fixture() {
        crate::i18n::set_lang(crate::i18n::Lang::from_tag(&std::env::var("OSD_LANG").unwrap_or_default()));
        let m = drone();
        let p = |n: &str| m.get(n).copied();
        let mut changes_by_source = BTreeMap::new();
        for source in ["type".to_owned(), "push".to_owned(), "drawn:1".to_owned()]
            .into_iter()
            .chain(LAYOUTS.iter().flat_map(|(l, _)| GRIDS.map(|(c, r)| format!("layout:1:{l}:{c}:{r}"))))
        {
            changes_by_source.insert(format!("osd:{source}"), changes(&p, &source).unwrap());
        }
        let out = serde_json::json!({ "page": page(p), "changes": changes_by_source });
        std::fs::write(concat!(env!("CARGO_MANIFEST_DIR"), "/../app/dev/fixtures/osd.json"), out.to_string()).unwrap();
    }
}
