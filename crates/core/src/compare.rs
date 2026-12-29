//! Comparing flights: several logs side by side against a reference flight,
//! with the parameter changes between them, what changed in words, and the
//! noise spectra and step responses overlaid.

use std::sync::Arc;

use serde::Serialize;

use crate::history::{self, FlightSummary};
use crate::log::Log;
use crate::noise::{self, NoiseReport};
use crate::pid::{self, PidReport};

/// One flight's analyses, worked out once (they are the slow part).
#[derive(Debug, Clone)]
pub struct Flight {
    pub label: String,
    pub summary: FlightSummary,
    pub noise: Option<Arc<NoiseReport>>,
    pub pid: Option<Arc<PidReport>>,
    /// Median throttle output while flying, 0-1.
    pub hover_throttle: Option<f64>,
    /// Mean output of each motor while flying, 0-1, in motor order.
    pub motors: Vec<f64>,
}

/// Analyses a log for comparing.
pub fn analyse(log: &Log, label: impl Into<String>) -> Flight {
    let noise = noise::analyse(log).ok();
    let pid = pid::analyse(log).ok();
    let summary = history::summarize_with(log, noise.as_ref(), pid.as_ref());
    let (flight, _) = log.flight();
    let in_flight = |t: f64| flight.iter().any(|i| t >= i.start && t <= i.end);
    let hover_throttle = log.table("CTUN").and_then(|t| {
        let (time, tho) = (t.time_s()?, t.num("ThO")?);
        let v: Vec<f64> = time.iter().zip(tho).filter(|(t, v)| in_flight(**t) && v.is_finite() && **v > 0.0).map(|(_, v)| *v).collect();
        crate::stats::median(&v)
    });
    let motors = motor_outputs(log, &in_flight);
    Flight { label: label.into(), summary, noise: noise.map(Arc::new), pid: pid.map(Arc::new), hover_throttle, motors }
}

/// Mean output of the outputs set to motors 1-8 (SERVOn_FUNCTION 33-40), in
/// motor order, scaled from MOT_PWM_MIN-MAX to 0-1.
fn motor_outputs(log: &Log, in_flight: &dyn Fn(f64) -> bool) -> Vec<f64> {
    let Some(rcou) = log.table("RCOU") else { return vec![] };
    let Some(time) = rcou.time_s() else { return vec![] };
    let (lo, hi) = (log.param("MOT_PWM_MIN").filter(|v| *v > 0.0).unwrap_or(1000.0), log.param("MOT_PWM_MAX").filter(|v| *v > 0.0).unwrap_or(2000.0));
    let mut by_motor: Vec<(u32, f64)> = Vec::new();
    for out in 1..=16u32 {
        let Some(func) = log.param(&format!("SERVO{out}_FUNCTION")) else { continue };
        if !(33.0..=40.0).contains(&func) {
            continue;
        }
        let Some(values) = rcou.num(&format!("C{out}")) else { continue };
        let flying: Vec<f64> = time.iter().zip(values).filter(|(t, v)| in_flight(**t) && **v > 900.0).map(|(_, v)| (v - lo) / (hi - lo)).collect();
        if !flying.is_empty() {
            by_motor.push((func as u32 - 32, flying.iter().sum::<f64>() / flying.len() as f64));
        }
    }
    by_motor.sort_by_key(|(m, _)| *m);
    by_motor.into_iter().map(|(_, v)| v).collect()
}

#[derive(Debug, Clone, Serialize)]
pub struct AxisCard {
    pub axis: String,
    pub overshoot_pct: Option<f64>,
    pub rise_ms: Option<f64>,
    pub delay_ms: Option<f64>,
    pub oscillation_hz: Option<f64>,
}

/// One flight's numbers, side by side with the others.
#[derive(Debug, Clone, Serialize)]
pub struct Card {
    pub label: String,
    pub flight_s: f64,
    pub vibration: Option<f64>,
    pub noise_pre: Option<f64>,
    pub noise_post: Option<f64>,
    pub hover_hz: Option<f64>,
    pub hover_throttle: Option<f64>,
    pub motors: Vec<f64>,
    /// (highest - lowest) / mean motor output, %.
    pub motor_spread_pct: Option<f64>,
    pub autotune: bool,
    pub axes: Vec<AxisCard>,
}

/// One compared flight against the reference.
#[derive(Debug, Clone, Serialize)]
pub struct Against {
    pub index: usize,
    /// Tuning parameters that differ: (name, reference, this flight).
    pub changes: Vec<(String, Option<f64>, Option<f64>)>,
    /// What changed, in words, biggest first.
    pub findings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Comparison {
    pub reference: usize,
    pub cards: Vec<Card>,
    pub against: Vec<Against>,
    pub noise_svg: Option<String>,
    pub steps_svg: Option<String>,
}

fn spread(motors: &[f64]) -> Option<f64> {
    if motors.len() < 2 {
        return None;
    }
    let mean = motors.iter().sum::<f64>() / motors.len() as f64;
    let (lo, hi) = motors.iter().fold((f64::MAX, f64::MIN), |(a, b), v| (a.min(*v), b.max(*v)));
    (mean > 0.0).then_some((hi - lo) / mean * 100.0)
}

fn card(f: &Flight) -> Card {
    let axes = f
        .pid
        .as_ref()
        .map(|p| {
            p.axes
                .iter()
                .map(|a| AxisCard {
                    axis: a.axis.to_owned(),
                    overshoot_pct: a.step.as_ref().map(|s| s.overshoot_pct),
                    rise_ms: a.step.as_ref().and_then(|s| s.rise_ms),
                    delay_ms: a.step.as_ref().and_then(|s| s.delay_ms),
                    oscillation_hz: a.oscillation.as_ref().map(|o| o.freq_hz),
                })
                .collect()
        })
        .unwrap_or_default();
    Card {
        label: f.label.clone(),
        flight_s: f.summary.flight_s,
        vibration: f.summary.vibration,
        noise_pre: f.summary.noise_pre,
        noise_post: f.summary.noise_post,
        hover_hz: f.summary.hover_hz,
        hover_throttle: f.hover_throttle,
        motor_spread_pct: spread(&f.motors),
        motors: f.motors.clone(),
        autotune: f.summary.autotune,
        axes,
    }
}

/// Relative change, %.
fn pct(before: f64, after: f64) -> f64 {
    (after - before) / before.abs().max(1e-9) * 100.0
}

/// What changed from the reference to this flight, in words.
fn findings(r: &Card, c: &Card, changes: &[(String, Option<f64>, Option<f64>)]) -> Vec<String> {
    let mut out: Vec<(f64, String)> = Vec::new();
    let changed = |prefix: &str| changes.iter().any(|(n, ..)| n.starts_with(prefix));
    let filters_changed = changed("INS_HNTCH") || changed("INS_HNTC2") || changed("INS_GYRO_FILTER");
    let because_filters = if filters_changed { crate::t!("compare-after-filter-changes") } else { String::new() };

    let noise = match (r.noise_post, c.noise_post) {
        (Some(a), Some(b)) => Some((a, b, crate::t!("compare-after-filters"))),
        _ => r.noise_pre.zip(c.noise_pre).map(|(a, b)| (a, b, crate::t!("compare-before-filters"))),
    };
    if let Some((a, b, what)) = noise {
        let p = pct(a, b);
        if p.abs() >= 10.0 {
            out.push((
                p.abs(),
                crate::t!(
                    "compare-gyro-noise",
                    what = what.clone(),
                    a = crate::i18n::num(a, 1),
                    b = crate::i18n::num(b, 1),
                    p = format!("{p:+.0}"),
                    why = because_filters.clone()
                ),
            ));
        }
    }
    if let (Some(a), Some(b)) = (r.vibration, c.vibration) {
        let p = pct(a, b);
        if p.abs() >= 20.0 {
            out.push((p.abs() * 0.8, crate::t!("compare-vibration", a = crate::i18n::num(a, 0), b = crate::i18n::num(b, 0), p = format!("{p:+.0}"))));
        }
    }
    for ca in &c.axes {
        let Some(ra) = r.axes.iter().find(|a| a.axis == ca.axis) else { continue };
        let gains = changed(&format!("ATC_RAT_{}", axis_param(&ca.axis))) || changed(&format!("ATC_ANG_{}", axis_param(&ca.axis)));
        let why = if gains { crate::t!("compare-after-gain-changes", v1 = axis_name(&ca.axis, false)) } else { String::new() };
        if let (Some(a), Some(b)) = (ra.overshoot_pct, ca.overshoot_pct) {
            if (b - a).abs() >= 5.0 {
                out.push((
                    (b - a).abs() * 2.0,
                    crate::t!(
                        "compare-overshoot",
                        v1 = axis_name(&ca.axis, true),
                        a = crate::i18n::num(a, 0),
                        b = crate::i18n::num(b, 0),
                        why = why.to_string()
                    ),
                ));
            }
        }
        if let (Some(a), Some(b)) = (ra.delay_ms, ca.delay_ms) {
            if (b - a).abs() >= 3.0 {
                out.push((
                    (b - a).abs() * 3.0,
                    crate::t!(
                        "compare-delay-ms",
                        v1 = axis_name(&ca.axis, true),
                        a = crate::i18n::num(a, 0),
                        b = crate::i18n::num(b, 0),
                        v2 = (if filters_changed { because_filters.to_owned() } else { why.clone() }).to_string()
                    ),
                ));
            }
        }
        if let (Some(a), Some(b)) = (ra.rise_ms, ca.rise_ms) {
            if (b - a).abs() >= 10.0 && pct(a, b).abs() >= 15.0 {
                out.push((
                    (b - a).abs(),
                    crate::t!(
                        "compare-rise-time-ms",
                        v1 = axis_name(&ca.axis, true),
                        a = crate::i18n::num(a, 0),
                        b = crate::i18n::num(b, 0),
                        why = why.to_string()
                    ),
                ));
            }
        }
        match (ra.oscillation_hz, ca.oscillation_hz) {
            (None, Some(f)) => {
                out.push((90.0, crate::t!("compare-now-oscillates-hz", v1 = axis_name(&ca.axis, true), f = crate::i18n::num(f, 0), why = why.to_string())))
            }
            (Some(f), None) => {
                out.push((80.0, crate::t!("compare-oscillation-hz-gone", v1 = axis_name(&ca.axis, false), f = crate::i18n::num(f, 0), why = why.to_string())))
            }
            _ => {}
        }
    }
    if let (Some(a), Some(b)) = (r.hover_throttle, c.hover_throttle) {
        if (b - a).abs() >= 0.02 {
            out.push((
                (b - a).abs() * 300.0,
                crate::t!("compare-hover-throttle-different-pack", v1 = crate::i18n::num(a * 100.0, 0), v2 = crate::i18n::num(b * 100.0, 0)),
            ));
        }
    }
    if let (Some(a), Some(b)) = (r.motor_spread_pct, c.motor_spread_pct) {
        if (b - a).abs() >= 5.0 {
            out.push(((b - a).abs(), crate::t!("compare-motor-balance-outputs-apart", a = crate::i18n::num(a, 0), b = crate::i18n::num(b, 0))));
        }
    }
    if c.autotune {
        out.push((1.0, crate::t!("compare-flight-includes-autotune-step")));
    }
    if out.is_empty() {
        out.push((0.0, crate::t!("compare-no-clear-difference-from")));
    }
    out.sort_by(|a, b| b.0.total_cmp(&a.0));
    out.into_iter().map(|(_, s)| s).collect()
}

fn axis_param(axis: &str) -> &'static str {
    match axis {
        "roll" => "RLL",
        "pitch" => "PIT",
        _ => "YAW",
    }
}

/// "roll" as "roll" or "Roll", in the chosen language.
fn axis_name(axis: &str, capital: bool) -> String {
    let id = format!("compare-axis-{axis}{}", if capital { "-cap" } else { "" });
    let name = crate::t!(&id);
    if name == id {
        axis.to_owned()
    } else {
        name
    }
}

/// Compares `flights` with the one at `reference`.
pub fn compare(flights: &[Flight], reference: usize) -> Result<Comparison, String> {
    if flights.len() < 2 {
        return Err(crate::t!("compare-pick-least-two-flights"));
    }
    let reference = reference.min(flights.len() - 1);
    let cards: Vec<Card> = flights.iter().map(card).collect();
    let r = &flights[reference];
    let against = flights
        .iter()
        .enumerate()
        .filter(|(i, _)| *i != reference)
        .map(|(i, f)| {
            let changes = history::changes(&r.summary, &f.summary);
            Against { index: i, findings: findings(&cards[reference], &cards[i], &changes), changes }
        })
        .collect();

    // Overlays, with the reference drawn first (and in the first colour).
    let order: Vec<usize> = std::iter::once(reference).chain((0..flights.len()).filter(|i| *i != reference)).collect();
    let spectra: Vec<(&str, &noise::Spectrum, bool, Vec<f64>)> = order
        .iter()
        .filter_map(|i| {
            let f = &flights[*i];
            let n = f.noise.as_ref()?;
            let notches = n.notches.iter().filter_map(|x| x.hover_center_hz).collect();
            Some(match &n.post {
                Some(post) => (f.label.as_str(), post, true, notches),
                None => (f.label.as_str(), &n.pre, false, notches),
            })
        })
        .collect();
    let noise_svg = (spectra.len() >= 2).then(|| crate::plot::render_noise_overlay(&spectra));
    let axes: Vec<crate::plot::AxisCurves> = ["roll", "pitch", "yaw"]
        .into_iter()
        .map(|axis| {
            let curves = order
                .iter()
                .enumerate()
                .filter_map(|(slot, i)| {
                    let f = &flights[*i];
                    let step = f.pid.as_ref()?.axes.iter().find(|a| a.axis == axis)?.step.as_ref()?;
                    Some((slot, f.label.as_str(), step))
                })
                .collect::<Vec<_>>();
            (axis, curves)
        })
        .filter(|(_, c)| c.len() >= 2)
        .collect();
    let steps_svg = (!axes.is_empty()).then(|| crate::plot::render_steps_overlay(&axes));
    Ok(Comparison { reference, cards, against, noise_svg, steps_svg })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn axis(name: &str, overshoot: f64, delay: f64) -> AxisCard {
        AxisCard { axis: name.into(), overshoot_pct: Some(overshoot), rise_ms: Some(60.0), delay_ms: Some(delay), oscillation_hz: None }
    }

    fn base() -> Card {
        Card {
            label: "a".into(),
            flight_s: 300.0,
            vibration: Some(11.0),
            noise_pre: Some(8.0),
            noise_post: Some(3.2),
            hover_hz: Some(60.0),
            hover_throttle: Some(0.16),
            motors: vec![0.2, 0.2, 0.2, 0.2],
            motor_spread_pct: Some(4.0),
            autotune: false,
            axes: vec![axis("roll", 16.0, 52.0), axis("pitch", 26.0, 52.0)],
        }
    }

    #[test]
    fn findings_name_what_changed_and_why() {
        let r = base();
        let mut c = base();
        c.noise_post = Some(1.9);
        c.axes[1] = axis("pitch", 9.0, 47.0);
        let changes = vec![("INS_HNTCH_FREQ".to_owned(), Some(80.0), Some(45.0)), ("ATC_RAT_PIT_P".to_owned(), Some(0.135), Some(0.046))];
        let f = findings(&r, &c, &changes);
        assert!(f.iter().any(|s| s.starts_with("Gyro noise after the filters: 3.2 → 1.9") && s.contains("after the filter changes")), "{f:?}");
        assert!(f.iter().any(|s| s == "Pitch overshoot: 26% → 9% after the pitch gain changes."), "{f:?}");
        assert!(f.iter().any(|s| s.starts_with("Pitch delay: 52 → 47 ms")), "{f:?}");
        // The same flight twice: nothing to say.
        assert_eq!(findings(&r, &base(), &[]), ["No clear difference from the reference flight."]);
    }

    #[test]
    fn needs_two_flights_and_spreads_motors() {
        assert!(compare(&[], 0).is_err());
        assert_eq!(spread(&[0.18, 0.22, 0.2, 0.2]).map(|v| v.round()), Some(20.0));
        assert_eq!(spread(&[0.2]), None);
    }

    #[test]
    fn compares_two_synthetic_flights() {
        use crate::synth::{sample_flight, Preset};
        let a = analyse(&Log::from_bytes(&sample_flight(Preset::DefaultLogging)), "default logging");
        let b = analyse(&Log::from_bytes(&sample_flight(Preset::Ready)), "tuning logs");
        let c = compare(&[a, b], 0).unwrap();
        assert_eq!((c.reference, c.cards.len(), c.against.len()), (0, 2, 1));
        assert_eq!(c.against[0].index, 1);
        assert!(!c.against[0].findings.is_empty());
    }
}
