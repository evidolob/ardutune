//! Basic vehicle configuration: frame, ESCs and motors, board orientation
//! and battery monitor on one page, with checks and a diagram of the
//! chosen quad layout.

use serde::Serialize;

use crate::form::{setting, Group};
use crate::motors::{self, Position};
use crate::readiness::Status;
use crate::setup::{frame_type_name, int, motor_count, Param};

#[derive(Debug, Clone, Serialize)]
pub struct Check {
    pub status: Status,
    pub title: String,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct View {
    pub groups: Vec<Group>,
    pub checks: Vec<Check>,
    /// Quad layouts by FRAME_TYPE, for the diagram of the chosen one.
    pub previews: Vec<(i64, Vec<Position>)>,
    /// Bitmask of the outputs driving motors (SERVOn_FUNCTION 33…).
    pub motor_mask: u32,
}

fn check(status: Status, title: impl Into<String>, detail: impl Into<String>) -> Check {
    Check { status, title: title.into(), detail: detail.into() }
}

/// Outputs (bit n-1 for SERVOn) that drive motors.
fn motor_outputs(p: Param) -> u32 {
    (1..=16u32).filter(|ch| p(&format!("SERVO{ch}_FUNCTION")).is_some_and(|f| (33.0..=44.0).contains(&f))).fold(0, |m, ch| m | (1 << (ch - 1)))
}

fn outputs_list(mask: u32) -> String {
    let list: Vec<String> = (1..=16).filter(|ch| mask & (1 << (ch - 1)) != 0).map(|ch| ch.to_string()).collect();
    list.join(", ")
}

pub fn view(param: impl Fn(&str) -> Option<f64>) -> View {
    let p: Param = &param;
    let mask = motor_outputs(p);
    let class = int(p, "FRAME_CLASS").unwrap_or(0);
    let frame_type = int(p, "FRAME_TYPE").unwrap_or(-1);

    let mut frame = Vec::new();
    // Multirotor classes; helicopters and scripting frames are set up elsewhere.
    let classes: Vec<(f64, String)> = std::iter::once((0.0, crate::t!("config-set")))
        .chain(
            [(1.0, "Quad"), (2.0, "Hexa"), (3.0, "Octa"), (4.0, "OctaQuad (X)"), (5.0, "Y6"), (7.0, "Tri"), (12.0, "DodecaHexa"), (14.0, "Deca")]
                .iter()
                .map(|(v, n)| (*v, (*n).to_owned())),
        )
        .collect();
    frame.extend(setting(p, "FRAME_CLASS", "Frame", "").map(|s| s.choices(classes)));
    frame.extend(setting(p, "FRAME_TYPE", "Layout", "").map(|s| {
        let named = s
            .options
            .iter()
            .map(|(v, n)| {
                let name = match *v as i64 {
                    1 => crate::t!("config-x-props"),
                    3 => crate::t!("config-h-x-props-out"),
                    12 => crate::t!("config-betaflight-x-props"),
                    18 => crate::t!("config-betaflight-x-reversed-props"),
                    t if frame_type_name(t) != "other" => frame_type_name(t).to_owned(),
                    _ => n.clone(),
                };
                (*v, name)
            })
            .collect();
        s.choices(named).help(crate::t!("config-props-front-motors-spin"))
    }));

    let mut esc = Vec::new();
    esc.extend(setting(p, "MOT_PWM_TYPE", crate::t!("config-esc-protocol"), "").map(|s| s.help(crate::t!("config-dshot-current-blheli-am"))));
    esc.extend(setting(p, "SERVO_DSHOT_ESC", crate::t!("config-esc-firmware"), "").map(|s| s.help(crate::t!("config-lets-ardupilot-reverse-motors"))));
    if mask != 0 {
        let on = crate::t!("config-motor-outputs", v1 = (outputs_list(mask)).to_string());
        esc.extend(
            setting(p, "SERVO_BLH_BDMASK", crate::t!("config-bidirectional-dshot"), "")
                .map(|s| s.choices(vec![(0.0, crate::t!("config-off")), (f64::from(mask), on)]).help(crate::t!("config-escs-report-rpm-signal"))),
        );
    }
    esc.extend(setting(p, "SERVO_BLH_POLES", crate::t!("config-motor-poles"), "magnets").map(|s| s.help(crate::t!("config-count-magnets-bell-most"))));
    esc.extend(setting(p, "MOT_SPIN_ARM", crate::t!("config-spin-when-armed"), "0-1").map(|s| s.help(crate::t!("config-throttle-motors-idle-once"))));
    esc.extend(setting(p, "MOT_SPIN_MIN", crate::t!("config-spin-minimum"), "0-1").map(|s| s.help(crate::t!("config-lowest-throttle-flight-high"))));

    // ESC configuration passthrough: AM32, Bluejay and BLHeli tools reach the
    // ESCs through the flight controller's USB port.
    let mut passthrough = Vec::new();
    passthrough.extend(setting(p, "SERVO_BLH_AUTO", crate::t!("config-esc-passthrough"), "").map(|s| {
        s.choices(vec![(0.0, crate::t!("config-off")), (1.0, crate::t!("config-motor-outputs-2"))]).help(crate::t!("config-lets-esc-configuration-tools"))
    }));
    passthrough
        .extend(setting(p, "SERVO_BLH_PORT", crate::t!("config-passthrough-connection"), "").map(|s| s.help(crate::t!("config-console-usb-port-telemetry"))));

    let mut board = Vec::new();
    board.extend(setting(p, "AHRS_ORIENTATION", crate::t!("config-board-orientation"), "").map(|s| s.help(crate::t!("config-how-flight-controller-mounted"))));

    let mut battery = Vec::new();
    battery.extend(setting(p, "BATT_MONITOR", crate::t!("config-battery-monitor"), "").map(|s| s.help(crate::t!("config-analog-voltage-current-most"))));
    battery.extend(setting(p, "BATT_CAPACITY", crate::t!("config-capacity"), "mAh"));

    let groups: Vec<Group> = [
        (crate::t!("config-group-frame"), frame),
        (crate::t!("config-escs-motors"), esc),
        (crate::t!("config-esc-configuration"), passthrough),
        (crate::t!("config-group-board"), board),
        (crate::t!("config-group-battery"), battery),
    ]
    .into_iter()
    .filter(|(_, s)| !s.is_empty())
    .map(|(title, settings)| Group { title, settings })
    .collect();

    let mut checks = Vec::new();
    if class == 0 {
        checks.push(check(Status::Fail, crate::t!("config-frame-isn-t-set"), crate::t!("config-choose-frame-layout-write")));
    }
    if class == 1 && frame_type == 19 {
        checks.push(check(Status::Fail, crate::t!("config-layout-y-quad"), crate::t!("config-y-has-two-motors")));
    }
    if let Some(n) = motor_count(class) {
        let have = mask.count_ones() as usize;
        if have < n {
            checks.push(check(
                Status::Fail,
                crate::t!("config-only-motors-have-output", have = have.to_string(), n = n.to_string()),
                crate::t!("config-set-servon-function-outputs"),
            ));
        }
    }
    let pwm = int(p, "MOT_PWM_TYPE");
    let dshot = matches!(pwm, Some(4..=7));
    let bd = int(p, "SERVO_BLH_BDMASK").unwrap_or(0) as u32;
    if bd != 0 && !dshot {
        checks.push(check(Status::Warn, crate::t!("config-bidirectional-dshot-without-dshot"), crate::t!("config-only-works-dshot-protocol")));
    }
    if bd != 0 && mask != 0 && bd & mask != mask {
        checks.push(check(
            Status::Warn,
            crate::t!("config-bidirectional-dshot-covers-outputs", v1 = (outputs_list(bd)).to_string(), v2 = (outputs_list(mask)).to_string()),
            crate::t!("config-every-motor-output-should"),
        ));
    }
    if dshot && p("SERVO_DSHOT_ESC") == Some(0.0) {
        checks.push(check(Status::Info, crate::t!("config-esc-firmware-set"), crate::t!("config-set-ardupilot-can-reverse")));
    }
    if p("SERVO_BLH_AUTO") == Some(1.0) && !dshot {
        checks.push(check(Status::Warn, crate::t!("config-esc-passthrough-without-dshot"), crate::t!("config-esc-configuration-tools-only")));
    }
    if let (Some(arm), Some(min)) = (p("MOT_SPIN_ARM"), p("MOT_SPIN_MIN")) {
        if arm >= min {
            checks.push(check(
                Status::Fail,
                crate::t!("config-spin-when-armed-isn", arm = crate::i18n::num(arm, 2), min = crate::i18n::num(min, 2)),
                crate::t!("config-ardupilot-refuses-arm-keep"),
            ));
        }
    }
    match int(p, "BATT_MONITOR") {
        Some(0) => checks.push(check(Status::Warn, crate::t!("config-no-battery-monitor"), crate::t!("config-without-there-s-no"))),
        Some(4) if p("BATT_CAPACITY").is_some_and(|c| c <= 0.0) => {
            checks.push(check(Status::Info, crate::t!("config-battery-capacity-set"), crate::t!("config-set-pack-s-capacity")))
        }
        _ => {}
    }
    checks.sort_by_key(|c| match c.status {
        Status::Fail => 0,
        Status::Warn => 1,
        _ => 2,
    });

    let previews = motors::QUAD_TYPES.iter().filter_map(|t| motors::preview(1, *t).map(|ps| (*t, ps))).collect();
    View { groups, checks, previews, motor_mask: mask }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn params() -> HashMap<String, f64> {
        let mut m: HashMap<String, f64> = [
            ("FRAME_CLASS", 1.0),
            ("FRAME_TYPE", 18.0),
            ("MOT_PWM_TYPE", 6.0),
            ("SERVO_DSHOT_ESC", 1.0),
            ("SERVO_BLH_BDMASK", 15.0),
            ("SERVO_BLH_POLES", 14.0),
            ("MOT_SPIN_ARM", 0.1),
            ("MOT_SPIN_MIN", 0.13),
            ("AHRS_ORIENTATION", 0.0),
            ("BATT_MONITOR", 4.0),
            ("BATT_CAPACITY", 1500.0),
            ("SERVO_BLH_AUTO", 1.0),
            ("SERVO_BLH_PORT", 0.0),
        ]
        .iter()
        .map(|(k, v)| (k.to_string(), *v))
        .collect();
        for o in 1..=4 {
            m.insert(format!("SERVO{o}_FUNCTION"), 32.0 + o as f64);
        }
        m
    }

    #[test]
    fn healthy_build() {
        let m = params();
        let v = view(|n| m.get(n).copied());
        assert!(v.checks.is_empty(), "{:?}", v.checks);
        assert_eq!(v.motor_mask, 15);
        let titles: Vec<&str> = v.groups.iter().map(|g| g.title.as_str()).collect();
        assert_eq!(titles, ["Frame", "ESCs and motors", "ESC configuration", "Board", "Battery"]);
        let bd = v.groups[1].settings.iter().find(|s| s.name == "SERVO_BLH_BDMASK").unwrap();
        assert_eq!(bd.options[1], (15.0, "On, motor outputs 1, 2, 3, 4".to_owned()));
        assert!(v.groups[0].settings[0].reboot, "frame changes need a reboot");
        let bf_rev = v.previews.iter().find(|(t, _)| *t == 18).unwrap();
        assert_eq!((bf_rev.1[0].motor, bf_rev.1[0].spin), (2, Some(motors::Spin::Cw)));
    }

    #[test]
    fn problems() {
        let mut m = params();
        m.insert("MOT_PWM_TYPE".into(), 0.0);
        m.insert("SERVO_BLH_BDMASK".into(), 3.0);
        m.insert("MOT_SPIN_ARM".into(), 0.15);
        m.insert("BATT_MONITOR".into(), 0.0);
        m.insert("FRAME_TYPE".into(), 19.0);
        m.remove("SERVO4_FUNCTION");
        let v = view(|n| m.get(n).copied());
        let t: Vec<&str> = v.checks.iter().map(|c| c.title.as_str()).collect();
        assert!(t.contains(&"Layout Y4 on a quad"), "{t:?}");
        assert!(t.contains(&"Only 3 of 4 motors have an output"), "{t:?}");
        assert!(t.contains(&"Bidirectional DShot is on without DShot"), "{t:?}");
        assert!(t.iter().any(|t| t.starts_with("Spin when armed (0.15)")), "{t:?}");
        assert!(t.contains(&"No battery monitor"), "{t:?}");
        assert!(t.contains(&"ESC passthrough is on without DShot"), "{t:?}");
        assert_eq!(v.checks[0].status, Status::Fail);

        let mut m = params();
        m.insert("SERVO_BLH_BDMASK".into(), 3.0);
        let v = view(|n| m.get(n).copied());
        assert_eq!(v.checks[0].title, "Bidirectional DShot covers outputs 1, 2 but motors are on 1, 2, 3, 4");
    }
}
