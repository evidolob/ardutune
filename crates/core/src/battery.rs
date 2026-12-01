//! The Battery and failsafes page: the battery monitor and its live
//! reading, sensor calibration, the capacity and failsafe levels for the
//! pack (from the drone build when it's entered), and what the vehicle does
//! when the radio or the battery fails.

use serde::Serialize;

use crate::profile::Profile;
use crate::readiness::ParamChange;
use crate::setup::{self, change, pack, Chemistry, Item, Param};

/// The battery as the vehicle measures it now.
#[derive(Debug, Clone, Copy, Default, Serialize, serde::Deserialize)]
pub struct Live {
    pub volts: Option<f64>,
    pub amps: Option<f64>,
    pub consumed_mah: Option<f64>,
    pub remaining_pct: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Pack {
    pub cells: u32,
    pub chemistry: Chemistry,
    pub capacity_mah: Option<f64>,
    /// "build" (the drone profile) or "vehicle" (MOT_BAT_VOLT_MAX/MIN).
    pub from: &'static str,
}

#[derive(Debug, Clone, Serialize)]
pub struct Page {
    /// BATT_MONITOR, if the vehicle has it.
    pub monitor: Option<f64>,
    /// The monitor measures current, so capacity used is known.
    pub current_sensor: bool,
    pub pack: Option<Pack>,
    pub live: Live,
    /// The monitor and its reading.
    pub monitor_items: Vec<Item>,
    /// Radio, battery, EKF and crash failsafes.
    pub failsafe_items: Vec<Item>,
    /// Capacity, capacity levels and the failsafe fixes.
    pub changes: Vec<ParamChange>,
    /// The settings the page is about, as the vehicle has them.
    pub settings: Vec<(String, f64)>,
}

/// Monitor types that measure current (ArduPilot's BATT_MONITOR values for
/// analog voltage and current, solder-on modules, DroneCAN, ESC telemetry,
/// SMBus and INA2xx sensors).
fn measures_current(monitor: f64) -> bool {
    matches!(monitor as i64, 4 | 5 | 7 | 8 | 9 | 21)
}

/// Rounded to ArduPilot's 50 mAh step for capacities.
fn mah50(v: f64) -> f64 {
    (v / 50.0).round() * 50.0
}

/// Capacity levels ArduTune suggests: low with a quarter of the pack left,
/// critical with 15%.
const LOW_SHARE: f64 = 0.25;
const CRITICAL_SHARE: f64 = 0.15;

const SETTINGS: [&str; 12] = [
    "BATT_MONITOR",
    "BATT_CAPACITY",
    "BATT_VOLT_MULT",
    "BATT_AMP_PERVLT",
    "BATT_LOW_VOLT",
    "BATT_CRT_VOLT",
    "BATT_LOW_MAH",
    "BATT_CRT_MAH",
    "BATT_FS_LOW_ACT",
    "BATT_FS_CRT_ACT",
    "FS_THR_ENABLE",
    "FS_THR_VALUE",
];

pub fn page(param: impl Fn(&str) -> Option<f64>, profile: &Profile, live: Live) -> Page {
    let p: Param = &param;
    let monitor = p("BATT_MONITOR");
    let current_sensor = monitor.is_some_and(measures_current);
    let built = profile.cells.zip(profile.chemistry);
    let pack_info = match built {
        Some(k) => Some((k, crate::t!("battery-pack-from-build"))),
        None => pack(p).map(|k| (k, crate::t!("setup-from-mot-bat-volt"))),
    };
    let pack = pack_info.as_ref().map(|((cells, chemistry), _)| Pack {
        cells: *cells,
        chemistry: *chemistry,
        capacity_mah: profile.capacity_mah.or(p("BATT_CAPACITY").filter(|c| *c > 0.0)),
        from: if built.is_some() { "build" } else { "vehicle" },
    });

    let setup_live = setup::Live { battery_v: live.volts.map(|v| v as f32), ..setup::Live::default() };
    let monitor_items = setup::battery(p, &setup_live).items;
    let (failsafe_items, mut changes) = setup::failsafe_checks(p, pack_info);

    // Capacity, and capacity levels where the current is measured.
    if let (Some(mah), Some(_)) = (pack.as_ref().and_then(|k| k.capacity_mah), monitor.filter(|m| *m != 0.0)) {
        changes.extend(change(p, "BATT_CAPACITY", mah, crate::t!("battery-pack-s-capacity-mah", mah = crate::i18n::num(mah, 0))));
        if current_sensor {
            if p("BATT_LOW_MAH") == Some(0.0) {
                let low = mah50(mah * LOW_SHARE);
                changes.extend(change(p, "BATT_LOW_MAH", low, crate::t!("battery-low-battery-failsafe-quarter", low = crate::i18n::num(low, 0))));
            }
            if p("BATT_CRT_MAH") == Some(0.0) {
                let crit = mah50(mah * CRITICAL_SHARE);
                changes.extend(change(p, "BATT_CRT_MAH", crit, crate::t!("battery-critical-failsafe-pack-mah", crit = crate::i18n::num(crit, 0))));
            }
        }
    }

    let settings = SETTINGS.iter().filter_map(|n| p(n).map(|v| ((*n).to_owned(), v))).collect();
    Page { monitor, current_sensor, pack, live, monitor_items, failsafe_items, changes, settings }
}

/// The voltage multiplier that makes the vehicle read `measured` volts
/// (from a voltmeter on the battery) where it reads `reported` now.
pub fn voltage_calibration(param: impl Fn(&str) -> Option<f64>, reported: f64, measured: f64) -> Result<ParamChange, String> {
    let p: Param = &param;
    let mult = p("BATT_VOLT_MULT").ok_or(crate::t!("battery-vehicle-has-no-batt"))?;
    if reported < 1.0 {
        return Err(crate::t!("battery-vehicle-reads-no-voltage"));
    }
    let ratio = measured / reported;
    if !(0.5..=2.0).contains(&ratio) {
        return Err(crate::t!("battery-v-measured-against-v", measured = measured.to_string(), reported = crate::i18n::num(reported, 2)));
    }
    let new = (mult * ratio * 1000.0).round() / 1000.0;
    change(p, "BATT_VOLT_MULT", new, crate::t!("battery-reads-v-where-voltmeter", reported = crate::i18n::num(reported, 2), measured = measured.to_string()))
        .ok_or_else(|| crate::t!("battery-reading-already-matches-voltmeter"))
}

/// The current scale that makes the vehicle count the capacity a charger
/// put back (`charged` mAh) where it counted `counted` mAh in flight.
pub fn current_calibration(param: impl Fn(&str) -> Option<f64>, counted: f64, charged: f64) -> Result<ParamChange, String> {
    let p: Param = &param;
    let scale = p("BATT_AMP_PERVLT").ok_or(crate::t!("battery-vehicle-has-no-batt-2"))?;
    if counted < 100.0 || charged < 100.0 {
        return Err(crate::t!("battery-use-flight-least-few"));
    }
    let ratio = charged / counted;
    if !(0.3..=3.0).contains(&ratio) {
        return Err(crate::t!("battery-mah-charged-against-mah", charged = crate::i18n::num(charged, 0), counted = crate::i18n::num(counted, 0)));
    }
    let new = (scale * ratio * 100.0).round() / 100.0;
    change(
        p,
        "BATT_AMP_PERVLT",
        new,
        crate::t!("battery-counted-mah-where-charger", counted = crate::i18n::num(counted, 0), charged = crate::i18n::num(charged, 0)),
    )
    .ok_or_else(|| crate::t!("battery-count-already-matches-charger"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn vehicle() -> HashMap<String, f64> {
        [
            ("BATT_MONITOR", 4.0),
            ("BATT_CAPACITY", 3300.0),
            ("BATT_VOLT_MULT", 10.1),
            ("BATT_AMP_PERVLT", 17.0),
            ("BATT_LOW_VOLT", 0.0),
            ("BATT_CRT_VOLT", 0.0),
            ("BATT_LOW_MAH", 0.0),
            ("BATT_CRT_MAH", 0.0),
            ("BATT_FS_LOW_ACT", 0.0),
            ("BATT_FS_CRT_ACT", 0.0),
            ("MOT_BAT_VOLT_MAX", 16.8),
            ("MOT_BAT_VOLT_MIN", 13.2),
            ("FS_THR_ENABLE", 1.0),
            ("GPS1_TYPE", 1.0),
        ]
        .iter()
        .map(|(k, v)| (k.to_string(), *v))
        .collect()
    }

    fn values(changes: &[ParamChange]) -> HashMap<&str, f64> {
        changes.iter().map(|c| (c.name.as_str(), c.value)).collect()
    }

    #[test]
    fn the_build_sets_the_levels() {
        // The bi-blade 15-inch: 6S Li-ion 8000 mAh in the build, the vehicle still set for 4S LiPo.
        let m = vehicle();
        let profile = Profile { cells: Some(6), chemistry: Some(Chemistry::LiIon), capacity_mah: Some(8000.0), ..Profile::default() };
        let page = page(|n| m.get(n).copied(), &profile, Live { volts: Some(24.1), ..Live::default() });
        let pk = page.pack.as_ref().unwrap();
        assert_eq!((pk.cells, pk.chemistry, pk.from), (6, Chemistry::LiIon, "build"));
        let v = values(&page.changes);
        assert_eq!(v["BATT_LOW_VOLT"], 18.6, "3.1 V per Li-ion cell");
        assert_eq!(v["BATT_FS_LOW_ACT"], 2.0, "return home with a GPS");
        assert_eq!((v["BATT_CAPACITY"], v["BATT_LOW_MAH"], v["BATT_CRT_MAH"]), (8000.0, 2000.0, 1200.0));
        assert!(page.current_sensor);
        assert!(page.monitor_items.iter().any(|i| i.title.contains("24.10 V")), "{:?}", page.monitor_items);
    }

    #[test]
    fn without_a_build_the_vehicle_pack_is_used() {
        let m = vehicle();
        let page = page(|n| m.get(n).copied(), &Profile::default(), Live::default());
        let pk = page.pack.unwrap();
        assert_eq!((pk.cells, pk.from, pk.capacity_mah), (4, "vehicle", Some(3300.0)));
        assert_eq!(values(&page.changes)["BATT_LOW_VOLT"], 14.0);
        // Capacity levels already set are left alone.
        let mut set = vehicle();
        set.insert("BATT_LOW_MAH".into(), 900.0);
        let page = super::page(|n| set.get(n).copied(), &Profile::default(), Live::default());
        assert!(!values(&page.changes).contains_key("BATT_LOW_MAH"));
    }

    #[test]
    fn sensor_calibration() {
        let m = vehicle();
        let p = |n: &str| m.get(n).copied();
        // Reads 16.00 V, the voltmeter shows 16.4 V.
        let c = voltage_calibration(p, 16.0, 16.4).unwrap();
        assert_eq!((c.name.as_str(), c.value), ("BATT_VOLT_MULT", 10.353));
        assert!(voltage_calibration(p, 0.2, 16.4).unwrap_err().contains("connect the flight battery"));
        assert!(voltage_calibration(p, 16.0, 40.0).is_err());
        // Counted 1800 mAh, the charger put back 2000 mAh.
        let c = current_calibration(p, 1800.0, 2000.0).unwrap();
        assert_eq!((c.name.as_str(), c.value), ("BATT_AMP_PERVLT", 18.89));
        assert!(current_calibration(p, 50.0, 2000.0).is_err());
    }
}
