// Stand-in for the Tauri bridge, to preview the UI in a browser without
// building the app. Log views come from dev/fixtures (export them with the
// ignored `export_fixtures` test); the vehicle is simulated.
//   python3 -m http.server -d crates/app 8765  →  http://localhost:8765/dev/preview.html
(() => {
  const listeners = {};
  const emit = (event, payload) => (listeners[event] || []).forEach((cb) => cb({ payload }));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const deletedLogs = new Set();
  let accelPos = 0;
  const fixture = async (name) => {
    const res = await fetch(`fixtures/${name}.json`);
    if (!res.ok) throw `No fixture ${name}.json: run the export_fixtures test first.`;
    return res.json();
  };
  const osd = () => fixture("osd");
  const KAKUTE = "003A00243233510A33353533";
  const MATEK = "0041002B3138510D37393833";
  const names = { [MATEK]: "7-inch long range" };
  const vehicle = {
    address: "serial:/dev/cu.usbmodem14301:115200",
    kind: "quadrotor",
    ardupilot: true,
    system_id: 1,
    armed: false,
    params: 1233,
    uid: KAKUTE,
    board: "KakuteH7-bdshot",
    name: null,
    label: "KakuteH7-bdshot …353533",
    firmware: "ArduCopter 4.7.0-dev",
    loop_hz: 400,
  };
  const label = (uid, board) => names[uid] ?? `${board} …${uid.slice(-6)}`;
  let connected = false;
  const tagged = (path, saved, uid, board, reason, params = 1233) => ({ path, file_name: path.slice(3), saved, system_id: 1, reason, params, uid, board, vehicle: label(uid, board), match: null });
  let backups = [
    tagged("/b/k2.param", "2026-11-12 09:10:00", KAKUTE, "KakuteH7-bdshot", "Before writing initial tune for 5\" props"),
    tagged("/b/m1.param", "2026-11-11 18:00:00", MATEK, "MatekH7A3", "Before maiden flight", 1241),
    tagged("/b/k1.param", "2026-11-11 12:15:51", KAKUTE, "KakuteH7-bdshot", "Before flashing ArduCopter 4.7.2"),
    { path: "/b/2.param", file_name: "backup-sys1-20261110-153000.param", saved: "2026-11-10 15:30:00", system_id: 1, reason: "Before writing recommended filter settings", params: 1233, uid: null, match: { level: "same", why: "Its accelerometer calibration is identical to the connected vehicle's." } },
    { path: "/b/1.param", file_name: "backup-sys1-20261109-090000.param", saved: "2026-11-09 09:00:00", system_id: 1, reason: "Before maiden flight", params: 1231, uid: null, match: null },
    { path: "/b/mp.param", file_name: "matekh7a3_params.param", saved: null, system_id: null, reason: null, params: 1233, uid: null, match: null },
  ];
  const relabel = () => {
    backups = backups.map((b) => (b.uid ? { ...b, vehicle: label(b.uid, b.board) } : b));
    vehicle.name = names[KAKUTE] ?? null;
    vehicle.label = label(KAKUTE, vehicle.board);
  };
  let openPath = "";
  const written = new Map(Object.entries({ ATC_RAT_RLL_P: 0.05429947, ATC_RAT_RLL_I: 0.05429947, ATC_RAT_RLL_D: 0.003292415, ATC_RAT_PIT_P: 0.04574812, ATC_RAT_PIT_I: 0.04574812, ATC_RAT_PIT_D: 0.002740318, ATC_RAT_YAW_P: 0.4146561, ATC_RAT_YAW_I: 0.04146561, ATC_ANG_RLL_P: 2.294861, ATC_ANG_PIT_P: 1.967563, ATC_ANG_YAW_P: 2.436852 })); // parameters written from the edits, for the PIDs page
  let planned = [];
  let logs = [
    { id: 1, size_mb: 12.4, date: null, downloaded: "/logs/2026-11-12 18:30:00.bin" },
    { id: 2, size_mb: 89.6, date: "2026-11-13 11:47:12", downloaded: "/logs/2026-11-13 11:47:12.bin" },
    { id: 3, size_mb: 31.2, date: "2026-11-13 14:20:31" },
    { id: 4, size_mb: 60, date: "2026-11-14 10:20:05", downloaded: "/logs/2026-11-14 10:20:05.bin" },
    { id: 5, size_mb: 44.8, date: "2026-11-15 09:12:44" },
  ];
  const progress = async (task, total) => {
    for (let done = 0; done <= total; done += total / 10) {
      emit("progress", { task, done: Math.round(done), total });
      await sleep(80);
    }
  };

  let profile_ = { prop_in: 7, blades: 3, motor_kv: 1300, weight_g: 1350, frame_mm: 295, esc: "am32", cells: 6, chemistry: "li_po", capacity_mah: 4000, frame_class: 1, frame_type: 18 };
  const profileView = () => ({ profile: { ...profile_ }, missing: profile_.weight_g ? [] : ["take-off weight"], changes: [], power: null });

  const tuneChanges = [
    { name: "INS_GYRO_FILTER", current: 20, value: 75, reason: 'Gyro low-pass for 5" props: larger props are slower and noisier at lower frequencies' },
    { name: "ATC_RAT_RLL_FLTD", current: 20, value: 37.5, reason: "D-term filter at half the gyro filter" },
    { name: "ATC_ACC_R_MAX", current: 1100, value: 1686, reason: 'Acceleration limit for 5" props (1686 deg/s²); AutoTune refines it' },
    { name: "ACRO_Y_RATE", current: 202.5, value: 157.5, reason: "Acro yaw rate to match the yaw acceleration limit" },
  ];
  let calStart = 0;
  // BetaFlight X, as on the KakuteH7.
  const motorLayout = {
    frame: "Quad BetaFlight X",
    known: true,
    dshot: true,
    frame_type: 12,
    reversed: [18, "BetaFlight X (props out)"],
    warning: null,
    positions: [
      { letter: "A", motor: 2, name: "front right", angle: 45, spin: "ccw", output: 2 },
      { letter: "B", motor: 1, name: "back right", angle: 135, spin: "cw", output: 1 },
      { letter: "C", motor: 3, name: "back left", angle: -135, spin: "ccw", output: 3 },
      { letter: "D", motor: 4, name: "front left", angle: -45, spin: "cw", output: 4 },
    ],
  };
  // Only direction mistakes are simulated.
  const motorVerdict = (seen) => {
    const wrong = seen.map((o, i) => [o, i]).filter(([o, i]) => o.spun === i && o.spin !== motorLayout.positions[i].spin);
    if (!wrong.length)
      return { ok: true, needs_reboot: false, changes: [], items: [{ status: "pass", title: "Every motor is in the right place and spins the right way", detail: "Fit the propellers to match." }] };
    const mask = wrong.reduce((m, [, i]) => m | (1 << (motorLayout.positions[i].output - 1)), 0);
    return {
      ok: false,
      needs_reboot: true,
      items: wrong.map(([o, i]) => ({ status: "fail", title: `The ${motorLayout.positions[i].name} motor spins the wrong way`, detail: "Reverse it in software (SERVO_BLH_RVMASK), or swap any two of its three motor wires." })),
      changes: [{ name: "SERVO_BLH_RVMASK", current: 0, value: mask, reason: "Reverse the motors (takes effect after a reboot)" }],
    };
  };
  window.mockUnplug = () => (connected = false);
  const commands = {
    pick_file: async () => "/Users/pilot/logs/flight.bin",
    open_log: async ({ path }) => (openPath = path) && ({ ...(await fixture("overview")), path, file_name: path.split("/").pop(), ...(path.includes("2026-05-17") ? { vehicle: { label: "MatekH7A3 …204232", board: "MatekH7A3", uid: "0035003D4B564E0C20204232", named: false } } : {}) }),
    open_sample: () => (openPath = "") || fixture("overview"),
    analysis: async ({ kind }) => {
      await sleep(300);
      const v = await fixture(kind);
      if (v.error) throw v.error;
      // Only the 2026-05-17 flight crashed.
      if (kind === "diagnose" && !openPath.includes("2026-05-17")) v.report = { ...v.report, incidents: [] };
      return v;
    },
    list_ports: async () => [
      { name: "/dev/cu.usbmodem14301", description: "MatekH7A3", address: "serial:/dev/cu.usbmodem14301:115200", likely_autopilot: true },
      { name: "/dev/cu.Bluetooth-Incoming-Port", description: "", address: "serial:/dev/cu.Bluetooth-Incoming-Port:115200", likely_autopilot: false },
    ],
    connect: async () => {
      await progress("Reading parameters", 1233);
      connected = true;
      return vehicle;
    },
    disconnect: async () => (connected = false),
    vehicle_status: async () => (connected ? vehicle : null),
    // Try it with `mockUnplug()` in the console.
    connection_lost: async () => !connected,
    list_vehicle_logs: async () => logs,
    delete_vehicle_log: async ({ id }) => {
      await sleep(400);
      logs = logs.filter((l) => l.id !== id).map((l, i) => ({ ...l, id: i + 1 }));
      return logs;
    },
    erase_vehicle_logs: async () => {
      await sleep(800);
      return (logs = []);
    },
    download_vehicle_log: async ({ id }) => {
      await progress("Downloading log", 89_600_000);
      return `/Users/pilot/Documents/ArduTune/logs/log_${id}.bin`;
    },
    prepare_changes: async ({ source, path, values, inputs, staged }) => {
      const pend = new Map(staged ?? []);
      const plan = (rows) => ({ rows, unchanged: [], unknown: [], skipped: [], armed: false });
      if (source.startsWith("serial:")) {
        const [, n, id] = source.split(":");
        const now = { 1: 2, 2: 42, 3: 5, 4: -1, 6: 23 };
        const to = { gps: 5, elrs: 23, crsf: 23, osd: 42, esc: 16, radio: 2, mavlink: 2, off: -1 }[id];
        const at = (m) => pend.get(`SERIAL${m}_PROTOCOL`) ?? now[m];
        const other = [23, 42].includes(to) && Object.keys(now).find((m) => m !== n && at(m) === to);
        if (other) throw `SERIAL${other} already has it: turn that port off first.`;
        const name = `SERIAL${n}_PROTOCOL`;
        return to === now[n] ? { ...plan([]), unchanged: [name] } : plan([{ name, current: now[n], value: to, reason: `SERIAL${n}: ${id}`, reboot: true }]);
      }
      if (source.startsWith("osd:")) {
        const rows = (await osd()).changes[source];
        return rows ? plan(rows) : Promise.reject(`No fixture for ${source}`);
      }
      if (source === "battery") return plan((await commands.battery_page()).changes);
      if (source === "profile") return plan((await commands.drone_profile()).changes);
      if (source.startsWith("autotune:recommended")) return plan((await commands.autotune_status({ propIn: 15 })).recommended);

      const observations = inputs?.observations;
      if (source === "edits" && !staged) planned = values;
      if (source === "edits") return { rows: values.map(([name, value]) => ({ name, current: 0, value, reason: null })), unchanged: [], unknown: [], skipped: [], armed: false };
      if (source.startsWith("setup:")) {
        const step = (await fixture("setup")).steps.find((x) => x.id === source.slice(6));
        return { rows: step.changes.map((c) => ({ ...c, current: c.current ?? 0 })), unchanged: [], unknown: [], skipped: [], armed: false };
      }
      if (source === "motors") return { rows: motorVerdict(observations).changes, unchanged: [], unknown: [], skipped: [], armed: false };
      if (source === "prearm:GPS") return { rows: (await commands.arming_check()).problems[0].changes, unchanged: [], unknown: [], skipped: [], armed: false };
      if (source.startsWith("knob:")) {
        const [, ch, tune, min, max] = source.split(":").map(Number);
        const rows = [[`RC${ch}_OPTION`, 219], ["TUNE", tune], ["TUNE_MIN", min], ["TUNE_MAX", max]];
        return { rows: rows.map(([name, value]) => ({ name, current: 0, value, reason: `Knob on channel ${ch}` })), unchanged: [], unknown: [], skipped: [], armed: false };
      }
      if (source.startsWith("switch:")) {
        const [, ch, opt] = source.split(":");
        return { rows: [{ name: `RC${ch}_OPTION`, current: 0, value: Number(opt), reason: `Channel ${ch}` }], unchanged: [], unknown: [], skipped: [], armed: false };
      }
      if (source === "rc_calibration")
        return { rows: inputs.captured.flatMap(([ch, lo, hi, c]) => [{ name: `RC${ch}_MIN`, current: 988, value: lo, reason: `Channel ${ch} lowest` }, { name: `RC${ch}_MAX`, current: 2011, value: hi, reason: `Channel ${ch} highest` }]), unchanged: [], unknown: [], skipped: [], armed: false };
      if (source === "initial_tune") return { rows: tuneChanges, unchanged: [], unknown: [], skipped: [], armed: false };
      if (source === "file")
        return {
          rows: [
            { name: "ATC_RAT_PIT_D", current: 0.0058, value: 0.0045, reason: null },
            { name: "INS_GYRO_FILTER", current: 60, value: 30, reason: null },
            { name: "INS_HNTCH_BW", current: 52, value: 25, reason: null },
          ],
          unchanged: Array(1220).fill("X"),
          unknown: [],
          skipped: ["STAT_BOOTCNT", "STAT_RUNTIME", "STAT_FLTTIME", "INS_GYR_ID"],
          warning: backups.find((b) => b.path === path && b.uid && b.uid !== KAKUTE)
            ? `This backup was made on ${label(MATEK, "MatekH7A3")}, not on the connected vehicle (${vehicle.label}). Restoring it copies that vehicle's calibration and setup: untick anything that must stay, such as calibration (INS_ACC*, COMPASS_OFS*) and outputs.`
            : null,
          armed: false,
        };
      const kind = source.startsWith("filters") ? "filters" : source.startsWith("pid") ? "pid" : null;
      const r = kind ? (await fixture(kind)).report : null;
      const list =
        source === "filters" ? r.changes : source === "filters_quieter" ? r.quieter_changes : source === "pid" ? r.suggestions : source === "pid_autotune" ? r.autotune : [];
      return {
        rows: list.map((c) => ({ name: c.name, current: c.current ?? 0, value: c.value, reason: c.reason ?? null })),
        unchanged: [],
        unknown: [],
        skipped: [],
        armed: false,
      };
    },
    apply_changes: async ({ backup, names: chosen }) => {
      await progress("Writing parameters", 4);
      for (const [name, value] of planned) if (chosen.includes(name)) written.set(name, value);
      return { backup: backup ? "/Users/pilot/Documents/ArduTune/backups/backup-sys1-20261110-153000.param" : null, results: chosen.map((name) => ({ name, value: 1, error: null })) };
    },
    reboot: async ({ reconnect } = {}) => {
      if (!reconnect) return void (connected = false);
      await sleep(3000);
      await progress("Reading parameters after the reboot", 1226);
      return vehicle;
    },
    rc_choices: async () => ({
      modes: [[0, "Stabilize"], [1, "Acro"], [2, "AltHold"], [3, "Auto"], [5, "Loiter"], [6, "RTL"], [9, "Land"], [16, "PosHold"]],
      options: [[4, "RTL"], [17, "AUTOTUNE Mode"], [31, "Motor Emergency Stop"], [65, "GPS Disable"], [9, "Camera Trigger"], [153, "ArmDisarm"], [90, "EKF Source Set"], [212, "Mount1 Roll"], [213, "Mount1 Pitch"], [214, "Mount1 Yaw"], [219, "Transmitter Tuning"]],
      tune: [[1, "Stab Roll/Pitch kP", "ATC_ANG_RLL_P"], [4, "Rate Roll/Pitch kP", "ATC_RAT_RLL_P"], [5, "Rate Roll/Pitch kI", "ATC_RAT_RLL_I"], [21, "Rate Roll/Pitch kD", "ATC_RAT_RLL_D"], [6, "Rate Yaw kP", "ATC_RAT_YAW_P"], [38, "Declination", null]],
      knob_options: [219, 212, 213, 214],
    }),
    live_status: async ({ level, since, cells }) => {
      if (!connected) throw "Not connected to a vehicle.";
      await sleep(level === "bar" ? 20 : 80);
      const at = Date.now() / 1000;
      const [roll, pitch, yaw] = [25 * Math.sin(at), 12 * Math.sin(at * 0.7), (at * 8) % 360];
      const texts = [
        [6, "ArduCopter V4.7.0-dev (d0b31066)"], [6, "KakuteH7-bdshot 003A0024 3233510A 33353533"], [6, "EKF3 IMU0 is using GPS"],
        [4, "Battery 1 is low 21.10V used 3300 mAh"], [2, "PreArm: Check mag field (xy diff:117>100)"],
      ].map(([severity, text], i) => ({ n: i + 1, age_s: 40 - i * 8, severity, text })).filter((x) => x.n > (since ?? 0));
      const v = (group, id, value, unit, decimals, field, index = null) => ({ group, id, index, value, unit, decimals, field });
      const each = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1)).flat();
      const volts = 24.6 + 0.05 * Math.sin(at * 3);
      const values = level !== "full" ? [] : [
        v("battery", "voltage", volts, "v", 2, "BATTERY_STATUS.voltages"), v("battery", "cell-voltage", volts / (cells ?? 6), "v", 2, "BATTERY_STATUS.voltages"), v("battery", "current", 0.8, "a", 1, "BATTERY_STATUS.current_battery"), v("battery", "used", 40, "mah", 0, "BATTERY_STATUS.current_consumed"), v("battery", "remaining", 97, "pct", 0, "BATTERY_STATUS.battery_remaining"),
        v("attitude", "roll", roll, "deg", 1, "ATTITUDE.roll"), v("attitude", "pitch", pitch, "deg", 1, "ATTITUDE.pitch"), v("attitude", "yaw", yaw, "deg", 1, "ATTITUDE.yaw"), v("attitude", "roll-rate", 25 * Math.cos(at), "degs", 1, "ATTITUDE.rollspeed"),
        v("position", "altitude", 0.2, "m", 1, "GLOBAL_POSITION_INT.relative_alt"), v("position", "latitude", 0.123456, "deg", 6, "GLOBAL_POSITION_INT.lat"), v("position", "longitude", 0.654321, "deg", 6, "GLOBAL_POSITION_INT.lon"), v("position", "home-distance", 2, "m", 0, "HOME_POSITION"),
        v("gps", "gps-fix", 3, "fix", 0, "GPS_RAW_INT.fix_type"), v("gps", "satellites", 17, "", 0, "GPS_RAW_INT.satellites_visible"), v("gps", "hdop", 0.72, "", 2, "GPS_RAW_INT.eph"), v("gps", "gps-accuracy", 1.4, "m", 1, "GPS_RAW_INT.h_acc"),
        v("ekf", "ekf-velocity", 0.12, "", 2, "EKF_STATUS_REPORT.velocity_variance"), v("ekf", "ekf-compass", 0.85, "", 2, "EKF_STATUS_REPORT.compass_variance"),
        v("vibration", "vibe-x", 3.5, "mss", 1, "VIBRATION.vibration_x"), v("vibration", "vibe-z", 8 + Math.sin(at * 5), "mss", 1, "VIBRATION.vibration_z"), v("vibration", "clipping", 0, "", 0, "VIBRATION.clipping_0..2"),
        ...each(4, (n) => [v("esc", "esc-rpm", 0, "rpm", 0, `ESC_TELEMETRY_1_TO_4.rpm[${n - 1}]`, n), v("esc", "esc-temperature", 31 + n, "c", 0, `ESC_TELEMETRY_1_TO_4.temperature[${n - 1}]`, n)]),
        ...each(4, (n) => v("outputs", "output", 1000, "us", 0, `SERVO_OUTPUT_RAW.servo${n}_raw`, n)), ...each(8, (n) => v("rc", "channel", 1500, "us", 0, `RC_CHANNELS.chan${n}_raw`, n)),
        v("system", "cpu-load", 41, "pct", 0, "SYS_STATUS.load"), v("system", "board-voltage", 5.12, "v", 2, "POWER_STATUS.Vcc"), v("system", "mcu-temperature", 47, "c", 0, "MCU_STATUS.MCU_temperature"), v("system", "free-memory", 312, "kb", 0, "MEMINFO.freemem"), v("system", "uptime", at % 3600, "s", 0, "SYSTEM_TIME.time_boot_ms"),
      ];
      const raw = level !== "full" ? [] : [{ name: "ATTITUDE", age_s: 0, fields: [["roll", String(roll / 57.3)], ["pitch", String(pitch / 57.3)]] }, { name: "SYS_STATUS", age_s: 0.2, fields: [["onboard_control_sensors_health", "MavSysStatusSensor(MAV_SYS_STATUS_SENSOR_3D_GYRO | MAV_SYS_STATUS_SENSOR_3D_ACCEL | MAV_SYS_STATUS_SENSOR_GPS)"], ["load", "410"]] }];
      return { status: { armed: false, mode: "AltHold", volts, amps: 0.8, remaining_pct: 97, gps_fix: 3, gps_label: "3D fix", satellites: 17, rssi_pct: 87, ekf_worst: 0.85, ready: false, unhealthy: ["compass"], sensors: ["gyro", "accel", "mag", "baro", "gps", "rx", "sd"].map((id) => ({ id, state: id === "mag" ? "bad" : id === "sd" ? "off" : "ok" })), traffic: 6200 + 300 * Math.sin(at), lost: 0, load_pct: 41, roll, pitch, yaw }, texts, values, raw };
    },
    rc_status: async ({ staged, check } = {}) => {
      await sleep(250);
      const t = Date.now() / 1000;
      const wave = (f, a = 450) => Math.round(1500 + a * Math.sin(t * f));
      const sw3 = Math.floor(t / 2) % 3; // a 3-position switch split over channels 7 and 8
      const values = [wave(0.9), wave(0.7), Math.round(1250 + 250 * Math.sin(t * 0.5)), wave(1.1, 200), 999, 1550, sw3 === 0 ? 2011 : 988, sw3 === 2 ? 2011 : 988, 999, 999, wave(0.4, 480), 1500, 880, 880, 2011, 2011];
      if (window.mockSticks) {
        // Everything at rest, except what the console moves.
        values.splice(4, 12, 999, 1550, 988, 988, 999, 999, 1500, 1500, 880, 880, 2011, 2011);
        window.mockSticks.forEach((x, i) => (values[i] = x));
      }
      const roles = [["stick", "Roll"], ["stick", "Pitch"], ["stick", "Throttle"], ["stick", "Yaw"], ["switch", "ArmDisarm", 153], ["mode", "Flight mode"], ["free", ""], ["free", ""]];
      const positions = { 153: ["disarm", "no change", "arm"] };
      const channels = Array.from({ length: 16 }, (_, i) => {
        const [kind, role, option] = roles[i] ?? ["free", ""];
        const value = values[i] ?? null;
        const position = kind === "switch" && value ? (value < 1200 ? "low" : value > 1800 ? "high" : "middle") : null;
        return { ch: i + 1, value, min: i < 8 ? 988 : null, max: i < 8 ? 2011 : null, trim: i < 8 ? (i === 2 ? 988 : 1500) : null, reversed: false, kind, role, option: option ?? null, position, positions: positions[option] ?? null };
      });
      const modes = [[0, "Stabilize"], [0, "Stabilize"], [2, "AltHold"], [2, "AltHold"], [5, "Loiter"], [5, "Loiter"]].map(([mode, name], i) => ({
        position: i + 1,
        band: [[0, 1230], [1231, 1360], [1361, 1490], [1491, 1620], [1621, 1749], [1750, 2200]][i],
        mode,
        name,
        active: i === 3,
      }));
      const pend = new Map(staged ?? []);
      const map = ["ROLL", "PITCH", "THROTTLE", "YAW"].map((a, i) => pend.get(`RCMAP_${a}`) ?? i + 1);
      const rev = (ch) => (pend.get(`RC${ch}_REVERSED`) ? -1 : 1);
      const [roll, pitch, thr, yaw] = map.map((ch, i) => (i === 2 ? (values[ch - 1] - 988) / 1023 : (rev(ch) * (values[ch - 1] - 1500)) / 511));
      const reaction = { roll, pitch, yaw, throttle: thr, acro: false, roll_to: roll * 30, pitch_to: pitch * 30, yaw_rate: yaw * 202.5, climb: Math.abs(thr - 0.5) < 0.1 ? 0 : (thr - 0.5) * 5 };
      const signature = map.map((ch) => `${ch}/${rev(ch)}`).join(" ");
      let checked = null;
      if (check) {
        const [axis, sign] = { roll_right: [0, 1], pitch_forward: [1, -1], throttle_up: [2, 1], yaw_right: [3, 1] }[check.wanted];
        const d = values.slice(0, 4).map((x, i) => x - check.start[i]);
        const big = d.findIndex((x) => Math.abs(x) === Math.max(...d.map(Math.abs)));
        const ch = map[axis];
        const own = d[ch - 1];
        checked = { expected: ch, moved: null, rest: d.every((x) => Math.abs(x) < 80), result: "waiting" };
        if (Math.abs(own) >= 250) Object.assign(checked, { moved: ch, result: Math.sign(own) * rev(ch) === sign ? "ok" : "reversed" });
        else if (Math.abs(d[big]) >= 250) Object.assign(checked, { moved: big + 1, result: "other" });
      }
      return { reaction, check: checked, signature, view: { channels, mode_channel: 6, modes, notes: [], signal: true }, ranges: channels.map((c) => [c.ch, c.value ?? 0, c.value ?? 0]), rssi_pct: 87, tuning: { TUNE: 0, TUNE_MIN: 0, TUNE_MAX: 0, ATC_RAT_RLL_P: 0.135, ATC_RAT_RLL_I: 0.135, ATC_RAT_RLL_D: 0.0036, ATC_ANG_RLL_P: 4.5, ATC_RAT_YAW_P: 0.18 } };
    },
    autotune_status: async ({ propIn }) => {
      await sleep(250);
      const large = (propIn ?? 0) >= 13;
      const ch = (name, current, value, reason) => ({ name, current, value, reason });
      return {
        prop_in: propIn,
        steps: [
          { id: "initial", title: "Starting values", state: propIn ? "done" : "unknown", detail: propIn ? `The vehicle has the starting values for ${propIn}-inch props.` : "Enter the prop size to compare with the starting values.", view: "tune" },
          { id: "notch", title: "Noise filter", state: "todo", detail: "Fly a hover, open its log and set the harmonic notch from it (Filters).", view: "filters" },
          { id: "quiktune", title: "QuikTune", state: "optional", detail: "Optional: a quick first tune of the rate gains while hovering, before AutoTune.", view: "autotune" },
          { id: "autotune", title: "AutoTune", state: "todo", detail: "Put AltHold and AutoTune on switches (checks below).", view: "autotune" },
          { id: "log", title: "Check the result", state: "todo", detail: "Open the AutoTune flight's log: what was saved, and the step response before and after (PIDs).", view: "pid" },
        ],
        checks: [
          { id: "switch", status: "fail", title: "AutoTune isn't on a switch", detail: "Put AutoTune on a two- or three-position switch: high starts the tune, low stops it and brings back the old gains.", changes: [], switch: 17, view: null },
          { id: "notch", status: "warn", title: "The harmonic notch filter is off", detail: "AutoTune pushes the gains as high as the noise allows. Set it from a hover log first.", changes: [], switch: null, view: "filters" },
          ...(large ? [{ id: "large_filters", status: "warn", title: "Rate filters are above 10 Hz for large props", detail: "ArduPilot's AutoTune page asks for 10 Hz roll and pitch target and D filters on props of 13 inches and more.", changes: ["ATC_RAT_RLL_FLTT", "ATC_RAT_RLL_FLTD", "ATC_RAT_PIT_FLTT", "ATC_RAT_PIT_FLTD"].map((n) => ch(n, 20, 10, "10 Hz for props of 13 inches and more")), switch: null, view: null }] : []),
        ],
        recommended: large ? [ch("AUTOTUNE_AGGR", 0.1, 0.075, "0.075 for a large, more flexible frame")] : [],
        recommended_note: large
          ? "Large props: a gentler AutoTune (0.075), and the tune may need more than one pack. If a pack doesn't last the whole tune, tune one axis per flight: set Axes to Roll, fly and save, then Pitch, then Yaw."
          : propIn ? "ArduPilot's defaults suit this size: full aggressiveness and all three axes in one flight (about 5-10 minutes of twitching)." : "Enter the prop size for settings that suit the vehicle.",
        quiktune: { availability: "scripting_off", enabled: false, channel: null, function: 300, changes: [ch("SCR_ENABLE", 0, 1, "Turn Lua scripting on (after a reboot), to run the QuikTune script")] },
        switches: { autotune: null, test_gains: null, mode_channel: 6, althold: [4], position_hold: [], autotune_mode: [] },
        log: null,
        after: large ? [ch("ATC_THR_MIX_MAX", 0.5, 0.9, "Less pitch overshoot in AltHold on large props, after a good tune")] : [],
      };
    },
    vehicle_gains: async () => {
      await sleep(200);
      const rows = new Map((await fixture("params")).rows.map((r) => [r.name, r]));
      const value = (n) => written.get(n) ?? rows.get(n)?.value;
      const set = (name, label = name, unit = "", help = "", extra = {}) => ({ name, label, value: value(name), kind: "number", options: [], unit, help, reboot: false, range: rows.get(name)?.doc?.range ?? null, ...extra });
      return {
        axes: [["roll", "RLL"], ["pitch", "PIT"], ["yaw", "YAW"]].map(([axis, s]) => ({
          axis,
          rate: ["P", "I", "D", "FF", "FLTD"].map((x) => set(`ATC_RAT_${s}_${x}`)),
          limits: [`ATC_ANG_${s}_P`, `ATC_RAT_${s}_FLTT`, `ATC_RAT_${s}_FLTE`, `ATC_RAT_${s}_SMAX`].map((x) => set(x)),
        })),
        groups: [
          { title: "Gyro filters", settings: [
            set("INS_GYRO_FILTER", "Gyro low-pass", "Hz", "Lower removes more noise but adds delay, which limits how high P and D can go."),
            set("INS_HNTCH_ENABLE", "Harmonic notch", "", "Removes the motors' noise at their speed.", { kind: "select", options: [[0, "Off"], [1, "On"]], reboot: true }),
            set("INS_HNTCH_MODE", "Notch follows", "", "", { kind: "select", options: [[0, "nothing, fixed frequency"], [1, "throttle"], [3, "ESC telemetry"]] }),
            set("INS_HNTCH_FREQ", "Base frequency", "Hz", "With ESC telemetry, the lowest frequency the notch goes to."),
            set("INS_HNTCH_BW", "Notch bandwidth", "Hz", "Usually half the base frequency."),
            set("INS_HNTCH_HMNCS", "Harmonics", "", "Multiples of the motors' speed to filter.", { kind: "bits", options: [[0, "1×"], [1, "2×"], [2, "3×"], [3, "4×"]], reboot: true }),
          ] },
          { title: "Stick feel", settings: [set("ATC_INPUT_TC", "Stick response time", "s", "How quickly the drone follows a stick movement.")] },
        ],
        checks: [],
      };
    },
    // Made by `cargo test -p ardutune-core export_osd_fixture -- --ignored`; keeps what was "written".
    osd_page: async () => {
      await sleep(150);
      const { page } = await osd();
      for (const name of Object.keys(page.values)) if (written.has(name)) page.values[name] = written.get(name);
      for (const s of [...page.groups, ...page.screens].flatMap((g) => g.settings)) if (written.has(s.name)) s.value = written.get(s.name);
      for (const s of page.screens) s.enabled = !!(written.get(`OSD${s.number}_ENABLE`) ?? s.enabled);
      return page;
    },
    vehicle_config: async () => {
      await sleep(200);
      const place = { 0: "front", 45: "front right", 90: "right", 135: "back right", 180: "back", "-135": "back left", "-90": "left", "-45": "front left" };
      const quad = (rows) => rows.map(([motor, angle, spin], i) => ({ letter: "ABCD"[i], motor, name: place[angle], angle, spin, output: null }));
      const rev = (rows) => rows.map(([m, a, s]) => [m, a, s === "cw" ? "ccw" : "cw"]);
      const X = [[1, 45, "ccw"], [4, 135, "cw"], [2, -135, "ccw"], [3, -45, "cw"]];
      const BF = [[2, 45, "ccw"], [1, 135, "cw"], [3, -135, "ccw"], [4, -45, "cw"]];
      const PLUS = [[3, 0, "cw"], [1, 90, "ccw"], [4, 180, "cw"], [2, -90, "ccw"]];
      const set = (name, label, value, kind, options, extra = {}) => ({ name, label, value, kind, options, unit: "", help: "", reboot: false, ...extra });
      return {
        groups: [
          { title: "Frame", settings: [
            set("FRAME_CLASS", "Frame", 1, "select", [[0, "Not set"], [1, "Quad"], [2, "Hexa"], [3, "Octa"], [4, "OctaQuad (X8)"], [5, "Y6"], [7, "Tri"]], { reboot: true }),
            set("FRAME_TYPE", "Layout", 18, "select", [[0, "Plus"], [1, "X (props in)"], [3, "H (X, props out)"], [12, "BetaFlight X (props in)"], [13, "DJI X"], [14, "Clockwise X"], [18, "BetaFlight X (props out)"], [19, "Y4"]], { reboot: true, help: "Props in: the front motors spin towards each other at the top. Props out: away from each other. The motor test confirms it." }),
          ] },
          { title: "ESCs and motors", settings: [
            set("MOT_PWM_TYPE", "ESC protocol", 6, "select", [[0, "Normal"], [1, "OneShot"], [2, "OneShot125"], [4, "DShot150"], [5, "DShot300"], [6, "DShot600"], [7, "DShot1200"]], { reboot: true, help: "DShot600 for current BLHeli_32, AM32 and Bluejay ESCs; Normal PWM for older ones." }),
            set("SERVO_DSHOT_ESC", "ESC firmware", 1, "select", [[0, "None"], [1, "BLHeli32/Kiss/AM32"], [2, "BLHeli_S/BlueJay"], [3, "BLHeli32/AM32/Kiss+EDT"], [4, "BLHeli_S/BlueJay+EDT"]], { help: "Lets ArduPilot reverse motors in software and read extended telemetry (EDT)." }),
            set("SERVO_BLH_BDMASK", "Bidirectional DShot", 15, "select", [[0, "Off"], [15, "On, motor outputs 1, 2, 3, 4"]], { reboot: true, help: "The ESCs report RPM on the signal wire, so the noise filter follows the motor speed." }),
            set("SERVO_BLH_POLES", "Motor poles", 14, "number", [], { unit: "magnets", reboot: true, help: "Count the magnets in the bell: 14 on most 5-inch motors, 24-28 on large ones." }),
            set("MOT_SPIN_ARM", "Spin when armed", 0.1, "number", [[0, "Low"], [0.1, "Default"], [0.2, "High"]], { unit: "0-1", help: "Throttle the motors idle at once armed. Must be below Spin minimum." }),
            set("MOT_SPIN_MIN", "Spin minimum", 0.13, "number", [[0, "Low"], [0.15, "Default"], [0.25, "High"]], { unit: "0-1", help: "Lowest throttle in flight. About 0.03 above Spin when armed." }),
          ] },
          { title: "ESC configuration", settings: [
            set("SERVO_BLH_AUTO", "ESC passthrough", 1, "select", [[0, "Off"], [1, "On for the motor outputs"]], { reboot: true, help: "Lets ESC configuration tools (AM32 Configurator, esc-configurator.com for Bluejay, BLHeliSuite32) talk to the ESCs through the flight controller. Needs DShot." }),
            set("SERVO_BLH_PORT", "Passthrough connection", 0, "select", [[0, "Console"], [1, "Mavlink Serial Channel1"], [2, "Mavlink Serial Channel2"]], { help: "Console is the USB port. A telemetry radio's MAVLink channel only if you configure the ESCs over the radio." }),
          ] },
          { title: "Board", settings: [set("AHRS_ORIENTATION", "Board orientation", 0, "select", [[0, "None"], [1, "Yaw45"], [2, "Yaw90"], [4, "Yaw180"], [6, "Yaw270"], [8, "Roll180"]], { help: "None when its arrow points forward and it's the right way up." })] },
          { title: "Battery", settings: [
            set("BATT_MONITOR", "Battery monitor", 4, "select", [[0, "Disabled"], [3, "Analog Voltage Only"], [4, "Analog Voltage and Current"], [9, "ESC"]], { reboot: true }),
            set("BATT_CAPACITY", "Capacity", 1500, "number", [], { unit: "mAh" }),
          ] },
        ],
        checks: [],
        previews: [[0, quad(PLUS)], [1, quad(X)], [3, quad(rev(X))], [6, quad(rev(PLUS))], [12, quad(BF)], [18, quad(rev(BF))]],
        motor_mask: 15,
      };
    },
    serial_status: async () => {
      await sleep(500);
      const port = (n, hw, protocol, protocol_name, baud, setup, live, rx, tx = 0) => ({ n, hw, usb: n === 0, protocol, protocol_name, baud, baud_name: baud ? { 57: "57600", 115: "115200", 230: "230400" }[baud] : null, options: [], rx_bps: rx, tx_bps: tx, live, setup });
      const ports = [
        port(0, "OTG1", 2, "MAVLink2", 115, null, "receiving 30 B/s, sending 900 B/s", 30, 900),
        port(1, "UART1", 2, "MAVLink2", 57, "radio", null, 0),
        port(2, "USART2", 42, "DisplayPort", 115, "osd", "receiving 12 B/s, sending 1.8 kB/s", 12, 1800),
        port(3, "USART3", 5, "GPS", 230, "gps", "GPS 1: 3D fix", 140, 12),
        port(4, "UART4", -1, "Nothing", 57, "off", "receiving 50 B/s, sending 0 B/s", 50),
        port(6, "UART7", 23, "RCIN", 115, "crsf", "receiver: signal", 260),
      ];
      return {
        ports,
        checks: [{ status: "info", title: "Data arrives on SERIAL4, which is off", detail: "Something sends 50 B/s to it. If you connected a device there, set the port up for it.", port: 4, setup: null }],
        setups: [
          { id: "gps", name: "GPS", detail: "GPS receiver (ArduPilot finds its baud rate itself)" },
          { id: "elrs", name: "ExpressLRS receiver", detail: "CRSF at 420 kbaud, link quality as RSSI, no flight-mode messages to the radio" },
          { id: "crsf", name: "TBS Crossfire / Tracer receiver", detail: "CRSF, link quality as RSSI" },
          { id: "osd", name: "Digital video OSD", detail: "DJI O3/O4, Walksnail or HDZero: MSP DisplayPort OSD" },
          { id: "esc", name: "ESC telemetry", detail: "BLHeli/AM32 telemetry wire: RPM, current, temperature" },
          { id: "radio", name: "Telemetry radio", detail: "SiK or RFD900 radio: MAVLink at 57600" },
          { id: "mavlink", name: "MAVLink 115200", detail: "WiFi bridge, ELRS backpack or companion computer" },
          { id: "off", name: "Nothing", detail: "Turn the port off" },
        ],
        traffic: true,
        protocols: [[-1, "None"], [1, "MAVLink1"], [2, "MAVLink2"], [5, "GPS"], [16, "ESC Telemetry"], [23, "RCIN"], [42, "DisplayPort"]],
        bauds: [[9, "9600"], [57, "57600"], [115, "115200"], [230, "230400"], [460, "460800"], [921, "921600"]],
        option_bits: [[0, "InvertRX"], [1, "InvertTX"], [2, "HalfDuplex"], [3, "SwapTXRX"]],
      };
    },
    gps_accept_position: async () => null,
    mcp_status: async () => window.mockMcp ?? (window.mockMcp = { enabled: false, running: false, url: null, token: "3f9a1c0d5e7b42a6981c0de4f5a6b7c8", activity: [] }),
    mcp_set_enabled: async ({ enabled }) => {
      const s = await commands.mcp_status();
      Object.assign(s, { enabled, running: enabled, url: enabled ? "http://127.0.0.1:47653/mcp" : null, activity: enabled ? [{ time: "2026-11-16 09:12:03", tool: "gps_status", ok: true }, { time: "2026-11-16 09:11:58", tool: "vehicle_status", ok: true }] : s.activity });
      return s;
    },
    mcp_new_token: async () => Object.assign(await commands.mcp_status(), { token: "a1b2c3d4e5f60718293a4b5c6d7e8f90" }),
    close_log: async () => null,
    gps_status: async () => {
      await sleep(600);
      const spoof = window.mockSpoof === true;
      const t = Date.now() / 1000;
      const jitter = (a) => a * Math.sin(t * 0.7);
      const gnss = (window.mockStaged?.GPS1_GNSS_MODE ?? 0);
      const unit = {
        number: 1, kind: "AUTO", port: "SERIAL3", fix: "3D fix", fix_type: 3, satellites: spoof ? 21 : 17, hdop: spoof ? 0.6 : 0.78 + jitter(0.03),
        h_acc: spoof ? 0.9 : 1.4 + jitter(0.1), v_acc: spoof ? 1.5 : 2.6, speed: spoof ? 55.99 : 0.04, course: spoof ? 7 : 0,
        position: spoof ? [-12.03831, -77.05871, 150] : [50.450112 + jitter(0.000004), 30.523415, 186], constellations: gnss ? ["GPS", "Galileo"] : ["receiver default"], rate_hz: 5, first_fix_s: 41,
      };
      const checks = spoof
        ? [
            { status: "fail", title: "The GPS says the vehicle moves at 56 m/s while it stands still: spoofed or faulty", detail: "The GPS reports 56.0 m/s and puts it at -12.03831, -77.05871. If that isn't where the vehicle is, the receiver gets fake satellite signals. The EKF tilts its attitude to explain the false speed, in every flight mode: don't fly like this. To fly here, turn the GPS off (below), reboot and fly Stabilize or AltHold, or put the GPS on a switch.", changes: [{ name: "GPS1_TYPE", value: 0, reason: "Turn the GPS off" }, { name: "FS_THR_ENABLE", value: 3, reason: "Land when the radio link is lost" }], gps_switch: true, accept_position: false },
            { status: "fail", title: "The GPS puts the vehicle 12278 km from where it was last seen", detail: "On 2026-11-10 the GPS was trusted at 50.4501, 30.5234; now it says -12.0383, -77.0587. If you didn't travel there, the GPS is spoofed: turn it off or put it on a switch. If the vehicle really is here, say so and ArduTune remembers the new place.", changes: [], gps_switch: false, accept_position: true },
          ]
        : [];
      const bits = [[0, "GPS"], [1, "SBAS"], [2, "Galileo"], [3, "Beidou"], [4, "IMES"], [5, "QZSS"], [6, "GLONASS"], [7, "NAVIC"]];
      return {
        units: [unit],
        ekf: { using_gps: true, glitching: spoof, ratios: [["Velocity", spoof ? 1.4 : 0.12 + jitter(0.02)], ["Horizontal position", spoof ? 0.9 : 0.08], ["Height", 0.21], ["Compass", spoof ? 0.7 : 0.05]] },
        checks,
        settings: [
          { title: "GPS 1", settings: [
            { name: "GPS1_TYPE", label: "Receiver type", value: 1, kind: "select", options: [[0, "None"], [1, "AUTO"], [2, "uBlox"], [5, "NMEA"], [9, "DroneCAN"]], unit: "" },
            { name: "GPS1_GNSS_MODE", label: "Satellite systems", value: 0, kind: "bits", options: bits, unit: "" },
            { name: "GPS1_RATE_MS", label: "Update rate", value: 200, kind: "select", options: [[100, "10Hz"], [125, "8Hz"], [200, "5Hz"]], unit: "" },
            { name: "GPS1_POS_X", label: "Antenna offset forward", value: 0, kind: "number", options: [], unit: "m" },
            { name: "GPS1_POS_Y", label: "Antenna offset right", value: 0, kind: "number", options: [], unit: "m" },
            { name: "GPS1_POS_Z", label: "Antenna offset down", value: 0, kind: "number", options: [], unit: "m" },
          ] },
          { title: "GPS 2", settings: [{ name: "GPS2_TYPE", label: "Receiver type", value: 0, kind: "select", options: [[0, "None"], [1, "AUTO"], [2, "uBlox"]], unit: "" }] },
          { title: "General", settings: [
            { name: "GPS_AUTO_CONFIG", label: "ArduPilot configures the receiver", value: 1, kind: "select", options: [[0, "Disables automatic configuration"], [1, "Enable automatic configuration for Serial GPSes only"], [2, "Enable automatic configuration for DroneCAN as well"]], unit: "" },
            { name: "GPS_HDOP_GOOD", label: "HDOP to arm in position modes", value: 140, kind: "number", options: [], unit: "×100 (140 = 1.4)" },
          ] },
        ],
        messages: spoof ? ["EKF3 IMU0 GPS Glitch"] : [],
        trusted: !spoof,
      };
    },
    detect_switch: async () => {
      await sleep(2500);
      return 7;
    },
    arming_check: async () => {
      await sleep(1500);
      return {
        armed: false,
        ready: false,
        mode: "Stabilize",
        gps: [{ instance: 0, fix: "3D fix", satellites: 26, hdop: 0.55, speed: 55.99, position: [-12.03831, -77.05871, 985] }],
        problems: [
          {
            status: "fail",
            area: "GPS",
            title: "The GPS says the vehicle is moving at 56 m/s while it stands still: spoofed or faulty GPS",
            messages: ["GPS Glitch or Compass error"],
            advice:
              "The GPS reports 56.0 m/s towards 7° and puts it at -12.03831, -77.05871, 985 m altitude. If that isn't where the vehicle is, the receiver is getting fake satellite signals (GPS spoofing); a faulty receiver can do the same. The attitude estimate (EKF) tilts itself to explain the false speed, and ArduPilot stabilises with that estimate in every mode, Stabilize included: don't fly like this, and don't turn arming checks off. Compare with a phone's GPS, or try outdoors somewhere else. To fly here, turn the GPS off with the changes below, reboot, and fly Stabilize or AltHold only (position modes, return home and missions need GPS). Or put the GPS on a switch (RCn_OPTION = 65: high turns it off) to choose before each flight: set it before powering up, because a false position seen at start-up stays until the next reboot.",
            changes: [
              { name: "GPS1_TYPE", current: 1, value: 0, reason: "Turn the GPS off: the EKF stops using its false position and speed (after a reboot)" },
              { name: "FS_THR_ENABLE", current: 1, value: 3, reason: "Land when the radio link is lost (return home needs GPS)" },
              { name: "BATT_FS_LOW_ACT", current: 2, value: 1, reason: "Land at low battery (return home needs GPS)" },
            ],
          },
          { status: "warn", area: "Compass", title: "The compass reading doesn't match the Earth's field here", messages: ["Check mag field (xy diff:117>100)"], advice: "Most likely caused by the false GPS data (see above): don't recalibrate anything for this. Move away from metal, cars, laptops and phones and check again. If it still fails, calibrate the compass outdoors with the battery mounted as it flies, then reboot. COMPASS_ORIENT is 0, so the GPS/compass arrow must point forward." },
          { status: "fail", area: "Attitude", title: "The two attitude estimates disagree", messages: ["AHRS: DCM Roll/Pitch inconsistent 19 deg. Wait or reboot"], advice: "Reboot with the vehicle level and still. A bad compass can also tilt the EKF's attitude, so fix any compass problem first." },
          { status: "fail", area: "Logging", title: "Logging to the SD card failed", messages: ["Logging failed"], advice: "Insert an SD card formatted FAT32 and reboot." },
        ],
        how_to_arm: ["Arm switch on channel 5: flip it from low to high. It is off now.", "Sticks: throttle down and yaw right for 2 s to arm, yaw left to disarm."],
        messages: ["PreArm: Check mag field (xy diff:117>100)", "PreArm: Logging failed"],
      };
    },
    firmware_info: async () => ({
      description: "ArduCopter V4.7.0-dev (d0b31066)",
      version: "4.7.0-dev",
      git_hash: "d0b31066",
      board: "KakuteH7-bdshot",
      board_id: 1048,
      banner: ["ArduCopter V4.7.0-dev (d0b31066)", "ChibiOS: 1fa4b8e0", "KakuteH7-bdshot 003A00243233510A33353533", "RCOut: DS600:1-4"],
    }),
    firmware_releases: async () => {
      await sleep(600);
      return [
        { channel: "stable", version: "4.7.2", newer: true, error: null },
        { channel: "beta", version: "4.7.3-beta1", newer: true, error: null },
        { channel: "latest", version: "4.8.0-dev", newer: true, error: null },
      ];
    },
    firmware_prepare: async ({ source }) => {
      await progress("Downloading firmware", 1288447);
      return { label: `${source} firmware for KakuteH7-bdshot`, board_id: 1048, board_name: "KakuteH7-bdshot", size: 1440580, git_identity: "fb773567", matches_board: true, vehicle_board_id: 1048 };
    },
    firmware_flash: async () => {
      await progress("Writing firmware (keep USB connected)", 1440580);
      return { backup: null, version: "4.7.2", reconnected: true, changed: [{ name: "ATC_ACC_R_MAX", before: null, after: 78000 }, { name: "ATC_ACCEL_R_MAX", before: 78000, after: null }], vehicle };
    },
    param_table: async () => {
      await sleep(400);
      return fixture("params");
    },
    compass_cal_start: async () => {
      calStart = Date.now();
    },
    compass_cal_poll: async () => {
      await sleep(400);
      const frac = Math.min(1, (Date.now() - calStart) / 8000);
      const bits = Math.floor(frac * 80);
      const coverage = Array.from({ length: 10 }, (_, i) => (bits >= (i + 1) * 8 ? 255 : bits > i * 8 ? (1 << (bits - i * 8)) - 1 : 0));
      const done = frac >= 1;
      return {
        compasses: [
          { id: 0, status: done ? "success" : "running", done, ok: done, percent: Math.round(frac * 100), attempt: 1, coverage, fitness: done ? 7.4 : null, offsets: done ? [-38.6, 117.8, -129.7] : null, autosaved: done, advice: null },
          { id: 1, status: done ? "bad_radius" : "running", done, ok: false, percent: Math.round(frac * 90), attempt: 1, coverage, fitness: done ? 31 : null, offsets: null, autosaved: false, advice: done ? "The measured field strength is wrong for your location: strong interference (battery leads, motors, steel nearby) or a faulty compass." : null },
        ],
        messages: done ? ["Mag(0) good orientation: 0 1.0"] : [],
      };
    },
    compass_cal_finish: async () => {},
    accel_cal_start: async () => {
      accelPos = 1;
    },
    accel_cal_poll: async () => {
      await sleep(300);
      return { position: accelPos <= 6 ? accelPos : null, done: accelPos > 6 ? true : null, messages: [] };
    },
    accel_cal_place: async () => {
      await sleep(300);
      accelPos++;
    },
    motor_layout: async () => motorLayout,
    motor_test: async () => sleep(200),
    motor_check: async ({ observations }) => motorVerdict(observations),
    vehicle_pack: async () => ({ cells: 8, chemistry: "li_ion", from_vehicle: true }),
    initial_tune: async ({ tune }) => {
      await sleep(200);
      return {
        prop_in: tune.prop_in,
        cells: tune.cells,
        chemistry: tune.chemistry,
        pack_from_vehicle: true,
        looks_tuned: true,
        changes: tuneChanges,
        after: [
          "Make a first short hover in AltHold and check the vibration and noise with ArduTune's analysis before going further.",
          "Once MOT_THST_HOVER has learned the hover throttle, set PSC_ACCZ_P to MOT_THST_HOVER and PSC_ACCZ_I to 2 × MOT_THST_HOVER.",
          "Set ATC_THR_MIX_MAN to 0.5, then tune the filters from a hover log and run AutoTune.",
        ],
      };
    },
    setup_guide: async () => {
      await sleep(800);
      return fixture("setup");
    },
    list_backups: async () => backups,
    backup_params: async ({ note }) => {
      await progress("Reading parameters", 1233);
      backups.unshift(tagged(`/b/${Date.now()}.param`, "2026-11-12 12:00:00", KAKUTE, "KakuteH7-bdshot", note || "Manual backup"));
      return vehicle;
    },
    flight_history: async () => {
      await progress("Reading flight logs", 3);
      let n = 0;
      const flight = (when, mins, vib, pre, post, ov, osc, changes, gps = true, autotune = false) => ({
        path: `/logs/${when}.bin`,
        file_name: `${when}.bin`,
        size_mb: 60,
        number: 0,
        when: gps ? when : null,
        summary: {
          boot_count: 170 - n++,
          after_boot_s: 38 + n * 7,
          flight_s: mins * 60,
          vibration: vib,
          noise_pre: pre,
          noise_post: post,
          autotune,
          axes: ["roll", "pitch", "yaw"].map((axis, i) => ({ axis, overshoot_pct: ov[i], rise_ms: 40, oscillation_hz: i === 1 ? osc : null })),
        },
        changes,
      });
      const numbered = (all) => ((list) => list.map((f, i) => ({ ...f, number: list.length - i })))(all.filter((f) => !deletedLogs.has(f.path)));
      return [
        {
          id: KAKUTE,
          from_log: false,
          label: label(KAKUTE, "KakuteH7-bdshot"),
          named: !!names[KAKUTE],
          board: "KakuteH7-bdshot",
          connected,
          flights: numbered([
            flight("2026-11-14 10:20:05", 6.1, 7.9, 9.1, 1.4, [9, 12, 15], null, [["ATC_RAT_PIT_D", 0.0052, 0.0045], ["ATC_RAT_PIT_P", 0.11, 0.1]]),
            flight("2026-11-13 16:02:40", 5.4, 8.2, 9.3, 1.9, [14, 31, 22], 32, [["INS_HNTCH_MODE", 1, 3], ["INS_HNTCH_REF", 0, 1], ["INS_GYRO_FILTER", 20, 75]], true, true),
            flight("2026-11-13 11:47:12", 4.2, 8.0, 9.0, 3.6, [18, 45, 35], 32, [["INS_LOG_BAT_MASK", 0, 1], ["INS_RAW_LOG_OPT", 0, 9]]),
            flight("2026-11-12 18:30:00", 2.1, 12.5, null, null, [], null, [], false),
          ]),
        },
        {
          id: "0035003D4B564E0C20204232",
          from_log: true,
          label: names["0035003D4B564E0C20204232"] ?? "MatekH7A3 …204232",
          named: !!names["0035003D4B564E0C20204232"],
          board: "MatekH7A3",
          connected: false,
          flights: numbered([flight("2026-05-17 11:58:47", 6.4, 4.8, 8.7, 2.1, [17.7, 45.4, 35], 32, [], true, true)]),
        },
      ];
    },
    import_log: async ({ path }) => path,
    delete_logs: async ({ paths }) => {
      for (const p of paths) deletedLogs.add(p);
    },
    set_language: async () => null,
    drone_profile: async () => profileView(),
    save_drone_profile: async ({ profile }) => {
      profile_ = { ...profile_, ...profile };
      return profileView();
    },
    logging_status: async () => ({ mode: "normal", summary: "Normal logs: enough for everyday flights, not for tuning.", tuning: [], normal: [] }),
    accel_status: async () => ({ calibrated: true, offsets: [0.1, 0, 0], scales: [1, 1, 1], level_deg: [0.8, -1] }),
    battery_page: async () => ({
      monitor: 4,
      current_sensor: true,
      pack: { cells: 6, chemistry: "li_po", capacity_mah: 4000, from: "build" },
      live: { volts: 24.6, amps: 0.8, consumed_mah: 40, remaining_pct: 97 },
      monitor_items: [{ status: "pass", title: "Battery monitor: voltage and current (BATT_MONITOR 4)", detail: "" }],
      failsafe_items: [{ status: "warn", title: "Nothing happens at the low level (BATT_FS_LOW_ACT = 0, warning only)", detail: "" }],
      changes: [{ name: "BATT_FS_LOW_ACT", current: 0, value: 2, reason: "Return home when the battery reaches the low level" }],
      settings: [],
    }),
    name_drone: async ({ uid, name }) => {
      names[uid] = name.trim();
      relabel();
      return connected ? { ...vehicle } : null;
    },
    assign_backup: async ({ path }) => {
      backups = backups.map((b) => (b.path === path ? { ...b, uid: KAKUTE, board: vehicle.board, vehicle: vehicle.label, match: null } : b));
    },
    delete_backup: async ({ path }) => {
      backups = backups.filter((b) => b.path !== path);
    },
  };

  window.__TAURI__ = {
    app: { getVersion: async () => "preview" },
    core: {
      invoke: async (cmd, args) => {
        if (!commands[cmd]) throw `mock: unknown command ${cmd}`;
        return commands[cmd](args || {});
      },
    },
    event: {
      listen: async (event, cb) => {
        (listeners[event] ||= []).push(cb);
        return () => {};
      },
    },
  };
})();
