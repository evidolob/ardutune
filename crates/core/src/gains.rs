//! The PIDs page: rate gains per axis, angle control and the gyro filters
//! as the vehicle has them, for editing.

use serde::Serialize;

use crate::config::Check;
use crate::form::{setting, Group, Setting};
use crate::readiness::Status;
use crate::setup::{int, Param};

/// A setting in a table, with what helps to judge a value.
#[derive(Debug, Clone, Serialize)]
pub struct Cell {
    #[serde(flatten)]
    pub setting: Setting,
    /// ArduPilot's advised range; the firmware may accept more.
    pub range: Option<[f64; 2]>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Axis {
    /// "roll", "pitch" or "yaw".
    pub axis: &'static str,
    /// In the order of [`RATE`]; None when the vehicle doesn't have it.
    pub rate: Vec<Option<Cell>>,
    /// In the order of [`LIMITS`].
    pub limits: Vec<Option<Cell>>,
}

#[derive(Debug, Clone, Serialize)]
pub struct View {
    pub axes: Vec<Axis>,
    pub groups: Vec<Group>,
    pub checks: Vec<Check>,
}

/// Rate controller parameters, after ATC_RAT_xxx_.
pub const RATE: [&str; 5] = ["P", "I", "D", "FF", "FLTD"];
/// The rest per axis: angle P, then the rate controller's target filter,
/// error filter and slew limit.
pub const LIMITS: [&str; 4] = ["ANG_P", "FLTT", "FLTE", "SMAX"];

const MODE_ESC: i64 = 3;

fn cell(p: Param, name: &str) -> Option<Cell> {
    let setting = setting(p, name, name, "")?;
    Some(Cell { setting, range: crate::paramdoc::doc(name).and_then(|d| d.range) })
}

fn notch(p: Param, prefix: &str) -> Vec<Setting> {
    let name = |s: &str| format!("{prefix}_{s}");
    let mut out = Vec::new();
    out.extend(setting(p, &name("ENABLE"), crate::t!("gains-notch"), "").map(|mut s| {
        // The filters are set up when the flight controller starts.
        s.reboot = true;
        s.choices(vec![(0.0, crate::t!("config-off")), (1.0, crate::t!("gains-on"))]).help(crate::t!("gains-notch-help"))
    }));
    if int(p, &name("ENABLE")) != Some(1) {
        return out;
    }
    out.extend(setting(p, &name("MODE"), crate::t!("gains-notch-follows"), "").map(|s| {
        s.choices(vec![
            (0.0, crate::t!("gains-follow-nothing")),
            (1.0, crate::t!("gains-follow-throttle")),
            (2.0, crate::t!("filters-rpm-sensor")),
            (3.0, crate::t!("filters-esc-telemetry")),
            (4.0, crate::t!("filters-flight-fft")),
            (5.0, crate::t!("gains-follow-rpm2")),
        ])
    }));
    out.extend(setting(p, &name("FREQ"), crate::t!("gains-notch-freq"), "Hz").map(|s| s.help(crate::t!("gains-notch-freq-help"))));
    out.extend(setting(p, &name("BW"), crate::t!("gains-notch-bw"), "Hz").map(|s| s.help(crate::t!("gains-notch-bw-help"))));
    out.extend(setting(p, &name("HMNCS"), crate::t!("gains-notch-harmonics"), "").map(|mut s| {
        // The first four, and any higher one that is set.
        let set = s.value.unwrap_or(0.0) as i64;
        s.options = (0..16).filter(|b| *b < 4 || set & (1 << b) != 0).map(|b| (f64::from(b), format!("{}×", b + 1))).collect();
        s.help(crate::t!("gains-notch-harmonics-help"))
    }));
    out
}

pub fn view(param: impl Fn(&str) -> Option<f64>) -> View {
    let p: Param = &param;
    let axes = [("roll", "RLL"), ("pitch", "PIT"), ("yaw", "YAW")]
        .into_iter()
        .map(|(axis, short)| Axis {
            axis,
            rate: RATE.iter().map(|s| cell(p, &format!("ATC_RAT_{short}_{s}"))).collect(),
            limits: LIMITS
                .iter()
                .map(|s| match *s {
                    "ANG_P" => cell(p, &format!("ATC_ANG_{short}_P")),
                    s => cell(p, &format!("ATC_RAT_{short}_{s}")),
                })
                .collect(),
        })
        .filter(|a| a.rate.iter().chain(&a.limits).any(Option::is_some))
        .collect();

    let mut filters = Vec::new();
    filters.extend(setting(p, "INS_GYRO_FILTER", crate::t!("gains-gyro-lowpass"), "Hz").map(|s| s.help(crate::t!("gains-gyro-lowpass-help"))));
    filters.extend(notch(p, "INS_HNTCH"));
    let second = if int(p, "INS_HNTC2_ENABLE") == Some(1) { notch(p, "INS_HNTC2") } else { vec![] };
    let mut feel = Vec::new();
    feel.extend(setting(p, "ATC_INPUT_TC", crate::t!("gains-input-tc"), "s").map(|mut s| {
        s.options.clear();
        s.help(crate::t!("gains-input-tc-help"))
    }));
    let groups = [(crate::t!("gains-group-filters"), filters), (crate::t!("gains-group-notch2"), second), (crate::t!("gains-group-feel"), feel)]
        .into_iter()
        .filter(|(_, s)| !s.is_empty())
        .map(|(title, settings)| Group { title, settings })
        .collect();

    let mut checks = Vec::new();
    let on = |prefix: &str| int(p, &format!("{prefix}_ENABLE")) == Some(1);
    if int(p, "INS_HNTCH_ENABLE") == Some(0) && !on("INS_HNTC2") {
        checks.push(Check { status: Status::Info, title: crate::t!("gains-no-notch"), detail: crate::t!("gains-no-notch-detail") });
    }
    // RPM comes over the signal wire (bidirectional DShot) or a telemetry wire.
    let follows_esc = ["INS_HNTCH", "INS_HNTC2"].iter().any(|n| on(n) && int(p, &format!("{n}_MODE")) == Some(MODE_ESC));
    let bdshot = int(p, "SERVO_BLH_BDMASK");
    let telemetry = (1..=9).any(|n| int(p, &format!("SERIAL{n}_PROTOCOL")) == Some(16));
    if follows_esc && bdshot == Some(0) && !telemetry {
        checks.push(Check { status: Status::Warn, title: crate::t!("gains-no-rpm"), detail: crate::t!("gains-no-rpm-detail") });
    }
    View { axes, groups, checks }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(params: &[(&str, f64)]) -> View {
        let params: std::collections::HashMap<&str, f64> = params.iter().copied().collect();
        view(|n| params.get(n).copied())
    }

    #[test]
    fn shows_what_the_vehicle_has() {
        let v = at(&[
            ("ATC_RAT_RLL_P", 0.118),
            ("ATC_RAT_RLL_FLTD", 30.0),
            ("ATC_ANG_RLL_P", 4.5),
            ("ATC_RAT_YAW_FLTE", 2.0),
            ("INS_GYRO_FILTER", 60.0),
            ("INS_HNTCH_ENABLE", 0.0),
            // Left over from when the notch was on.
            ("INS_HNTCH_BW", 40.0),
        ]);
        assert_eq!(v.axes.iter().map(|a| a.axis).collect::<Vec<_>>(), ["roll", "yaw"], "no pitch parameters");
        let p = v.axes[0].rate[0].as_ref().unwrap();
        assert_eq!((p.setting.name.as_str(), p.setting.value, p.setting.kind), ("ATC_RAT_RLL_P", Some(0.118), "number"));
        assert_eq!(p.range, Some([0.0, 0.35]));
        assert!(v.axes[0].rate[2].is_none());
        assert_eq!(v.axes[0].limits[0].as_ref().unwrap().setting.name, "ATC_ANG_RLL_P");
        assert_eq!(v.axes[1].limits[2].as_ref().unwrap().setting.name, "ATC_RAT_YAW_FLTE");
        let names: Vec<_> = v.groups.iter().flat_map(|g| &g.settings).map(|s| s.name.as_str()).collect();
        assert_eq!(names, ["INS_GYRO_FILTER", "INS_HNTCH_ENABLE"], "the notch's settings only while it is on");
        assert_eq!(v.checks.len(), 1);
    }

    #[test]
    fn notch_settings_and_missing_rpm() {
        let on = [("INS_HNTCH_ENABLE", 1.0), ("INS_HNTCH_MODE", 3.0), ("INS_HNTCH_HMNCS", 67.0), ("SERVO_BLH_BDMASK", 0.0)];
        let v = at(&on);
        let harmonics = v.groups[0].settings.iter().find(|s| s.name == "INS_HNTCH_HMNCS").unwrap();
        assert_eq!(harmonics.kind, "bits");
        assert_eq!(harmonics.options.iter().map(|(b, _)| *b as i64).collect::<Vec<_>>(), [0, 1, 2, 3, 6], "a higher one that is set shows too");
        assert_eq!(v.checks.len(), 1, "follows the ESCs, but no RPM arrives");
        let with = |extra: (&'static str, f64)| at(&on.iter().copied().chain([extra]).collect::<Vec<_>>());
        assert!(with(("SERVO_BLH_BDMASK", 15.0)).checks.is_empty());
        assert!(with(("SERIAL4_PROTOCOL", 16.0)).checks.is_empty());
        assert!(with(("INS_HNTCH_MODE", 1.0)).checks.is_empty());
    }
}
