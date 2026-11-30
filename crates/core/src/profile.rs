//! A drone's build, entered once and read by every page: frame size and
//! weight, props and blade count, motor KV, ESC firmware and battery. The
//! frame layout lives on the flight controller (FRAME_CLASS/TYPE); the
//! profile only remembers it for logs and offline use.

use serde::{Deserialize, Serialize};

use crate::readiness::ParamChange;
use crate::setup::{change, pack, Chemistry, Param};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum EscFirmware {
    /// BLHeli_S, including Bluejay.
    BlheliS,
    Blheli32,
    Am32,
    Other,
}

impl EscFirmware {
    pub fn name(self) -> &'static str {
        match self {
            EscFirmware::BlheliS => "BLHeli_S / Bluejay",
            EscFirmware::Blheli32 => "BLHeli_32",
            EscFirmware::Am32 => "AM32",
            EscFirmware::Other => "other",
        }
    }

    /// The SERVO_DSHOT_ESC values that suit it: the plain one first, then
    /// the one with extended DShot telemetry.
    fn dshot_esc(self) -> Option<[f64; 2]> {
        match self {
            EscFirmware::BlheliS => Some([2.0, 4.0]),
            EscFirmware::Blheli32 | EscFirmware::Am32 => Some([1.0, 3.0]),
            EscFirmware::Other => None,
        }
    }
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Profile {
    /// Motor-to-motor distance, mm.
    pub frame_mm: Option<f64>,
    /// Take-off weight with the battery, g. Optional: the learned hover
    /// throttle stands in for it after the first flights.
    pub weight_g: Option<f64>,
    /// Prop diameter, inches.
    pub prop_in: Option<f64>,
    pub blades: Option<u8>,
    pub motor_kv: Option<f64>,
    pub esc: Option<EscFirmware>,
    pub cells: Option<u32>,
    pub chemistry: Option<Chemistry>,
    pub capacity_mah: Option<f64>,
    /// FRAME_CLASS and FRAME_TYPE as last read from the flight controller.
    pub frame_class: Option<u8>,
    pub frame_type: Option<u8>,
    /// When the pilot last changed it, "YYYY-MM-DD HH:MM:SS" UTC.
    pub updated: Option<String>,
}

/// DShot output types (MOT_PWM_TYPE 4-7: DShot150 to DShot1200).
fn dshot(p: Param) -> bool {
    p("MOT_PWM_TYPE").is_some_and(|t| (4.0..=7.0).contains(&t))
}

fn battery_monitor(p: Param) -> bool {
    p("BATT_MONITOR").is_some_and(|m| m != 0.0)
}

impl Profile {
    /// What the vehicle's parameters already say: the pack from
    /// MOT_BAT_VOLT_MAX/MIN, the capacity, the ESC type and the frame.
    pub fn seed(param: impl Fn(&str) -> Option<f64>) -> Profile {
        let p: Param = &param;
        let (cells, chemistry) = pack(p).map_or((None, None), |(c, k)| (Some(c), Some(k)));
        let esc = match p("SERVO_DSHOT_ESC") {
            Some(v) if dshot(p) && (v == 2.0 || v == 4.0) => Some(EscFirmware::BlheliS),
            // 1 and 3 cover BLHeli_32, AM32 and Kiss alike: no guess.
            _ => None,
        };
        Profile {
            cells,
            chemistry,
            capacity_mah: p("BATT_CAPACITY").filter(|c| *c > 0.0 && battery_monitor(p)),
            esc,
            frame_class: p("FRAME_CLASS").map(|v| v as u8),
            frame_type: p("FRAME_TYPE").map(|v| v as u8),
            ..Profile::default()
        }
    }

    /// Fills the fields the pilot hasn't entered from `seed`, and always
    /// takes the frame from it (the flight controller is the truth).
    pub fn filled_from(mut self, seed: &Profile) -> Profile {
        self.cells = self.cells.or(seed.cells);
        self.chemistry = self.chemistry.or(seed.chemistry);
        self.capacity_mah = self.capacity_mah.or(seed.capacity_mah);
        self.esc = self.esc.or(seed.esc);
        if seed.frame_class.is_some() {
            self.frame_class = seed.frame_class;
            self.frame_type = seed.frame_type;
        }
        self
    }

    /// The fields still to enter (take-off weight is optional).
    pub fn missing(&self) -> Vec<&'static str> {
        let mut out = Vec::new();
        let mut need = |empty: bool, name| {
            if empty {
                out.push(name);
            }
        };
        need(self.frame_mm.is_none(), "frame size");
        need(self.prop_in.is_none(), "prop size");
        need(self.blades.is_none(), "blade count");
        need(self.motor_kv.is_none(), "motor KV");
        need(self.esc.is_none(), "ESC firmware");
        need(self.cells.is_none() || self.chemistry.is_none(), "battery");
        need(self.capacity_mah.is_none(), "battery capacity");
        out
    }

    pub fn validate(&self) -> Result<(), String> {
        let range = |v: Option<f64>, lo: f64, hi: f64, what: &str| match v {
            Some(x) if !(lo..=hi).contains(&x) => Err(format!("{what} must be between {lo} and {hi}.")),
            _ => Ok(()),
        };
        range(self.frame_mm, 50.0, 2000.0, "Frame size (mm)")?;
        range(self.weight_g, 20.0, 50_000.0, "Take-off weight (g)")?;
        range(self.prop_in, 2.0, 40.0, "Prop size (inches)")?;
        range(self.blades.map(f64::from), 2.0, 8.0, "Blade count")?;
        range(self.motor_kv, 50.0, 10_000.0, "Motor KV")?;
        range(self.cells.map(f64::from), 1.0, 14.0, "Cell count")?;
        range(self.capacity_mah, 100.0, 100_000.0, "Battery capacity (mAh)")?;
        Ok(())
    }
}

/// Parameter changes the profile implies, which are also how it no longer
/// matches the vehicle: the battery range for voltage compensation, the
/// capacity, and the DShot ESC type.
pub fn implied_changes(param: impl Fn(&str) -> Option<f64>, profile: &Profile) -> Vec<ParamChange> {
    let p: Param = &param;
    let mut out = Vec::new();
    if let (Some(cells), Some(chem)) = (profile.cells, profile.chemistry) {
        let (full, empty) = chem.cell_range();
        let n = f64::from(cells);
        let round2 = |v: f64| (v * 100.0).round() / 100.0;
        out.extend(change(p, "MOT_BAT_VOLT_MAX", round2(full * n), format!("{cells}S {} full ({full} V per cell)", chem.name())));
        out.extend(change(p, "MOT_BAT_VOLT_MIN", round2(empty * n), format!("{cells}S {} empty ({empty} V per cell)", chem.name())));
    }
    if let Some(mah) = profile.capacity_mah.filter(|_| battery_monitor(p)) {
        out.extend(change(p, "BATT_CAPACITY", mah, format!("The pack's capacity, {mah:.0} mAh: for the remaining-capacity estimate and failsafes")));
    }
    if let Some([plain, edt]) = profile.esc.and_then(EscFirmware::dshot_esc).filter(|_| dshot(p)) {
        let now = p("SERVO_DSHOT_ESC");
        if now.is_some_and(|v| v != plain && v != edt) {
            let esc = profile.esc.map_or("", EscFirmware::name);
            out.extend(change(p, "SERVO_DSHOT_ESC", plain, format!("DShot commands and timing for {esc} ESCs")));
        }
    }
    out
}

/// A drone's profile as the pages show it: what's entered (filled from the
/// vehicle where empty), what's still missing, and the parameter changes it
/// implies.
#[derive(Debug, Clone, Serialize)]
pub struct View {
    pub profile: Profile,
    pub missing: Vec<&'static str>,
    pub changes: Vec<ParamChange>,
    /// Thrust against weight, when props, KV and battery are known.
    pub power: Option<Power>,
}

pub fn view(param: impl Fn(&str) -> Option<f64>, stored: &Profile) -> View {
    let p: Param = &param;
    let profile = stored.clone().filled_from(&Profile::seed(p));
    View { missing: profile.missing(), changes: implied_changes(p, &profile), power: power(p, &profile), profile }
}

/// A rough power estimate, and what the vehicle learned in flight.
#[derive(Debug, Clone, Serialize)]
pub struct Power {
    pub motors: u32,
    /// Static thrust at full throttle, per motor and in all, g.
    pub thrust_g_per_motor: f64,
    pub thrust_g: f64,
    pub thrust_to_weight: Option<f64>,
    /// Hover throttle the estimate expects (thrust share), 0-1.
    pub expected_hover: Option<f64>,
    /// MOT_THST_HOVER once the vehicle has learned it in flight.
    pub learned_hover: Option<f64>,
    pub status: crate::readiness::Status,
    pub verdict: String,
}

/// Typical thrust coefficient of a multicopter prop (pitch about half the
/// diameter), and the share of the no-load speed reached under load.
const THRUST_COEFFICIENT: f64 = 0.1;
const LOADED_SPEED: f64 = 0.8;
const AIR_DENSITY: f64 = 1.225;
const HOVER_DEFAULT: f64 = 0.35;

fn motor_count(frame_class: Option<u8>) -> u32 {
    match frame_class {
        Some(2 | 5) => 6,
        Some(3 | 4) => 8,
        Some(7) => 3,
        Some(12) => 12,
        _ => 4,
    }
}

/// Static thrust from the prop and the motors' loaded speed:
/// T = Ct × ρ × n² × D⁴ (n in turns per second, D in metres). Within about
/// a third of a thrust stand's figure; the learned hover throttle replaces it.
pub fn power(param: impl Fn(&str) -> Option<f64>, profile: &Profile) -> Option<Power> {
    use crate::readiness::Status;
    let p: Param = &param;
    let (prop, kv, cells, chem) = (profile.prop_in?, profile.motor_kv?, profile.cells?, profile.chemistry?);
    let volts = f64::from(cells) * chem.cell_range().0.min(4.2) * 0.9;
    let n = kv * volts * LOADED_SPEED / 60.0;
    let d = prop * 0.0254;
    let per_motor = THRUST_COEFFICIENT * AIR_DENSITY * n * n * d.powi(4) / 9.81 * 1000.0;
    let motors = motor_count(profile.frame_class);
    let thrust = per_motor * f64::from(motors);
    let tw = profile.weight_g.map(|w| thrust / w);
    let expected = profile.weight_g.map(|w| w / thrust);
    let learned = p("MOT_THST_HOVER").filter(|h| (*h - HOVER_DEFAULT).abs() > 1e-3 && p("MOT_HOVER_LEARN") != Some(0.0));
    let (status, verdict) = match (learned, tw) {
        (Some(h), _) if h <= 0.15 => (
            Status::Warn,
            format!("It hovers at {:.0}% throttle, near the bottom of the range: so much power that some motors drop to their minimum when it corrects, and it has little room to do so. A heavier pack, smaller props or lower-KV motors bring the hover up.", h * 100.0),
        ),
        (Some(h), _) if h >= 0.6 => (Status::Warn, format!("It hovers at {:.0}% throttle: little power left to climb, correct or fight wind. Lighten it or give it more thrust.", h * 100.0)),
        (Some(h), _) => (Status::Pass, format!("It hovers at {:.0}% throttle, learned in flight: a good margin both ways.", h * 100.0)),
        (None, Some(r)) if r < 2.0 => (Status::Warn, format!("About {r:.1}:1 thrust to weight: below 2:1 it hovers above half throttle with little margin. A rough estimate; the first flights tell.")),
        (None, Some(r)) if r > 6.0 => (Status::Warn, format!("About {r:.1}:1 thrust to weight: it will hover near the bottom of the throttle range, where motors drop to their minimum during corrections. A rough estimate; the first flights tell.")),
        (None, Some(r)) => (Status::Info, format!("About {r:.1}:1 thrust to weight: a usable margin. A rough estimate; the first flights tell.")),
        (None, None) => (Status::Info, "Enter the take-off weight to compare the thrust with it, or fly: the drone learns its hover throttle.".to_owned()),
    };
    Some(Power {
        motors,
        thrust_g_per_motor: per_motor.round(),
        thrust_g: thrust.round(),
        thrust_to_weight: tw,
        expected_hover: expected,
        learned_hover: learned,
        status,
        verdict,
    })
}

/// How a build changed, in words ("props 15″ × 3 → 15″ × 2").
pub fn describe_changes(before: &Profile, after: &Profile) -> Vec<String> {
    let mut out = Vec::new();
    let num = |v: Option<f64>| v.map_or_else(|| "?".to_owned(), crate::params::format_value);
    let props = |p: &Profile| p.prop_in.map(|d| format!("{}″{}", crate::params::format_value(d), p.blades.map_or_else(String::new, |b| format!(" × {b}"))));
    if (before.prop_in, before.blades) != (after.prop_in, after.blades) {
        out.push(format!("props {} → {}", props(before).unwrap_or_else(|| "?".into()), props(after).unwrap_or_else(|| "?".into())));
    }
    if before.motor_kv != after.motor_kv {
        out.push(format!("motors {} → {} KV", num(before.motor_kv), num(after.motor_kv)));
    }
    let pack = |p: &Profile| match (p.cells, p.chemistry) {
        (Some(c), Some(k)) => format!("{c}S {}{}", k.name(), p.capacity_mah.map_or_else(String::new, |m| format!(" {m:.0} mAh"))),
        _ => "?".to_owned(),
    };
    if (before.cells, before.chemistry, before.capacity_mah) != (after.cells, after.chemistry, after.capacity_mah) {
        out.push(format!("battery {} → {}", pack(before), pack(after)));
    }
    if before.esc != after.esc {
        let esc = |p: &Profile| p.esc.map_or("?", EscFirmware::name);
        out.push(format!("ESCs {} → {}", esc(before), esc(after)));
    }
    if before.weight_g != after.weight_g {
        out.push(format!("take-off weight {} → {} g", num(before.weight_g), num(after.weight_g)));
    }
    if before.frame_mm != after.frame_mm {
        out.push(format!("frame {} → {} mm", num(before.frame_mm), num(after.frame_mm)));
    }
    out
}

/// The build in effect at `when` ("YYYY-MM-DD HH:MM:SS" UTC): the last of
/// `builds` (each dated by `updated`, oldest first) saved by then.
pub fn build_at<'a>(builds: &'a [Profile], when: &str) -> Option<&'a Profile> {
    builds.iter().rfind(|b| b.updated.as_deref().is_some_and(|u| u <= when))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn vehicle(values: &[(&str, f64)]) -> HashMap<String, f64> {
        values.iter().map(|(k, v)| (k.to_string(), *v)).collect()
    }

    #[test]
    fn seeds_what_the_vehicle_says() {
        // The 15-inch quad: 8S LiPo by MOT_BAT_VOLT, Bluejay ESCs on DShot300.
        let m = vehicle(&[
            ("MOT_BAT_VOLT_MAX", 33.6),
            ("MOT_BAT_VOLT_MIN", 26.4),
            ("BATT_MONITOR", 4.0),
            ("BATT_CAPACITY", 10000.0),
            ("MOT_PWM_TYPE", 5.0),
            ("SERVO_DSHOT_ESC", 2.0),
            ("FRAME_CLASS", 1.0),
            ("FRAME_TYPE", 18.0),
        ]);
        let s = Profile::seed(|n| m.get(n).copied());
        assert_eq!((s.cells, s.chemistry, s.capacity_mah, s.esc), (Some(8), Some(Chemistry::LiPo), Some(10000.0), Some(EscFirmware::BlheliS)));
        assert_eq!((s.frame_class, s.frame_type), (Some(1), Some(18)));
        assert!(s.missing().contains(&"prop size") && !s.missing().contains(&"battery"));
        assert!(implied_changes(|n| m.get(n).copied(), &s).is_empty(), "a seed matches its vehicle");
    }

    #[test]
    fn ambiguous_or_missing_values_are_not_guessed() {
        let m = vehicle(&[("MOT_PWM_TYPE", 6.0), ("SERVO_DSHOT_ESC", 1.0), ("BATT_MONITOR", 0.0), ("BATT_CAPACITY", 3300.0), ("MOT_BAT_VOLT_MAX", 0.0)]);
        let s = Profile::seed(|n| m.get(n).copied());
        assert_eq!((s.esc, s.capacity_mah, s.cells), (None, None, None));
    }

    #[test]
    fn entered_values_win_except_the_frame() {
        let entered = Profile { cells: Some(6), chemistry: Some(Chemistry::LiIon), frame_type: Some(19), ..Profile::default() };
        let seed = Profile {
            cells: Some(4),
            chemistry: Some(Chemistry::LiPo),
            capacity_mah: Some(5000.0),
            frame_class: Some(1),
            frame_type: Some(18),
            ..Profile::default()
        };
        let p = entered.filled_from(&seed);
        assert_eq!((p.cells, p.chemistry, p.capacity_mah, p.frame_type), (Some(6), Some(Chemistry::LiIon), Some(5000.0), Some(18)));
    }

    #[test]
    fn a_pack_change_shows_as_changes() {
        // The bi-blade 15-inch on 6S Li-ion with BLHeli_32 ESCs, set up for 4S LiPo and BLHeli_S.
        let m = vehicle(&[
            ("MOT_BAT_VOLT_MAX", 16.8),
            ("MOT_BAT_VOLT_MIN", 13.2),
            ("BATT_MONITOR", 4.0),
            ("BATT_CAPACITY", 3300.0),
            ("MOT_PWM_TYPE", 5.0),
            ("SERVO_DSHOT_ESC", 2.0),
        ]);
        let profile =
            Profile { cells: Some(6), chemistry: Some(Chemistry::LiIon), capacity_mah: Some(8000.0), esc: Some(EscFirmware::Blheli32), ..Profile::default() };
        let changes: Vec<(String, f64)> = implied_changes(|n| m.get(n).copied(), &profile).into_iter().map(|c| (c.name, c.value)).collect();
        assert_eq!(
            changes,
            [
                ("MOT_BAT_VOLT_MAX".to_owned(), 24.6),
                ("MOT_BAT_VOLT_MIN".to_owned(), 16.8),
                ("BATT_CAPACITY".to_owned(), 8000.0),
                ("SERVO_DSHOT_ESC".to_owned(), 1.0)
            ]
        );
        // Extended DShot telemetry is a valid choice for the same ESCs.
        let mut edt = m.clone();
        edt.insert("SERVO_DSHOT_ESC".into(), 3.0);
        assert!(implied_changes(|n| edt.get(n).copied(), &profile).iter().all(|c| c.name != "SERVO_DSHOT_ESC"));
    }

    #[test]
    fn power_estimate_and_learned_hover() {
        // The 15-inch quad: 350 KV on 8S LiPo, 4970 g, learned hover 0.155.
        let profile = Profile {
            prop_in: Some(15.0),
            motor_kv: Some(350.0),
            cells: Some(8),
            chemistry: Some(Chemistry::LiPo),
            weight_g: Some(4970.0),
            frame_class: Some(1),
            ..Profile::default()
        };
        let none = |_: &str| None;
        let est = power(none, &profile).unwrap();
        // Thrust stands put a 15-inch prop on 350 KV / 8S at roughly 4-5 kg.
        assert!((3500.0..6000.0).contains(&est.thrust_g_per_motor), "{est:?}");
        assert_eq!(est.motors, 4);
        assert!(est.learned_hover.is_none() && est.thrust_to_weight.is_some());
        let m = vehicle(&[("MOT_THST_HOVER", 0.155), ("MOT_HOVER_LEARN", 2.0)]);
        let flown = power(|n| m.get(n).copied(), &profile).unwrap();
        assert_eq!(flown.learned_hover, Some(0.155));
        assert_eq!(flown.status, crate::readiness::Status::Pass);
        let m = vehicle(&[("MOT_THST_HOVER", 0.125), ("MOT_HOVER_LEARN", 2.0)]);
        assert_eq!(power(|n| m.get(n).copied(), &profile).unwrap().status, crate::readiness::Status::Warn, "the Matek quad's hover");
        // Not enough to estimate.
        assert!(power(none, &Profile { motor_kv: None, ..profile }).is_none());
    }

    #[test]
    fn build_changes_in_words_and_by_date() {
        let tri = Profile {
            prop_in: Some(15.0),
            blades: Some(3),
            cells: Some(8),
            chemistry: Some(Chemistry::LiPo),
            updated: Some("2026-11-01 10:00:00".into()),
            ..Profile::default()
        };
        let two = Profile { blades: Some(2), updated: Some("2026-11-20 09:00:00".into()), ..tri.clone() };
        assert_eq!(describe_changes(&tri, &two), ["props 15″ × 3 → 15″ × 2"]);
        assert!(describe_changes(&tri, &tri).is_empty());
        let builds = [tri.clone(), two.clone()];
        assert_eq!(build_at(&builds, "2026-11-15 12:00:00").and_then(|b| b.blades), Some(3));
        assert_eq!(build_at(&builds, "2026-11-22 12:00:00").and_then(|b| b.blades), Some(2));
        assert!(build_at(&builds, "2026-10-01 12:00:00").is_none());
    }

    #[test]
    fn validation_and_storage() {
        assert!(Profile { prop_in: Some(1.0), ..Profile::default() }.validate().unwrap_err().contains("Prop size"));
        assert!(Profile { blades: Some(2), weight_g: Some(4200.0), ..Profile::default() }.validate().is_ok());
        // Stored records from before the profile, and partial ones, read back.
        let p: Profile = serde_json::from_str(r#"{"prop_in": 15, "esc": "blheli_s"}"#).unwrap();
        assert_eq!((p.prop_in, p.esc, p.cells), (Some(15.0), Some(EscFirmware::BlheliS), None));
    }
}
