//! What the drone would do with the sticks where they are: the live radio
//! input read the way ArduPilot reads it (channel map, range, trim, dead zone,
//! reversal), and a check of each stick's channel and direction.

use serde::{Deserialize, Serialize};

use crate::setup::Param;

const ACRO: f64 = 1.0;
/// Modes where the throttle stick is thrust; in the others it is climb rate.
const THRUST_MODES: [f64; 2] = [0.0, ACRO];

/// The drone's reaction. Signs as ArduPilot has them: roll right, nose up and
/// turning right are positive.
#[derive(Debug, Clone, Serialize)]
pub struct Reaction {
    /// Stick positions as ArduPilot understands them, -1 to 1.
    pub roll: f64,
    pub pitch: f64,
    pub yaw: f64,
    /// 0 to 1.
    pub throttle: f64,
    /// Roll and pitch sticks set a turn rate (Acro), not a lean angle.
    pub acro: bool,
    /// Lean in degrees, or in Acro the rate in degrees per second.
    pub roll_to: f64,
    pub pitch_to: f64,
    /// Degrees per second.
    pub yaw_rate: f64,
    /// Climb rate in m/s, where the mode holds height; `None` for thrust.
    pub climb: Option<f64>,
}

/// A stick movement the check asks for.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Move {
    RollRight,
    PitchForward,
    YawRight,
    ThrottleUp,
}

#[derive(Debug, Clone, Serialize)]
pub struct Checked {
    /// "waiting" (nothing moved enough), "ok", "reversed" (the right channel,
    /// the wrong way) or "other" (another channel moved instead).
    pub result: &'static str,
    /// The channel ArduPilot listens to for this stick, and the one that moved.
    pub expected: u8,
    pub moved: Option<u8>,
    /// Every stick is back where it was at the start.
    pub rest: bool,
}

const MAP: [(&str, f64); 4] = [("RCMAP_ROLL", 1.0), ("RCMAP_PITCH", 2.0), ("RCMAP_THROTTLE", 3.0), ("RCMAP_YAW", 4.0)];

fn channel(p: Param, axis: usize) -> u8 {
    p(MAP[axis].0).unwrap_or(MAP[axis].1) as u8
}

fn reversed(p: Param, ch: u8) -> bool {
    p(&format!("RC{ch}_REVERSED")) == Some(1.0)
}

struct Range {
    v: f64,
    min: f64,
    max: f64,
    dz: f64,
    reversed: bool,
}

fn range(p: Param, live: &[u16], ch: u8) -> Option<Range> {
    let v = live.get((ch as usize).checked_sub(1)?).copied().filter(|v| *v > 0 && *v != u16::MAX)?;
    let num = |what: &str, default: f64| p(&format!("RC{ch}_{what}")).unwrap_or(default);
    Some(Range { v: v.into(), min: num("MIN", 1100.0), max: num("MAX", 1900.0), dz: num("DZ", 0.0), reversed: reversed(p, ch) })
}

/// A centred stick, as RC_Channel::pwm_to_angle_dz: reversal turns the sign
/// around the trim.
fn centred(p: Param, live: &[u16], ch: u8) -> f64 {
    let Some(r) = range(p, live, ch) else { return 0.0 };
    let trim = p(&format!("RC{ch}_TRIM")).unwrap_or(1500.0);
    let (high, low) = (trim + r.dz, trim - r.dz);
    let x = if r.v > high && r.max > high {
        (r.v - high) / (r.max - high)
    } else if r.v < low && low > r.min {
        (r.v - low) / (low - r.min)
    } else {
        0.0
    };
    x.clamp(-1.0, 1.0) * if r.reversed { -1.0 } else { 1.0 }
}

/// PWM to 0-1 from the bottom, as RC_Channel::pwm_to_range_dz.
fn from_bottom(r: &Range, v: f64) -> f64 {
    let v = v.clamp(r.min, r.max.max(r.min));
    let v = if r.reversed { r.max - (v - r.min) } else { v };
    let low = r.min + r.dz;
    if v > low && r.max > low {
        (v - low) / (r.max - low)
    } else {
        0.0
    }
}

/// ArduPilot's input_expo: softer around the centre.
fn expo(x: f64, e: f64) -> f64 {
    if e < 0.95 {
        (1.0 - e) * x / (1.0 - e * x.abs())
    } else {
        x
    }
}

/// `mode` is the flight mode the mode switch selects.
pub fn reaction(param: impl Fn(&str) -> Option<f64>, live: &[u16], mode: Option<f64>) -> Reaction {
    let p: Param = &param;
    let [roll, pitch, yaw] = [0, 1, 3].map(|axis| centred(p, live, channel(p, axis)));
    let acro = mode == Some(ACRO);
    let (roll_to, pitch_to) = if acro {
        let (rate, e) = (p("ACRO_RP_RATE").unwrap_or(360.0), p("ACRO_RP_EXPO").unwrap_or(0.0));
        (rate * expo(roll, e), rate * expo(pitch, e))
    } else {
        // Degrees since 4.7, hundredths of a degree before.
        let limit = p("ATC_ANGLE_MAX").or(p("ANGLE_MAX").map(|a| a / 100.0)).unwrap_or(30.0);
        // Both together lean no further than one alone.
        let k = limit / roll.hypot(pitch).max(1.0);
        (roll * k, pitch * k)
    };
    let (rate, e) = if acro { ("ACRO_Y_RATE", "ACRO_Y_EXPO") } else { ("PILOT_Y_RATE", "PILOT_Y_EXPO") };
    let yaw_rate = p(rate).or(p("ACRO_Y_RATE")).unwrap_or(202.5) * expo(yaw, p(e).unwrap_or(0.0));

    let thr = range(p, live, channel(p, 2));
    let throttle = thr.as_ref().map_or(0.0, |r| from_bottom(r, r.v));
    let climb = thr.filter(|_| mode.is_some_and(|m| !THRUST_MODES.contains(&m))).map(|r| {
        let mid = from_bottom(&r, (r.min + r.max) / 2.0);
        let dz = p("THR_DZ").unwrap_or(100.0) / 1000.0;
        // m/s since 4.7, cm/s before; no value for down means the same as up.
        let speed = |new: &str, old: &str| p(new).or(p(old).map(|v| v / 100.0)).filter(|v| *v > 0.0);
        let up = speed("PILOT_SPD_UP", "PILOT_SPEED_UP").unwrap_or(2.5);
        let down = speed("PILOT_SPD_DN", "PILOT_SPEED_DN").unwrap_or(up);
        if throttle > mid + dz {
            up * (throttle - mid - dz) / (1.0 - mid - dz)
        } else if throttle < mid - dz {
            down * (throttle - mid + dz) / (mid - dz)
        } else {
            0.0
        }
    });
    Reaction { roll, pitch, yaw, throttle, acro, roll_to, pitch_to, yaw_rate, climb }
}

/// Moving less than this (µs) may be a wobble.
const MOVED: i32 = 250;
const AT_REST: i32 = 80;

/// Compares the sticks with `start` (centred, throttle down), after the pilot
/// was asked for `wanted`.
pub fn check(param: impl Fn(&str) -> Option<f64>, start: &[u16], live: &[u16], wanted: Move) -> Checked {
    let p: Param = &param;
    let (axis, sign) = match wanted {
        Move::RollRight => (0, 1),
        // Low is nose down.
        Move::PitchForward => (1, -1),
        Move::ThrottleUp => (2, 1),
        Move::YawRight => (3, 1),
    };
    let expected = channel(p, axis);
    let sticks: Vec<u8> = (0..4).map(|a| channel(p, a)).collect();
    let mode_channel = p("FLTMODE_CH").unwrap_or(5.0) as u8;
    // A switch flipped meanwhile isn't a stick.
    let candidate = |ch: u8| sticks.contains(&ch) || (ch != mode_channel && p(&format!("RC{ch}_OPTION")).unwrap_or(0.0) == 0.0);
    let delta = |ch: u8| -> i32 {
        let at = |v: &[u16]| v.get(ch as usize - 1).copied().filter(|v| *v > 0 && *v != u16::MAX).map(i32::from);
        at(live).zip(at(start)).map_or(0, |(now, was)| now - was)
    };
    let most = (1..=16u8).filter(|ch| candidate(*ch)).max_by_key(|ch| delta(*ch).abs()).filter(|ch| delta(*ch).abs() >= MOVED);
    let rest = sticks.iter().all(|ch| delta(*ch).abs() < AT_REST);
    // Sticks share a gimbal: the other axis may wander along.
    let own = delta(expected);
    let right_one = own.abs() >= MOVED && most.is_some_and(|m| own.abs() * 10 >= delta(m).abs() * 6);
    let (result, moved) = if right_one {
        let way = own.signum() * if reversed(p, expected) { -1 } else { 1 };
        (if way == sign { "ok" } else { "reversed" }, Some(expected))
    } else if most.is_some() {
        ("other", most)
    } else {
        ("waiting", None)
    };
    Checked { result, expected, moved, rest }
}

/// What a finished check depends on: when it changes, check again.
pub fn signature(param: impl Fn(&str) -> Option<f64>) -> String {
    (0..4)
        .map(|axis| {
            let ch = channel(&param, axis);
            let n = |what: &str| param(&format!("RC{ch}_{what}")).unwrap_or(-1.0);
            format!("{ch}/{}/{}/{}/{}", n("MIN"), n("MAX"), n("TRIM"), u8::from(reversed(&param, ch)))
        })
        .collect::<Vec<_>>()
        .join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn quad() -> HashMap<String, f64> {
        let mut m: HashMap<String, f64> =
            [("ANGLE_MAX", 3000.0), ("PILOT_SPEED_UP", 250.0), ("ACRO_RP_RATE", 360.0), ("ACRO_RP_EXPO", 0.3), ("FLTMODE_CH", 6.0)]
                .into_iter()
                .map(|(k, v)| (k.to_owned(), v))
                .collect();
        for ch in 1..=8 {
            for (what, v) in [("MIN", 1000.0), ("MAX", 2000.0), ("TRIM", if ch == 3 { 1000.0 } else { 1500.0 }), ("DZ", 20.0), ("REVERSED", 0.0)] {
                m.insert(format!("RC{ch}_{what}"), v);
            }
        }
        m
    }
    const START: [u16; 8] = [1500, 1500, 1000, 1500, 1000, 1500, 1000, 1000];

    fn with(changes: &[(usize, u16)]) -> [u16; 8] {
        let mut v = START;
        changes.iter().for_each(|(ch, x)| v[ch - 1] = *x);
        v
    }

    #[test]
    fn reacts_as_ardupilot_reads_the_sticks() {
        let mut m = quad();
        let r = |m: &HashMap<String, f64>, live: &[u16], mode: f64| reaction(|n| m.get(n).copied(), live, Some(mode));
        // Low pitch is nose down; the angle limit is reached at the end.
        assert_eq!(r(&m, &with(&[(2, 1000)]), 0.0).pitch_to, -30.0);
        // An FPV transmitter sends high for forward: nose up until reversed.
        assert_eq!(r(&m, &with(&[(2, 2000)]), 0.0).pitch_to, 30.0);
        m.insert("RC2_REVERSED".into(), 1.0);
        assert_eq!(r(&m, &with(&[(2, 2000)]), 0.0).pitch_to, -30.0);
        // Inside the dead zone nothing happens, also with the trim off centre.
        m.insert("RC2_TRIM".into(), 1530.0);
        assert_eq!(r(&m, &with(&[(2, 1540)]), 0.0).pitch, 0.0);
        assert_eq!(r(&m, &with(&[(2, 2000)]), 0.0).pitch, -1.0);
        // Degrees since 4.7. Both sticks together stay within the limit.
        m.insert("ATC_ANGLE_MAX".into(), 45.0);
        let both = r(&m, &with(&[(1, 2000), (2, 2000)]), 0.0);
        assert!((both.roll_to.hypot(both.pitch_to) - 45.0).abs() < 1e-9, "{both:?}");
        // Acro: a rate, softer around the centre.
        let half = r(&m, &with(&[(1, 1760)]), 1.0);
        assert!(half.acro && half.roll == 0.5 && (half.roll_to - 360.0 * 0.35 / 0.85).abs() < 1e-9, "{half:?}");
        // Throttle: thrust in Stabilize, climb rate in AltHold, middle holds.
        assert_eq!(r(&m, &with(&[(3, 2000)]), 0.0).climb, None);
        let climb = |live: &[u16]| r(&m, live, 2.0).climb.unwrap();
        assert!((climb(&with(&[(3, 2000)])) - 2.5).abs() < 1e-9);
        assert_eq!(climb(&with(&[(3, 1500)])), 0.0);
        assert!((climb(&START) + 2.5).abs() < 1e-9);
        // No signal: level.
        assert_eq!(r(&m, &[0; 8], 0.0).throttle, 0.0);
    }

    #[test]
    fn finds_wrong_directions_and_channels() {
        let mut m = quad();
        let c = |m: &HashMap<String, f64>, live: &[u16], w: Move| check(|n| m.get(n).copied(), &START, live, w);
        assert_eq!(c(&m, &with(&[(1, 1600)]), Move::RollRight).result, "waiting");
        assert_eq!(c(&m, &with(&[(1, 1900), (2, 1700)]), Move::RollRight).result, "ok");
        // Pushed forward, the transmitter sends high.
        let forward = with(&[(2, 1950)]);
        assert_eq!(c(&m, &forward, Move::PitchForward).result, "reversed");
        m.insert("RC2_REVERSED".into(), 1.0);
        assert_eq!(c(&m, &forward, Move::PitchForward).result, "ok");
        // Throttle on channel 1 (TAER): another channel than ArduPilot's.
        let taer = c(&m, &with(&[(1, 1950)]), Move::ThrottleUp);
        assert_eq!((taer.result, taer.expected, taer.moved), ("other", 3, Some(1)));
        // The mode switch and a switch with a function aren't sticks.
        m.insert("RC7_OPTION".into(), 153.0);
        let switches = c(&m, &with(&[(6, 2000), (7, 2000)]), Move::YawRight);
        assert!(switches.result == "waiting" && switches.rest, "{switches:?}");
    }

    #[test]
    fn a_change_asks_for_the_check_again() {
        let mut m = quad();
        let before = signature(|n| m.get(n).copied());
        m.insert("ANGLE_MAX".into(), 4500.0);
        assert_eq!(before, signature(|n| m.get(n).copied()));
        m.insert("RC2_REVERSED".into(), 1.0);
        assert_ne!(before, signature(|n| m.get(n).copied()));
    }
}
