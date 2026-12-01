// ArduTune desktop frontend. Plain ES module, no build step: the Rust side
// (crates/app/src) does the work; this file only renders and calls commands.

const tauri = window.__TAURI__;
const invoke = (cmd, args = {}) => tauri.core.invoke(cmd, args);
/** The web app (`crates/web`): log analysis, and the vehicle over Web Serial. */
const WEB = !!window.ARDUTUNE_WEB;
/** Pages the web app can't offer yet: they need the computer's files or firmware downloads. */
const WEB_DESKTOP_ONLY = new Set(["firmware", "history", "compare", "params", "assistant"]);
const DESKTOP_URL = "https://github.com/evidolob/ardutune/releases";

// ---------- language ----------
// The interface's text comes from Fluent catalogs (locales/en.ftl, locales/uk.ftl), read here by a small
// reader for the subset they use: `id = text` (indented lines continue it), { $name } arguments, and
// selectors on one line per variant ({ $n -> [one] ... *[other] ... }) with Ukrainian plural forms.
// Ids ending in "-html" may contain markup; their arguments must be escaped by the caller.

const LANGUAGES = [
  ["en", "English"],
  ["uk", "Українська"],
];
let LANG = (() => {
  try {
    const saved = localStorage.getItem("ardutune.lang");
    if (LANGUAGES.some(([l]) => l === saved)) return saved;
  } catch {
    // No storage: follow the system.
  }
  return (navigator.language || "en").toLowerCase().startsWith("uk") ? "uk" : "en";
})();
const CATALOGS = {};

function parseFtl(text) {
  const out = new Map();
  let id = null;
  let lines = [];
  const flush = () => id && out.set(id, lines.join("\n").trim());
  for (const line of text.split("\n")) {
    const m = /^([a-zA-Z][\w-]*)\s*=\s?(.*)$/.exec(line);
    if (m) {
      flush();
      [id, lines] = [m[1], [m[2]]];
    } else if (id && /^\s+\S/.test(line)) {
      lines.push(line.trim());
    } else if (/^\S/.test(line)) {
      flush();
      id = null;
    }
  }
  flush();
  return out;
}

function formatFtl(pattern, args) {
  let out = "";
  let i = 0;
  while (i < pattern.length) {
    const open = pattern.indexOf("{", i);
    if (open < 0) {
      out += pattern.slice(i);
      break;
    }
    out += pattern.slice(i, open);
    let depth = 0;
    let close = open;
    for (; close < pattern.length; close++) {
      if (pattern[close] === "{") depth++;
      else if (pattern[close] === "}" && --depth === 0) break;
    }
    out += placeable(pattern.slice(open + 1, close).trim(), args);
    i = close + 1;
  }
  return out;
}

function placeable(inner, args) {
  const select = /^\$(\w+)\s*->\s*([\s\S]*)$/.exec(inner);
  if (select) {
    const value = args[select[1]];
    const variants = select[2]
      .split("\n")
      .map((l) => /^(\*?)\[([^\]]+)\]\s?(.*)$/.exec(l.trim()))
      .filter(Boolean);
    const key = typeof value === "number" ? new Intl.PluralRules(LANG).select(value) : String(value);
    const chosen = variants.find((v) => v[2] === String(value)) ?? variants.find((v) => v[2] === key) ?? variants.find((v) => v[1] === "*");
    return chosen ? formatFtl(chosen[3], args) : "";
  }
  const arg = /^\$(\w+)$/.exec(inner);
  if (arg) {
    const v = args[arg[1]];
    return v === undefined || v === null ? "" : String(v);
  }
  const literal = /^"(.*)"$/.exec(inner);
  return literal ? literal[1] : `{${inner}}`;
}

/** Interface text `id` in the chosen language, falling back to English, then the id. */
function t(id, args = {}) {
  const pattern = CATALOGS[LANG]?.get(id) ?? CATALOGS.en?.get(id);
  return pattern === undefined ? id : formatFtl(pattern, args);
}

async function loadCatalogs() {
  for (const [lang] of LANGUAGES) {
    try {
      CATALOGS[lang] = parseFtl(await fetch(`locales/${lang}.ftl`).then((r) => r.text()));
    } catch {
      CATALOGS[lang] = new Map();
    }
  }
  invoke("set_language", { lang: LANG }).catch(() => {});
}

function setLanguage(lang) {
  LANG = lang;
  try {
    localStorage.setItem("ardutune.lang", lang);
  } catch {
    // Kept for this session only.
  }
  document.documentElement.lang = lang;
  invoke("set_language", { lang }).catch(() => {});
  // Analyses and checks were worked out in the old language.
  set({ analyses: {}, setup: null, arming: null, battery: null });
}

/** Views that analyse the open log. */
const LOG_VIEWS = [["overview"], ["diagnose"], ["noise"], ["filters"], ["pid"]];
/** The sidebar, in the order a build goes: set it up, configure it, tune it from flight logs, and find out what's wrong.
 *  Labels are "nav-<id>" in the catalogs, section titles "nav-section-<key>". */
const NAV = [
  // In setup order: firmware first (an update can rename parameters), the build every step reads, hardware with one reboot,
  // motor test, radio, sensors, battery and failsafes, the initial tune, then the pre-arm check before the first hover.
  ["initial-setup", ["setup", "firmware", "build", "config", "ports", "motors", "rc", "accel", "compass", "battery", "tune", "prearm"]],
  ["configuration", ["allparams", "params"]],
  ["tuning", ["vlogs", "history", "compare", "autotune"]],
  ["log-analysis", ["log", "overview", "noise", "filters", "pid"]],
  ["troubleshoot", ["diagnose"]],
  ["assistant", ["assistant"]],
];
const navLabel = (id) => t(`nav-${id}`);
/** Rows shown at once in the parameter list; refine the search for more. */
const PARAM_ROWS = 300;

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

const state = {
  view: "welcome",
  log: null, // overview of the open log
  loadingLog: null, // file being read
  analyses: {}, // kind -> { loading } | { data } | { error }
  vehicle: null, // connected vehicle info
  ports: null,
  address: "auto",
  connecting: false,
  vehicleLogs: null,
  backups: null, // parameter backups on this computer
  arming: null, // latest pre-arm check report
  setup: null, // latest setup guide
  compass: { cal: null, running: false }, // compass calibration progress
  accel: { status: null, cal: null, running: false, placing: false, done: [] }, // accelerometer calibration; done: positions confirmed
  battery: null, // Battery and failsafes page
  wizard: { open: false, step: null, done: [], skipped: [] }, // guided first setup; progress kept per drone
  // RC channels page; modes: staged FLTMODEn changes; seen: per channel {lo, hi, vals} since the page opened
  autotune: { view: null, prop: "" }, // AutoTune page and its sidebar badge; prop: inches as typed
  logging: null, // tuning or normal logs on the vehicle, and the changes to switch
  profile: null, // the drone's build: { profile, missing, changes }
  build: { draft: null, calc: {}, showCalc: false }, // Drone build page: fields as typed, weight calculator
  mcp: { status: null, showToken: false }, // AI assistant (MCP server) page
  config: { view: null, staged: {} }, // frame and hardware page; staged: setting edits
  serial: { view: null, polling: false }, // serial ports page (state.ports is the connection list)
  gps: { page: null, polling: false, staged: {}, showSettings: false }, // GPS page; staged: setting edits
  rc: { status: null, choices: null, polling: false, showAll: false, modes: {}, seen: {}, stickMode: Number(safeGet("ardutune.stickMode")) === 1 ? 1 : 2 },
  motors: { layout: null, propsOff: false, throttle: 7, seen: [], verdict: null, spinning: null }, // motor test
  tune: { prop: "", cells: null, chemistry: null, pack: null, result: null }, // initial tune inputs and result
  ptable: null, // full parameter list from the vehicle
  pfilter: { text: "", changed: false, standard: false, group: "" },
  popen: null, // parameter whose editor is open
  staged: {}, // name -> value waiting to be written
  fw: null, // firmware info from the vehicle
  releases: null, // what firmware.ardupilot.org offers for the board
  history: null, // flight history: logs grouped by vehicle
  historyBusy: false,
  historyOpen: new Set(), // flights whose parameter changes are shown
  compare: { selected: [], reference: null, extra: [], result: null, running: false }, // flights to compare (paths), the reference path
  vehicleBusy: null, // text while a vehicle task runs
  modal: null,
  toast: null,
};

// ---------- helpers ----------

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Parameter values as ArduPilot shows them: f32 noise trimmed. */
const fmt = (v) => (v === null || v === undefined ? "–" : String(Number(Number(v).toPrecision(6))));
/** A measured number for reading: a decimal comma in Ukrainian. (Parameter values, `fmt`, keep the point.) */
const num = (v, digits = 0) => (v === null || v === undefined ? "–" : LANG === "uk" ? Number(v).toFixed(digits).replace(".", ",") : Number(v).toFixed(digits));
const ms = (v) => (v === null || v === undefined ? "–" : `${num(v)} ms`);
const chip = (kind, text = kind) => `<span class="chip ${esc(kind)}">${esc(text)}</span>`;
const list = (items) => (items?.length ? `<ul class="plain">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "");
const stat = (label, value, sub = "") =>
  `<div class="stat"><div class="label">${esc(label)}</div><div class="value">${value}</div>${sub ? `<div class="sub">${sub}</div>` : ""}</div>`;
const busy = (text) => `<div class="busy"><div class="spinner"></div>${esc(text)}</div>`;

function set(patch) {
  Object.assign(state, patch);
  render();
}

function toast(text, kind = "error") {
  set({ toast: { text: String(text), kind } });
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => set({ toast: null }), kind === "error" ? 9000 : 5000);
}

// ---------- actions ----------

async function openLog(path) {
  set({ loadingLog: path.split(/[\\/]/).pop(), view: "overview" });
  try {
    const log = await invoke("open_log", { path });
    set({ log, analyses: {}, loadingLog: null });
  } catch (e) {
    set({ loadingLog: null, view: state.log ? "overview" : "welcome" });
    toast(e);
  }
}

async function analyse(kind) {
  if (state.analyses[kind]) return;
  state.analyses[kind] = { loading: true };
  render();
  try {
    state.analyses[kind] = { data: await invoke("analysis", { kind }) };
  } catch (e) {
    state.analyses[kind] = { error: String(e) };
  }
  render();
}

function go(view, inWizard = false) {
  // GPS is part of Compass and GPS.
  if (view === "gps") view = "compass";
  // Going anywhere outside the guided setup leaves it (it can be resumed).
  if (!inWizard && state.wizard.open) state.wizard = { ...state.wizard, open: false };
  set({ view, modal: null });
  if (["diagnose", "noise", "filters", "pid"].includes(view)) analyse(view);
  if (view === "connection" && !state.ports) refreshPorts();
  if (view === "vlogs" && state.vehicle && !state.vehicleLogs) refreshVehicleLogs();
  if (view === "vlogs" && state.vehicle) refreshSummary();
  if (view === "params") refreshBackups();
  if (view === "history" || (view === "compare" && !state.history)) refreshHistory();
  if (view === "prearm" && state.vehicle && !state.arming && !state.vehicleBusy) armingCheck();
  if (view === "setup" && state.vehicle && !state.setup && !state.vehicleBusy) setupGuide();
  if (view === "motors" && state.vehicle && !state.motors.layout && !state.vehicleBusy) loadMotors();
  if (view === "tune" && state.vehicle && !state.tune.pack && !state.vehicleBusy) loadPack();
  if (view === "rc" && state.vehicle) pollRc();
  if (view === "compass" && state.vehicle) pollGps();
  if (view === "ports" && state.vehicle) pollPorts();
  if (view === "config" && state.vehicle) loadConfig();
  if (view === "autotune" && state.vehicle) loadAutotune();
  if (view === "build" && state.vehicle) refreshSummary();
  if (view === "accel" && state.vehicle) loadAccel();
  if (view === "battery" && state.vehicle && !state.vehicleBusy) loadBattery();
  if (view === "tune" && state.vehicle && !state.profile) refreshSummary();
  if (view === "assistant") loadMcp();
  if (view === "allparams" && state.vehicle && !state.ptable && !state.vehicleBusy) loadParams();
  if (view === "firmware" && state.vehicle && !state.fw && !state.vehicleBusy) loadFirmware();
}

async function refreshPorts() {
  try {
    set({ ports: await invoke("list_ports") });
  } catch (e) {
    toast(e);
  }
}

async function connect() {
  set({ connecting: true });
  try {
    const vehicle = await invoke("connect", { address: state.address });
    set({ vehicle, connecting: false, vehicleLogs: null, arming: null, setup: null, compass: { cal: null, running: false }, motors: { ...state.motors, layout: null, seen: [], verdict: null, propsOff: false }, tune: { ...state.tune, pack: null, result: null, cells: null, chemistry: null }, ptable: null, staged: {}, popen: null, fw: null, releases: null, autotune: { ...state.autotune, view: null }, logging: null, profile: null, build: { draft: null, calc: {}, showCalc: false } });
    toast(`Connected: ${vehicle.kind}, ${vehicle.params} parameters read.`, "info");
    refreshSummary();
    // A flight controller ArduTune hasn't seen set up: start the guided setup.
    if (!vehicle.name && !readWizard(vehicle.uid)) openWizard();
  } catch (e) {
    set({ connecting: false });
    toast(e);
  } finally {
    hideProgress();
  }
}

async function disconnect() {
  await invoke("disconnect");
  set({ vehicle: null, vehicleLogs: null, autotune: { ...state.autotune, view: null }, logging: null, profile: null, build: { draft: null, calc: {}, showCalc: false } });
}

async function refreshStatus() {
  try {
    set({ vehicle: await invoke("vehicle_status") });
  } catch (e) {
    set({ vehicle: await invoke("vehicle_status").catch(() => null) });
    toast(e);
  }
}

async function vehicleTask(text, fn) {
  set({ vehicleBusy: text });
  try {
    return await fn();
  } catch (e) {
    toast(e);
    if (String(e).includes("connection to the vehicle was lost")) set({ vehicle: null });
  } finally {
    set({ vehicleBusy: null });
    hideProgress();
  }
}

async function refreshVehicleLogs() {
  const logs = await vehicleTask("Reading the log list…", () => invoke("list_vehicle_logs"));
  if (logs) set({ vehicleLogs: logs });
}

async function downloadLog(id) {
  const path = await vehicleTask(`Downloading log ${id}…`, () => invoke("download_vehicle_log", { id: Number(id) }));
  if (path) {
    if (!WEB) set({ vehicleLogs: state.vehicleLogs?.map((l) => (String(l.id) === String(id) ? { ...l, downloaded: path } : l)) ?? null });
    toast(WEB ? `Downloaded ${path.split("/").pop()} (in your browser's downloads). Opening it…` : `Saved to ${path}`, "info");
    await openLog(path);
  }
}

function askDelete(id) {
  const log = state.vehicleLogs?.find((l) => String(l.id) === String(id));
  const what = log ? `log ${log.id} (${log.date ?? "no GPS time"}, ${num(log.size_mb, 1)} MB)` : `log ${id}`;
  const newest = Math.max(...(state.vehicleLogs ?? []).map((l) => l.id)) === Number(id);
  set({ modal: { stage: "delete", title: `Delete ${what}?`, id: Number(id), newest } });
}

function askErase() {
  const n = state.vehicleLogs?.length ?? 0;
  set({ modal: { stage: "delete", title: `Erase all ${n} log${n === 1 ? "" : "s"} on the vehicle?`, id: null } });
}

async function confirmDelete() {
  const { id, newest } = state.modal;
  set({ modal: null });
  const text = id === null ? "Erasing all logs…" : newest ? `Rebooting the flight controller, then deleting log ${id}…` : `Deleting log ${id}…`;
  const logs = await vehicleTask(text, () =>
    id === null ? invoke("erase_vehicle_logs") : invoke("delete_vehicle_log", { id, rebootFirst: !!newest }),
  );
  if (logs) {
    set({ vehicleLogs: logs });
    toast(id === null ? "All logs erased." : `Log ${id} deleted. The remaining logs may be renumbered.`, "info");
  }
}

async function detectSwitch() {
  const m = state.modal;
  set({ modal: { ...m, stage: "switchListening", error: null } });
  try {
    const ch = await invoke("detect_switch", { listenS: 6, option: m.option });
    writeChanges(`switch:${ch}:${m.option}`, `GPS off switch on channel ${ch}`);
  } catch (e) {
    set({ modal: { ...m, stage: "switchLearn", error: String(e) } });
  }
}

async function armingCheck() {
  const listen = 8;
  const report = await vehicleTask(`Running pre-arm checks and listening for ${listen} s — try arming now (props off) to see why it refuses…`, () =>
    invoke("arming_check", { listenS: listen }),
  );
  if (report) set({ arming: report });
}

async function setupGuide() {
  const guide = await vehicleTask("Checking the setup…", () => invoke("setup_guide"));
  if (guide) set({ setup: guide });
}

async function startCompassCal() {
  try {
    await invoke("compass_cal_start");
  } catch (e) {
    return toast(e);
  }
  set({ compass: { cal: { compasses: [], messages: [] }, running: true } });
  while (state.compass.running && state.vehicle) {
    try {
      const cal = await invoke("compass_cal_poll");
      const finished = cal.compasses.length > 0 && cal.compasses.every((c) => c.done);
      set({ compass: { cal, running: state.compass.running && !finished } });
    } catch (e) {
      set({ compass: { ...state.compass, running: false } });
      toast(e);
    }
  }
}

async function loadAccel() {
  try {
    set({ accel: { ...state.accel, status: await invoke("accel_status") } });
  } catch (e) {
    toast(e);
  }
}

async function startAccelCal() {
  try {
    await invoke("accel_cal_start");
  } catch (e) {
    return toast(e);
  }
  set({ accel: { ...state.accel, cal: { position: null, done: null, messages: [] }, running: true, done: [] } });
  while (state.accel.running && state.vehicle) {
    try {
      const cal = await invoke("accel_cal_poll");
      const finished = cal.done !== null;
      set({ accel: { ...state.accel, cal: { ...cal, position: cal.position ?? state.accel.cal?.position ?? null }, running: !finished } });
      if (finished) {
        hideProgress();
        if (cal.done) {
          toast("Accelerometers calibrated.", "info");
          loadAccel();
          set({ setup: null });
        }
      }
    } catch (e) {
      set({ accel: { ...state.accel, running: false } });
      toast(e);
    }
  }
}

async function placeAccel() {
  const pos = state.accel.cal?.position;
  if (!pos) return;
  set({ accel: { ...state.accel, placing: true } });
  try {
    await invoke("accel_cal_place", { position: pos });
    set({ accel: { ...state.accel, placing: false, done: [...state.accel.done, pos], cal: { ...state.accel.cal, position: null } } });
  } catch (e) {
    set({ accel: { ...state.accel, placing: false } });
    toast(e);
  }
}

async function loadBattery() {
  const page = await vehicleTask("Reading the battery…", () => invoke("battery_page"));
  if (page) set({ battery: page });
}

/** A battery sensor calibration from the two numbers typed on the page. */
function calibrateBattery(kind) {
  const read = Number(String(document.getElementById(kind === "volts" ? "bvread" : "bcread")?.value ?? "").replace(",", "."));
  const measured = Number(String(document.getElementById(kind === "volts" ? "bvmeas" : "bcmeas")?.value ?? "").replace(",", "."));
  if (!read || !measured) return toast(kind === "volts" ? "Enter the voltmeter reading." : "Enter both capacities.");
  writeChanges(kind === "volts" ? "battery_volts" : "battery_current", kind === "volts" ? "voltage calibration" : "current calibration", null, { readings: [read, measured] });
}

async function levelAccel(simple) {
  const status = await vehicleTask(simple ? "Calibrating, keep it still…" : "Levelling, keep it still…", () => invoke("accel_level", { simple }));
  if (status) {
    set({ accel: { ...state.accel, status }, setup: null });
    toast(simple ? "Simple calibration done." : "Level saved.", "info");
  }
}

async function finishCompassCal(accept) {
  try {
    await invoke("compass_cal_finish", { accept });
    set({ compass: accept ? { ...state.compass, accepted: true } : { cal: null, running: false } });
    if (accept) toast("Calibration saved. Reboot to use it.", "info");
  } catch (e) {
    toast(e);
  }
}

async function loadMotors() {
  try {
    const layout = await invoke("motor_layout");
    set({ motors: { ...state.motors, layout, seen: layout.positions.map(() => ({ spun: null, spin: null })), verdict: null } });
  } catch (e) {
    set({ motors: { ...state.motors, layout: { error: String(e) } } });
  }
}

const MOTOR_SECONDS = 2;

async function spinMotor(i) {
  const m = state.motors;
  if (!m.propsOff) return toast("Confirm the propellers are off first.");
  set({ motors: { ...m, spinning: i, verdict: null } });
  try {
    await invoke("motor_test", { seq: i + 1, throttle: m.throttle, seconds: MOTOR_SECONDS });
    await new Promise((r) => setTimeout(r, MOTOR_SECONDS * 1000));
  } catch (e) {
    toast(e);
  } finally {
    set({ motors: { ...state.motors, spinning: null } });
  }
}

function observations() {
  return state.motors.seen.map((o) => ({ spun: o.spun === "none" ? null : o.spun, spin: o.spin }));
}

async function checkMotors() {
  const verdict = await vehicleTask("Checking…", () => invoke("motor_check", { observations: observations() }));
  if (verdict) set({ motors: { ...state.motors, verdict } });
}

function setSeen(i, patch) {
  const seen = state.motors.seen.map((o, j) => (j === i ? { ...o, ...patch } : o));
  set({ motors: { ...state.motors, seen, verdict: null } });
}

async function loadPack() {
  try {
    const pack = await invoke("vehicle_pack");
    set({ tune: { ...state.tune, pack, cells: state.tune.cells ?? pack.cells, chemistry: state.tune.chemistry ?? pack.chemistry } });
  } catch (e) {
    toast(e);
  }
}

function tuneInput() {
  const b = state.profile?.profile ?? {};
  return { prop_in: b.prop_in, cells: b.cells ?? null, chemistry: b.chemistry ?? null, blades: b.blades ?? null, motor_kv: b.motor_kv ?? null };
}

async function calculateTune() {
  if (!buildProp()) return toast("Enter the prop size on Drone build first.");
  const result = await vehicleTask("Calculating…", () => invoke("initial_tune", { tune: tuneInput() }));
  if (result) set({ tune: { ...state.tune, result } });
}

async function loadParams() {
  const ptable = await vehicleTask("Reading all parameters with their defaults…", () => invoke("param_table"));
  if (ptable) set({ ptable });
}

/** The value in the open editor, from its number box, option list or bit boxes. */
function editorValue() {
  const bits = [...document.querySelectorAll("[data-pbit]")];
  if (bits.length) return bits.reduce((v, b) => (b.checked ? v + 2 ** Number(b.dataset.pbit) : v), 0);
  const raw = document.getElementById("pval")?.value ?? "";
  return raw.trim() === "" ? NaN : Number(raw);
}

function stageParam(name, value) {
  const row = state.ptable?.rows.find((r) => r.name === name);
  if (!row || !Number.isFinite(value)) return toast("Enter a number.");
  if (row.integer && !Number.isInteger(value)) return toast(`${name} takes whole numbers only.`);
  const staged = { ...state.staged };
  if (value === row.value) delete staged[name];
  else staged[name] = value;
  set({ staged });
}

async function loadFirmware() {
  const fw = await vehicleTask("Reading the firmware version…", () => invoke("firmware_info"));
  if (fw) set({ fw });
}

async function checkReleases() {
  if (!state.fw?.board) return toast("The vehicle didn't report its board name.");
  set({ releases: "loading" });
  try {
    set({ releases: await invoke("firmware_releases", { board: state.fw.board, current: state.fw.version }) });
  } catch (e) {
    set({ releases: null });
    toast(e);
  }
}

async function prepareFirmware(source, path = null) {
  const release = Array.isArray(state.releases) ? state.releases.find((r) => r.channel === source) : null;
  set({ modal: { stage: "fw-loading", title: source === "file" ? "Checking the firmware file" : `Downloading ${source} firmware` } });
  try {
    const prep = await invoke("firmware_prepare", { source, path });
    set({ modal: { stage: "fw-confirm", title: `Flash ${prep.label}`, prep, release, backup: true } });
  } catch (e) {
    set({ modal: null });
    toast(e);
  } finally {
    hideProgress();
  }
}

async function pickFirmware() {
  const path = await invoke("pick_file", { kind: "apj" });
  if (path) prepareFirmware("file", path);
}

async function flashFirmware() {
  const m = state.modal;
  set({ modal: { ...m, stage: "fw-flashing" } });
  try {
    const result = await invoke("firmware_flash", { backup: m.backup });
    set({ modal: { ...m, stage: "fw-done", result }, vehicle: result.vehicle, fw: null, releases: null, ptable: null, setup: null, arming: null });
    if (result.reconnected) loadFirmware();
  } catch (e) {
    set({ modal: { ...m, stage: "fw-failed", error: String(e) }, vehicle: null });
  } finally {
    hideProgress();
  }
}

/** Reboots the flight controller; the desktop app reconnects and reads the parameters again. */
async function reboot() {
  if (WEB) {
    const ok = await vehicleTask("Rebooting…", () => invoke("reboot").then(() => true));
    if (ok) {
      set({ vehicle: null, vehicleLogs: null, modal: null });
      toast("The flight controller is rebooting. Reconnect in a few seconds.", "info");
    }
    return ok;
  }
  set({ modal: null });
  const vehicle = await vehicleTask("Rebooting, then reconnecting…", () => invoke("reboot", { reconnect: true }));
  if (vehicle) {
    set({ vehicle, vehicleLogs: null, setup: null, ptable: null, config: { ...state.config, view: null }, wizard: { ...state.wizard, rebootDue: false } });
    toast("Rebooted and reconnected: the changes are in effect.", "info");
    refreshSummary();
    if (state.view === "config") loadConfig();
    return true;
  }
  // The reconnect failed: the connection is gone.
  refreshStatus();
  return false;
}

/** Reviews and writes the staged parameter edits. */
async function writeEdits() {
  writeValues("parameter edits", Object.entries(state.staged));
}

/** Reviews and writes chosen values, as edits from the parameter list are. */
async function writeValues(title, values) {
  if (!values.length) return;
  set({ modal: { stage: "planning", title, source: "edits" } });
  try {
    const plan = await invoke("prepare_changes", { source: "edits", label: `writing ${title}`, values });
    set({ modal: { stage: "confirm", title, source: "edits", plan, selected: new Set(plan.rows.map((r) => r.name)) } });
  } catch (e) {
    set({ modal: null });
    toast(e);
  }
}

async function loadMcp() {
  try {
    set({ mcp: { ...state.mcp, status: await invoke("mcp_status") } });
  } catch (e) {
    toast(e);
  }
}

/** The prop size from the drone's build, or null. */
const buildProp = () => state.profile?.profile?.prop_in ?? null;

async function loadAutotune() {
  try {
    const view = await invoke("autotune_status", { propIn: buildProp() });
    set({ autotune: { ...state.autotune, view } });
  } catch (e) {
    toast(e);
  }
}

/** The AutoTune readiness and logging mode the sidebar shows, after a connect or a write. */
async function refreshSummary() {
  if (!state.vehicle) return;
  const profile = await invoke("drone_profile").catch(() => null);
  const prop = profile?.profile?.prop_in ?? null;
  const [view, logging] = await Promise.all([invoke("autotune_status", { propIn: prop }).catch(() => null), invoke("logging_status").catch(() => null)]);
  if (!state.vehicle) return;
  set({ profile: profile ?? state.profile, autotune: { ...state.autotune, view: view ?? state.autotune.view }, logging: logging ?? state.logging });
}

async function loadConfig() {
  try {
    set({ config: { ...state.config, view: await invoke("vehicle_config") } });
  } catch (e) {
    toast(e);
  }
}

/** Keeps the serial ports page live while it is open. */
async function pollPorts() {
  if (state.serial.polling) return;
  state.serial.polling = true;
  try {
    while (state.view === "ports" && state.vehicle) {
      if (!state.vehicleBusy && !["planning", "writing"].includes(state.modal?.stage)) {
        const view = await invoke("serial_status");
        set({ serial: { ...state.serial, view } });
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  } catch (e) {
    toast(e);
  } finally {
    state.serial.polling = false;
  }
}

/** Keeps the GPS page live while it is open. */
async function pollGps() {
  if (state.gps.polling) return;
  state.gps.polling = true;
  try {
    while (state.view === "compass" && state.vehicle) {
      // Not while the compass calibrates: listening to the GPS would swallow its progress reports.
      if (state.vehicleBusy || state.compass.running || ["planning", "writing", "switchListening"].includes(state.modal?.stage)) {
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }
      const page = await invoke("gps_status");
      set({ gps: { ...state.gps, page } });
    }
  } catch (e) {
    toast(e);
  } finally {
    state.gps.polling = false;
  }
}

/** Keeps the RC channels page live while it is open. */
async function pollRc() {
  if (state.rc.polling) return;
  state.rc.polling = true;
  if (!state.rc.choices) invoke("rc_choices").then((choices) => set({ rc: { ...state.rc, choices } }));
  try {
    while (state.view === "rc" && state.vehicle) {
      const m = state.modal;
      // Leave the link to a write or a switch search.
      if (state.vehicleBusy || ["planning", "writing", "switchListening", "rcListening", "rcKnobListening"].includes(m?.stage)) {
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }
      const status = await invoke("rc_status");
      if (m?.stage === "rcCalMove" && state.modal === m) {
        const cap = { ...m.captured };
        for (const [ch, lo, hi] of status.ranges) {
          if (!lo) continue;
          const [a, b] = cap[ch] ?? [lo, hi];
          cap[ch] = [Math.min(a, lo), Math.max(b, hi)];
        }
        state.modal = { ...m, captured: cap };
      }
      const seen = { ...state.rc.seen };
      for (const [ch, lo, hi] of status.ranges) {
        if (!lo) continue;
        const s = seen[ch] ?? { lo, hi, vals: new Set() };
        const vals = new Set(s.vals);
        for (const x of [lo, hi]) vals.add(Math.round(x / 8));
        seen[ch] = { lo: Math.min(s.lo, lo), hi: Math.max(s.hi, hi), vals };
      }
      if (m?.stage === "rcSplit" && state.modal === m) {
        const val = (ch) => status.view.channels[Number(ch) - 1]?.value ?? 0;
        const [a, b] = [val(m.a), val(m.b)];
        const pos = a > 1800 && b < 1200 ? "up" : a < 1200 && b < 1200 ? "mid" : b > 1800 && a < 1200 ? "down" : null;
        if (pos && !m.checked[pos]) state.modal = { ...m, checked: { ...m.checked, [pos]: true } };
      }
      set({ rc: { ...state.rc, status, seen } });
    }
  } catch (e) {
    toast(e);
  } finally {
    state.rc.polling = false;
  }
}

async function detectRcSwitch() {
  const m = state.modal;
  set({ modal: { ...m, stage: "rcListening", error: null } });
  try {
    const ch = await invoke("detect_switch", { listenS: 6, option: m.option[0] });
    writeChanges(`switch:${ch}:${m.option[0]}`, `"${m.option[1]}" on channel ${ch}`);
  } catch (e) {
    set({ modal: { ...m, stage: "rcAssign", error: String(e) } });
  }
}

/** Free channels that haven't moved, for a transmitter mix; ExpressLRS sends 6-12 in every mode. */
function quietChannels() {
  const chans = (state.rc.status?.view.channels ?? []).filter((c) => c.kind === "free" && c.ch > 4 && !rcUsed(c));
  return [...chans.filter((c) => c.ch >= 6 && c.ch <= 12), ...chans.filter((c) => c.ch < 6 || c.ch > 12)].map((c) => c.ch);
}

function startSplit() {
  const [a, b] = quietChannels();
  set({ modal: { stage: "rcSplit", title: "Two functions on a 3-position switch", up: "", down: "", a: a ?? "", b: b ?? "", sw: "SA", checked: {}, error: null } });
}

/** Knob defaults: half to one and a half times the gain it tunes. */
function knobRange(tune) {
  const st = state.rc.status;
  const target = state.rc.choices?.tune.find(([v]) => v === Number(tune))?.[2];
  const now = target ? st?.tuning[target] : null;
  const round = (x) => Number(x.toPrecision(3));
  if (now) return { min: round(now * 0.5), max: round(now * 1.5), now, target };
  return { min: st?.tuning.TUNE_MIN ?? 0, max: st?.tuning.TUNE_MAX ?? 0, now: null, target };
}

function startKnob(d) {
  const tune = state.rc.choices?.tune.find(([v]) => v === 4)?.[0] ?? state.rc.choices?.tune[0]?.[0] ?? 4;
  const r = knobRange(tune);
  set({ modal: { stage: "rcKnob", title: "Set up a knob", ch: d.ch ? Number(d.ch) : null, func: "219", tune: String(tune), min: String(r.min), max: String(r.max), error: null } });
}

async function detectKnob() {
  const m = state.modal;
  set({ modal: { ...m, stage: "rcKnobListening", error: null } });
  try {
    const ch = await invoke("detect_switch", { listenS: 6, option: Number(m.func) });
    set({ modal: { ...m, stage: "rcKnob", ch } });
  } catch (e) {
    set({ modal: { ...m, stage: "rcKnob", error: String(e) } });
  }
}

function writeKnob() {
  const m = state.modal;
  const name = state.rc.choices?.options.find(([v]) => v === Number(m.func))?.[1] ?? "function";
  if (m.func === "219") writeChanges(`knob:${m.ch}:${m.tune}:${Number(m.min)}:${Number(m.max)}`, `tuning knob on channel ${m.ch}`);
  else writeChanges(`switch:${m.ch}:${m.func}`, `"${name}" on channel ${m.ch}`);
}

function writeSplit() {
  const m = state.modal;
  writeChanges(`split:${m.a}:${m.up}:${m.b}:${m.down}`, `two functions on switch ${m.sw}`);
}

function finishRcCalibration() {
  const m = state.modal;
  const chans = state.rc.status?.view.channels ?? [];
  const captured = Object.entries(m.captured).map(([ch, [lo, hi]]) => [Number(ch), lo, hi, chans[Number(ch) - 1]?.value ?? lo]);
  writeChanges("rc_calibration", "radio calibration", null, { captured });
}

/** Shows what writing a set of recommendations would change, then writes on confirmation. */
async function writeChanges(source, title, path = null, extra = {}) {
  if (!state.vehicle) {
    set({ modal: { stage: "connect", title: `Write ${title}` } });
    return;
  }
  set({ modal: { stage: "planning", title, source } });
  try {
    const verb = source === "file" ? "restoring" : "writing";
    const plan = await invoke("prepare_changes", { source, path, label: `${verb} ${title}`, inputs: extra });
    set({ modal: { stage: "confirm", title, source, plan, selected: new Set(plan.rows.map((r) => r.name)) } });
  } catch (e) {
    set({ modal: null });
    toast(e);
  }
}

async function confirmWrite(backup) {
  const m = state.modal;
  set({ modal: { ...m, stage: "writing", backup } });
  try {
    const result = await invoke("apply_changes", { names: [...m.selected], backup });
    const staged = { ...state.staged };
    if (m.source === "edits") result.results.filter((x) => !x.error).forEach((x) => delete staged[x.name]);
    set({ modal: { ...m, stage: "done", result }, backups: null, setup: state.view === "setup" ? state.setup : null, staged });
    if (state.view === "allparams") loadParams();
    if (state.view === "setup") setupGuide();
    if (state.view === "tune") set({ tune: { ...state.tune, result: null } });
    if (state.view === "motors") {
      set({ motors: { ...state.motors, layout: null } });
      loadMotors();
    }
    if (state.view === "params") refreshBackups();
    if (state.view === "battery") loadBattery();
    refreshSummary();
  } catch (e) {
    set({ modal: { ...m, stage: "confirm" } });
    toast(e);
  } finally {
    hideProgress();
  }
}

async function pickLog() {
  const path = await invoke("pick_file", { kind: "log" });
  if (path) openLog(path);
}

async function pickParamFile() {
  const path = await invoke("pick_file", { kind: "param" });
  if (path) writeChanges("file", path.split(/[\\/]/).pop(), path);
}

async function refreshHistory() {
  if (state.historyBusy) return;
  set({ historyBusy: true });
  try {
    set({ history: await invoke("flight_history") });
  } catch (e) {
    toast(e);
  } finally {
    set({ historyBusy: false });
    hideProgress();
  }
}

async function importLog() {
  const path = await invoke("pick_file", { kind: "log" });
  if (!path) return;
  try {
    await invoke("import_log", { path });
    refreshHistory();
  } catch (e) {
    toast(e);
  }
}

async function refreshBackups() {
  try {
    set({ backups: await invoke("list_backups") });
  } catch (e) {
    toast(e);
  }
}

async function backupNow() {
  const note = document.getElementById("note")?.value ?? "";
  const vehicle = await vehicleTask("Reading parameters for the backup…", () => invoke("backup_params", { note }));
  if (vehicle) {
    set({ vehicle });
    toast(`Backed up ${vehicle.params} parameters.`, "info");
    refreshBackups();
  }
}

async function nameDrone(uid, name) {
  try {
    const fromLog = state.modal?.fromLog ?? false;
    const board = state.modal?.board ?? null;
    const vehicle = await invoke("name_drone", { uid, name, board, fromLog });
    set({ modal: null, ...(vehicle && state.vehicle ? { vehicle } : {}) });
    if (state.view === "params") refreshBackups();
    if (state.view === "history") refreshHistory();
  } catch (e) {
    toast(e);
  }
}

async function assignBackup(path) {
  try {
    await invoke("assign_backup", { path });
    refreshBackups();
  } catch (e) {
    toast(e);
  }
}

function backupLabel(b) {
  return b.saved ? `the backup from ${b.saved} UTC` : b.file_name;
}

function restoreBackup(path) {
  const b = state.backups?.find((x) => x.path === path);
  writeChanges("file", b ? backupLabel(b) : path, path);
}

function askDeleteBackup(path) {
  const b = state.backups?.find((x) => x.path === path);
  set({ modal: { stage: "deleteBackup", title: `Delete ${b ? backupLabel(b) : "this backup"}?`, path } });
}

async function confirmDeleteBackup() {
  const { path } = state.modal;
  set({ modal: null });
  try {
    await invoke("delete_backup", { path });
    refreshBackups();
  } catch (e) {
    toast(e);
  }
}

async function openSample() {
  set({ loadingLog: "sample flight", view: "overview" });
  try {
    set({ log: await invoke("open_sample"), analyses: {}, loadingLog: null });
  } catch (e) {
    set({ loadingLog: null });
    toast(e);
  }
}

const actions = {
  go: (d) => go(d.view),
  pickLog,
  openSample,
  pickParamFile,
  backupNow,
  restoreBackup: (d) => restoreBackup(d.path),
  askDeleteBackup: (d) => askDeleteBackup(d.path),
  confirmDeleteBackup,
  assignBackup: (d) => assignBackup(d.path),
  askNameDrone: (d) =>
    set({ modal: { stage: "nameDrone", title: d.name ? `Rename ${d.name}` : "Name this vehicle", uid: d.uid, name: d.name ?? "", fromLog: d.fromLog === "true", board: d.board ?? null } }),
  refreshHistory,
  rcAssign: (d) =>
    set({ modal: { stage: "rcAssign", title: d.option ? `Put "${d.oname}" on a switch` : "Put a function on a switch", ch: d.ch ? Number(d.ch) : null, option: d.option ? [Number(d.option), d.oname] : null, query: "", error: null } }),
  rcPick: (d) => set({ modal: { ...state.modal, option: [Number(d.value), d.name], error: null } }),
  rcUnpick: () => set({ modal: { ...state.modal, option: null } }),
  rcAssignChannel: (d) => {
    const m = state.modal;
    const ch = Number(d.ch ?? document.getElementById("rcch")?.value);
    if (ch) writeChanges(`switch:${ch}:${m.option[0]}`, `"${m.option[1]}" on channel ${ch}`);
  },
  detectRcSwitch,
  rcRemove: (d) => writeChanges(`switch:${d.ch}:0`, `removing "${d.role}" from channel ${d.ch}`),
  rcReverse: (d) => writeValues(`channel ${d.ch} ${d.rev === "true" ? "normal" : "reversed"}`, [[`RC${d.ch}_REVERSED`, d.rev === "true" ? 0 : 1]]),
  rcShowAll: () => set({ rc: { ...state.rc, showAll: !state.rc.showAll } }),
  portEdit: (d) => {
    const p = state.serial.view?.ports.find((x) => x.n === Number(d.n));
    set({ modal: { stage: "portEdit", title: `Set up SERIAL${d.n}`, n: Number(d.n), custom: false, protocol: p?.protocol ?? -1, baud: p?.baud ?? 115, options: 0 } });
  },
  portPick: (d) => set({ modal: { stage: "portPick", title: `Which port is the ${state.serial.view?.setups.find((s) => s.id === d.setup)?.name ?? "device"} wired to?`, setup: d.setup } }),
  portSetup: (d) => {
    const n = Number(d.n ?? document.getElementById("portn")?.value);
    const name = state.serial.view?.setups.find((s) => s.id === d.setup)?.name ?? d.setup;
    writeChanges(`serial:${n}:${d.setup}`, `SERIAL${n}: ${name.toLowerCase()}`);
  },
  portCustom: () => set({ modal: { ...state.modal, custom: true } }),
  portWriteCustom: () => {
    const m = state.modal;
    writeValues(`SERIAL${m.n} settings`, [[`SERIAL${m.n}_PROTOCOL`, Number(m.protocol)], [`SERIAL${m.n}_BAUD`, Number(m.baud)], [`SERIAL${m.n}_OPTIONS`, Number(m.options)]]);
  },
  goPorts: () => go("ports"),
  gpsSettings: () => set({ gps: { ...state.gps, showSettings: !state.gps.showSettings } }),
  gpsDiscard: () => set({ gps: { ...state.gps, staged: {} } }),
  gpsWrite: () => {
    writeValues("GPS settings", Object.entries(state.gps.staged).map(([n, v]) => [n, Number(v)]));
    set({ gps: { ...state.gps, staged: {} } });
  },
  gpsAccept: async () => {
    try {
      await invoke("gps_accept_position");
      toast("ArduTune now compares with this position.", "info");
    } catch (e) {
      toast(e);
    }
  },
  mcpToggle: async (d) => {
    try {
      set({ mcp: { ...state.mcp, status: await invoke("mcp_set_enabled", { enabled: d.on === "true" }) } });
    } catch (e) {
      toast(e);
    }
  },
  mcpNewToken: async () => {
    try {
      set({ mcp: { ...state.mcp, status: await invoke("mcp_new_token") } });
      toast("New token: set the assistant up again with it.", "info");
    } catch (e) {
      toast(e);
    }
  },
  mcpShowToken: () => set({ mcp: { ...state.mcp, showToken: !state.mcp.showToken } }),
  copyText: async (d) => {
    try {
      await navigator.clipboard.writeText(d.text);
      toast("Copied.", "info");
    } catch {
      toast("Couldn't copy: select the text and copy it instead.");
    }
  },
  rcStickMode: (d) => {
    try {
      localStorage.setItem("ardutune.stickMode", d.mode);
    } catch {}
    set({ rc: { ...state.rc, stickMode: Number(d.mode) } });
  },
  rcSplit: startSplit,
  writeSplit,
  rcKnob: startKnob,
  detectKnob,
  writeKnob,
  rcKnobChannel: () => {
    const ch = Number(document.getElementById("rcknobch")?.value);
    if (ch) set({ modal: { ...state.modal, ch } });
  },
  rcWriteModes: () => {
    writeValues("flight modes", Object.entries(state.rc.modes).map(([n, v]) => [n, Number(v)]));
    set({ rc: { ...state.rc, modes: {} } });
  },
  rcCal: () => set({ modal: { stage: "rcCalStart", title: "Calibrate the radio" } }),
  rcCalMove: () => set({ modal: { ...state.modal, stage: "rcCalMove", captured: {} } }),
  rcCalCentre: () => set({ modal: { ...state.modal, stage: "rcCalCentre" } }),
  finishRcCalibration,
  askGpsSwitch: () => set({ modal: { stage: "switchLearn", title: "Put the GPS on a switch", option: 65, error: null } }),
  detectSwitch,
  importLog,
  openHistoryLog: (d) => openLog(d.path),
  toggleChanges: (d) => {
    const open = new Set(state.historyOpen);
    open.has(d.path) ? open.delete(d.path) : open.add(d.path);
    set({ historyOpen: open });
  },
  saveDroneName: (d) => nameDrone(d.uid, document.getElementById(d.uid === state.modal?.uid ? "droneName" : "droneNameInline")?.value ?? ""),
  armingCheck,
  setupGuide,
  calculateTune,
  startCompassCal,
  cancelCompassCal: () => {
    state.compass.running = false;
    finishCompassCal(false);
  },
  acceptCompassCal: () => finishCompassCal(true),
  spinMotor: (d) => spinMotor(Number(d.index)),
  checkMotors,
  writeMotors: () => writeChanges("motors", "motor order and direction fixes", null, { observations: observations() }),
  saveBuild: () => saveBuild(),
  runCompare: () => runCompare(),
  compareAddLog: () => compareAddLog(),
  compareClear: () => set({ compare: { ...state.compare, selected: [], reference: null, result: null } }),
  goCompare: () => go("compare"),
  openWizard: (d) => openWizard(d.step || null),
  wizardGo: (d) => wizardGo(d.step),
  wizardNext: () => wizardNext(),
  wizardBack: () => wizardMove(-1),
  wizardSkip: () => wizardNext(true),
  closeWizard: () => set({ wizard: { ...state.wizard, open: false } }),
  wizardRebootLater: () => set({ wizard: { ...state.wizard, rebootDue: true }, modal: null }),
  loadBattery: () => loadBattery(),
  calibrateVolts: () => calibrateBattery("volts"),
  calibrateCurrent: () => calibrateBattery("current"),
  startAccelCal: () => startAccelCal(),
  placeAccel: () => placeAccel(),
  levelAccel: () => levelAccel(false),
  simpleAccel: () => levelAccel(true),
  stopAccelCal: () => set({ accel: { ...state.accel, running: false, cal: null, done: [] } }),
  toggleWeightCalc: () => set({ build: { ...state.build, showCalc: !state.build.showCalc } }),
  useWeightTotal: () => {
    if (state.build.draft) state.build.draft.weight_g = String(Math.round(weightTotal()));
    set({ build: { ...state.build, showCalc: false } });
  },
  writeTune: () => writeChanges("initial_tune", `initial tune for ${state.tune.result.prop_in}" props`, null, { tune: tuneInput() }),
  loadParams,
  loadFirmware,
  checkReleases,
  installRelease: (d) => prepareFirmware(d.channel),
  pickFirmware,
  flashFirmware,
  openParam: (d) => set({ popen: state.popen === d.name ? null : d.name }),
  stageParam: (d) => stageParam(d.name, editorValue()),
  defaultParam: (d) => stageParam(d.name, Number(d.value)),
  unstageParam: (d) => {
    const staged = { ...state.staged };
    delete staged[d.name];
    set({ staged });
  },
  discardStaged: () => set({ staged: {} }),
  writeStaged: () => writeEdits(),
  refreshPorts,
  connect,
  disconnect,
  refreshStatus,
  reboot,
  refreshVehicleLogs,
  downloadLog: (d) => downloadLog(d.id),
  askDelete: (d) => askDelete(d.id),
  askErase,
  confirmDelete,
  write: (d) => (WEB && !state.vehicle ? toast("Connect to the vehicle first (Connect, at the top of the sidebar).", "info") : writeChanges(d.source, d.title)),
  confirmWrite: () => confirmWrite(false),
  backupAndWrite: () => confirmWrite(true),
  closeModal: () => {
    set({ modal: null });
    if (state.view === "config" && state.vehicle) loadConfig();
    if (state.view === "autotune" && state.vehicle) loadAutotune();
  },
  configWrite: () => {
    writeValues("frame and hardware settings", Object.entries(state.config.staged).map(([n, v]) => [n, Number(v)]));
    set({ config: { ...state.config, staged: {} } });
  },
  configDiscard: () => set({ config: { ...state.config, staged: {} } }),
  closeToast: () => set({ toast: null }),
  closeLog: async () => {
    try {
      await invoke("close_log");
    } catch (e) {
      toast(e);
    }
    const needsLog = LOG_VIEWS.some(([v]) => v === state.view);
    set({ log: null, analyses: {}, view: needsLog ? "welcome" : state.view });
    if (state.view === "autotune" && state.vehicle) loadAutotune();
  },
  retry: (d) => {
    delete state.analyses[d.kind];
    analyse(d.kind);
  },
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (el && !el.disabled) actions[el.dataset.action]?.(el.dataset);
});

document.addEventListener("change", (e) => {
  const tgt = e.target;
  if (tgt.id === "fwbackup" && state.modal) state.modal.backup = tgt.checked;
  if (tgt.name === "port") set({ address: tgt.value });
  if (tgt.dataset.mfield && state.modal) {
    const patch = { [tgt.dataset.mfield]: tgt.value };
    if (["a", "b", "sw"].includes(tgt.dataset.mfield)) patch.checked = {};
    if (tgt.dataset.mfield === "tune") {
      const r = knobRange(tgt.value);
      Object.assign(patch, { min: String(r.min), max: String(r.max) });
    }
    set({ modal: { ...state.modal, ...patch } });
  }
  if (tgt.dataset.pfield && state.modal) set({ modal: { ...state.modal, [tgt.dataset.pfield]: Number(tgt.value) } });
  if (tgt.dataset.pbit !== undefined && state.modal) {
    const bit = 1 << Number(tgt.dataset.pbit);
    set({ modal: { ...state.modal, options: tgt.checked ? state.modal.options | bit : state.modal.options & ~bit } });
  }
  if (tgt.dataset.scope && tgt.dataset.sname) {
    const scope = tgt.dataset.scope;
    const name = tgt.dataset.sname;
    const setting = formSettings(scope).find((s) => s.name === name);
    const before = state[scope].staged[name] ?? setting?.value ?? 0;
    const bits = tgt.dataset.bit !== undefined;
    const value = bits ? (tgt.checked ? before | (1 << Number(tgt.dataset.bit)) : before & ~(1 << Number(tgt.dataset.bit))) : Number(tgt.value);
    const staged = { ...state[scope].staged };
    const same = setting?.value !== null && setting?.value !== undefined && Math.abs(value - setting.value) <= Math.abs(setting.value) * 1e-6;
    if (same || (!bits && tgt.value === "")) delete staged[name];
    else staged[name] = value;
    set({ [scope]: { ...state[scope], staged } });
  }
  if (tgt.dataset.fltmode) set({ rc: { ...state.rc, modes: { ...state.rc.modes, [tgt.dataset.fltmode]: tgt.value } } });
  if (tgt.id === "propsOff") set({ motors: { ...state.motors, propsOff: tgt.checked } });
  if (tgt.id === "mthrottle") set({ motors: { ...state.motors, throttle: Number(tgt.value) } });
  if (tgt.dataset.mspun !== undefined) setSeen(Number(tgt.dataset.mspun), { spun: tgt.value === "" ? null : tgt.value === "none" ? "none" : Number(tgt.value) });
  if (tgt.dataset.mspin !== undefined) setSeen(Number(tgt.dataset.mspin), { spin: tgt.value || null });
  const m = state.modal;
  if (m?.selected && tgt.dataset.name) {
    tgt.checked ? m.selected.add(tgt.dataset.name) : m.selected.delete(tgt.dataset.name);
    render();
  }
  if (m?.selected && tgt.id === "selectAll") {
    m.selected = new Set(tgt.checked ? m.plan.rows.map((r) => r.name) : []);
    render();
  }
});

document.addEventListener("input", (e) => {
  if (e.target.id === "address") state.address = e.target.value;
  if (e.target.id === "rcq" && state.modal) set({ modal: { ...state.modal, query: e.target.value } });
  // Drone build: kept as typed without re-rendering, so nothing is lost if the page redraws.
  const bf = e.target.dataset.build;
  if (bf && state.build.draft) state.build.draft[bf] = e.target.value;
  const part = e.target.dataset.wpart;
  if (part) {
    state.build.calc[part] = e.target.value;
    const total = document.getElementById("wtotal");
    if (total) total.textContent = `${Math.round(weightTotal())} g`;
  }
  if (e.target.id === "psearch") set({ pfilter: { ...state.pfilter, text: e.target.value }, popen: null });
});

document.addEventListener("change", (e) => {
  if (e.target.id === "langsel") setLanguage(e.target.value);
  const cmp = e.target.dataset.cmp;
  if (cmp !== undefined) {
    const c = state.compare;
    const selected = e.target.checked ? [...c.selected.filter((p) => p !== cmp), cmp] : c.selected.filter((p) => p !== cmp);
    const reference = selected.includes(c.reference) ? c.reference : (selected[0] ?? null);
    set({ compare: { ...c, selected, reference, result: null } });
  }
  if (e.target.name === "cmpref") set({ compare: { ...state.compare, reference: e.target.value, result: null } });
  const f = e.target.dataset.pfilter;
  if (f === "group") set({ pfilter: { ...state.pfilter, group: e.target.value } });
  else if (f) set({ pfilter: { ...state.pfilter, [f]: e.target.checked } });
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.dataset.build) saveBuild();
  if (e.key === "Enter" && e.target.id === "droneNameInline") nameDrone(state.vehicle?.uid, e.target.value);
  if (e.key === "Enter" && e.target.id === "droneName") nameDrone(state.modal?.uid, e.target.value);
  if (e.key === "Enter" && e.target.id === "pval" && state.popen) stageParam(state.popen, editorValue());
});

// ---------- progress (updated in place: events arrive ten times a second) ----------

let progressEl = null;

// The AI assistant (MCP server): proposals open the usual review; what it
// connects or opens shows up here too.
tauri.event.listen("mcp-proposal", ({ payload: p }) => {
  if (["writing", "planning"].includes(state.modal?.stage)) return;
  set({ modal: { stage: "confirm", title: `${p.title} (proposed by the AI assistant)`, source: "mcp", plan: p.plan, selected: new Set(p.plan.rows.map((r) => r.name)) } });
});
tauri.event.listen("vehicle-changed", ({ payload }) => {
  set({ vehicle: payload });
  refreshSummary();
});
tauri.event.listen("log-opened", ({ payload }) => set({ log: payload, analyses: {}, loadingLog: null }));
tauri.event.listen("mcp-activity", ({ payload }) => {
  if (state.mcp.status) set({ mcp: { ...state.mcp, status: { ...state.mcp.status, activity: [payload, ...state.mcp.status.activity].slice(0, 40) } } });
});

tauri.event.listen("progress", ({ payload: p }) => {
  if (!progressEl) {
    progressEl = document.createElement("div");
    progressEl.className = "progress";
    document.body.append(progressEl);
  }
  const pct = p.total ? (100 * p.done) / p.total : 0;
  const big = p.total > 100000;
  const amount = big ? `${(p.done / 1e6).toFixed(1)} / ${(p.total / 1e6).toFixed(1)} MB` : `${p.done} / ${p.total}`;
  progressEl.innerHTML = `<div>${esc(p.task)} — ${amount} (${pct.toFixed(0)}%)</div><div class="bar"><div style="width:${pct}%"></div></div>`;
});

function hideProgress() {
  progressEl?.remove();
  progressEl = null;
}

// ---------- views ----------

function header() {
  const v = state.vehicle;
  const pill = v
    ? `<span class="dot ${v.armed ? "armed" : "on"}"></span>${esc(v.label ?? `${v.kind} · sys ${v.system_id}`)} · ${esc(v.armed ? t("header-armed") : t("header-disarmed"))}`
    : `<span class="dot"></span>${esc(t("header-no-vehicle"))}`;
  return `
    <div class="brand">Ardu<span>Tune</span></div>
    <button class="btn" data-action="pickLog">${esc(t("header-open-log"))}</button>
    <div class="file">${state.log ? esc(state.log.path) : ""}</div>
    <select id="langsel" class="langsel" title="${esc(t("header-language"))}">${LANGUAGES.map(([l, name]) => `<option value="${l}" ${l === LANG ? "selected" : ""}>${name}</option>`).join("")}</select>
    <button class="pill" data-action="go" data-view="connection">${pill}</button>`;
}

function nav() {
  const needsLog = (id) => LOG_VIEWS.some(([v]) => v === id);
  const item = (id) => {
    const desktopOnly = WEB && WEB_DESKTOP_ONLY.has(id);
    const off = desktopOnly || (needsLog(id) && !state.log);
    const why = desktopOnly ? t("nav-needs-desktop") : t("nav-needs-log");
    return `<button data-action="go" data-view="${id}" class="${state.view === id ? "active" : ""}" ${off ? `disabled title="${esc(why)}"` : ""}>${esc(navLabel(id))}${badge(id)}</button>`;
  };
  // Which log the analyses below it work on.
  const log = state.log
    ? `<div class="navlog open"><div class="navlogname" title="${esc(state.log.path)}">${esc(state.log.file_name)}</div>
        <div class="navlogacts"><button class="link" data-action="pickLog">${esc(t("navlog-open-another"))}</button> · <button class="link" data-action="closeLog">${esc(t("navlog-close"))}</button></div></div>`
    : `<div class="navlog muted">${t("navlog-none-html", { open: `<button class="link" data-action="pickLog">${esc(t("navlog-open-one"))}</button>`, history: `<button class="link" data-action="go" data-view="history">${esc(navLabel("history"))}</button>` })}</div>`;
  const v = state.vehicle;
  const connection = `<button data-action="go" data-view="connection" class="navconn ${state.view === "connection" ? "active" : ""}" title="${esc(v?.label ?? t("nav-connect-title"))}"><span><span class="dot ${v ? (v.armed ? "armed" : "on") : ""}"></span> ${v ? esc(v.label ?? t("vehicle")) : esc(t("nav-connect"))}</span></button>`;
  const b = state.profile;
  const drone = v && b
    ? `<div class="navdrone"><div class="muted">${esc(buildSummary(b.profile) || t("navdrone-no-build"))}</div>
        <button class="link" data-action="go" data-view="build">${esc(b.missing.length ? t("navdrone-to-fill", { n: b.missing.length }) : t("navdrone-edit-build"))}</button> · ${wizardLink()}</div>`
    : "";
  return (
    connection +
    drone +
    NAV.map(([key, items]) => `<h3>${esc(t(`nav-section-${key}`))}</h3>${items.map((i) => (i === "log" ? log : item(i))).join("")}`).join("")
  );
}

function badge(id) {
  if (id === "overview" && state.log) {
    const r = state.log.readiness;
    return r.filter_ready && r.pid_ready ? chip("pass", "ready") : chip("warn", "check");
  }
  if (id === "build" && state.vehicle && state.profile?.missing.length) return chip("warn", state.profile.missing.length);
  if (id === "autotune" && state.vehicle && state.autotune.view) {
    const r = state.autotune.view.readiness;
    return r === "ready" ? chip("pass", "ready") : r === "check" ? chip("warn", "check") : chip("fail", "not ready");
  }
  if (id === "vlogs" && state.vehicle && state.logging) {
    const m = state.logging.mode;
    return m === "tuning" ? chip("info", "tuning") : m === "normal" ? chip("info", "normal") : chip("warn", "mixed");
  }
  if (id === "diagnose") {
    const d = state.analyses.diagnose?.data?.report;
    if (d?.incidents?.length) return chip("fail", d.incidents.length);
  }
  return "";
}

function welcome() {
  return `<div class="welcome">
    <h1>${esc(t("welcome-title"))}</h1>
    <p class="lead">${esc(t("welcome-lead"))}</p>
    <div class="card" data-action="pickLog"><h2>${esc(t("welcome-open-log"))}</h2><div class="muted">${t("welcome-open-log-hint-html")}</div></div>
    <div class="card" data-action="go" data-view="connection"><h2>${esc(t("welcome-connect"))}</h2><div class="muted">${esc(WEB ? t("welcome-connect-web") : t("welcome-connect-desktop"))}</div></div>
    <div class="card" data-action="openSample"><h2>${esc(t("welcome-sample"))}</h2><div class="muted">${esc(t("welcome-sample-hint"))}</div></div>
  </div>`;
}

function overview() {
  if (state.loadingLog) return busy(`Reading ${state.loadingLog}…`);
  const l = state.log;
  const r = l.readiness;
  const areas = [
    ["general", "General"],
    ["vibration", "Vibration"],
    ["filters", "Filters"],
    ["pid", "PID"],
  ];
  const readyChip = (ok) => (ok ? chip("pass", "ready") : chip("fail", "not yet"));
  return `
    <h1>${esc(l.file_name)}</h1>
    <p class="lead">Log readiness: does this flight have what filter and PID tuning need?</p>
    <div class="stats">
      ${l.vehicle ? stat("Vehicle", esc(l.vehicle.label), l.vehicle.named ? esc(l.vehicle.board) : "") : ""}
      ${stat("Firmware", esc(r.firmware ?? "unknown").replace(/ \(.*\)$/, ""), esc(r.firmware?.match(/\((.*)\)/)?.[1] ?? ""))}
      ${stat("Flight", `${num(l.flight_s)} s`, `${l.flight_periods} period(s) · log ${num(r.log_duration_s)} s`)}
      ${stat("File", `${num(l.size_mb, 1)} MB`, `${l.messages.toLocaleString()} messages`)}
      ${stat("Filter tuning", readyChip(r.filter_ready))}
      ${stat("PID tuning", readyChip(r.pid_ready))}
    </div>
    ${l.truncated || l.corrupt_dropped ? `<div class="banner warn">The log is ${l.truncated ? "truncated" : "partly corrupt"}${l.corrupt_dropped ? ` (${l.corrupt_dropped} damaged records dropped)` : ""}. Results may be incomplete.</div>` : ""}
    ${recommendations(r)}
    <div class="card">
      ${areas
        .map(([area, title]) => {
          const checks = r.checks.filter((c) => c.area === area);
          if (!checks.length) return "";
          return `<h2 style="margin-top:6px">${title}</h2><ul class="checks">${checks
            .map((c) => `<li><div>${chip(c.status)}</div><div><div class="title">${esc(c.title)}</div>${c.detail ? `<div class="detail">${esc(c.detail)}</div>` : ""}</div></li>`)
            .join("")}</ul>`;
        })
        .join("")}
    </div>
    ${r.flight_plan.length ? `<div class="card"><h2>Next test flight</h2><ol>${r.flight_plan.map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div>` : ""}`;
}

function recommendations(r) {
  if (!r.recommended_params.length) return "";
  return `<div class="card">
    <h2>Set these before the next flight</h2>
    <table><tr><th>Parameter</th><th class="num">In log</th><th class="num">Set to</th><th>Why</th></tr>
    ${r.recommended_params
      .map((p) => `<tr><td class="mono">${esc(p.name)}</td><td class="num">${p.current === null ? "–" : fmt(p.current)}</td><td class="num new">${fmt(p.value)}</td><td>${esc(p.reason)}</td></tr>`)
      .join("")}</table>
    <div class="actions"><button class="btn primary" data-action="write" data-source="readiness" data-title="logging for tuning">Write to vehicle…</button>
    <span class="hint">Checked again against the vehicle's current values first.</span></div>
  </div>`;
}

/** Shared loading / error wrapper for the analysis views. */
function analysisView(kind, render) {
  const a = state.analyses[kind];
  if (!a || a.loading) return busy("Analysing…");
  if (a.error)
    return `<div class="banner warn">${esc(a.error)}</div><button class="btn" data-action="retry" data-kind="${kind}">Try again</button>`;
  return render(a.data.report, a.data.svg);
}

function findingBlock(f, n) {
  return `<div class="finding ${esc(f.confidence)}">
    <div>${n ? `${n}. ` : ""}${chip(f.confidence === "high" ? "fail" : f.confidence === "medium" ? "warn" : "info", f.confidence)} <span class="title">${esc(f.title)}</span></div>
    ${list(f.evidence)}
    ${f.advice ? `<div class="advice"><b>What to do:</b> ${esc(f.advice)}</div>` : ""}
  </div>`;
}

function diagnoseView(d) {
  const incidents = d.incidents
    .map(
      (inc, i) => `<div class="card">
      <h2>Incident ${i + 1}${inc.mode ? ` · ${esc(inc.mode)}` : ""}</h2>
      <p>${esc(inc.summary)}</p>
      ${inc.findings.length ? `<h2 style="margin-top:18px">Likely causes, most likely first</h2>${inc.findings.map((f, j) => findingBlock(f, j + 1)).join("")}` : ""}
      <h2 style="margin-top:18px">Timeline</h2>
      <table>${inc.timeline.map((e) => `<tr><td class="num" style="width:90px">${num(e.time_s, 2)} s</td><td>${esc(e.text)}</td></tr>`).join("")}</table>
      ${inc.ruled_out.length ? `<h2 style="margin-top:18px">Ruled out</h2>${list(inc.ruled_out)}` : ""}
    </div>`,
    )
    .join("");
  return `
    <h1>Crash diagnosis</h1>
    <p class="lead">Losses of control and in-flight log ends, with their likely causes.</p>
    ${d.incidents.length ? incidents : `<div class="banner pass">No loss of control or crash found in this log.</div>`}
    ${d.warnings.length ? `<div class="card"><h2>Other problems in this flight</h2>${d.warnings.map((w) => findingBlock(w)).join("")}</div>` : ""}`;
}

function peakClass(c, blades = null) {
  switch (c.kind) {
    case "motor_harmonic":
      return `Motor harmonic ${c.harmonic}${c.harmonic === blades ? " · blade pass" : ""}${c.tracks_rpm === true ? " (tracks RPM)" : ""}`;
    case "fixed_frequency":
      return "Fixed frequency (frame resonance?)";
    case "control_band":
      return "Control-band motion";
    default:
      return "Unclassified";
  }
}

function noiseView(r, svg) {
  const yesNo = (v) => (v === true ? chip("pass", "yes") : v === false ? chip("warn", "no") : "–");
  const reduction = r.noise_rms_post ? 20 * Math.log10(r.noise_rms_pre / Math.max(r.noise_rms_post, 1e-9)) : null;
  return `
    <h1>Gyro noise</h1>
    <p class="lead">${r.source === "raw_imu" ? "Raw IMU" : "Batch sampler"} data at ${num(r.sample_rate_hz)} Hz, ${esc(r.selection)}.</p>
    <div class="stats">
      ${stat("Noise before filters", `${num(r.noise_rms_pre, 1)} °/s`, "above 30 Hz, RMS")}
      ${r.noise_rms_post !== null ? stat("After filters", `${num(r.noise_rms_post, 1)} °/s`, `${num(reduction)} dB less`) : ""}
      ${r.hover_motor_hz ? stat("Motor speed at hover", `${num(r.hover_motor_hz)} Hz`, r.hover_motor_hz_by_motor.map(([m, f]) => `M${m} ${num(f)}`).join(" · ")) : ""}
    </div>
    ${r.findings.length ? `<div class="card"><h2>Findings</h2>${list(r.findings)}</div>` : ""}
    ${svg ? `<div class="plot">${svg}</div>` : ""}
    <div class="card"><h2>Noise peaks</h2>
      ${
        r.peaks.length
          ? `<table><tr><th class="num">Freq</th><th class="num">Above floor</th><th>Axis</th><th>What</th><th class="num">Filters remove</th><th>Notched</th></tr>
        ${r.peaks
          .map(
            (p) => `<tr><td class="num">${num(p.freq_hz)} Hz</td><td class="num">${num(p.prominence_db)} dB</td><td>${esc(p.axis)}</td><td>${esc(peakClass(p.class, r.blades))}</td>
            <td class="num">${p.filter_reduction_db === null ? "–" : `${num(p.filter_reduction_db)} dB`}</td><td>${yesNo(p.notch_covered)}</td></tr>`,
          )
          .join("")}</table>`
          : `<div class="muted">No peaks stand out.</div>`
      }
    </div>
    <div class="card"><h2>Harmonic notch</h2>
      ${
        r.notches.length
          ? r.notches
              .map(
                (n) =>
                  `<div><code>${esc(n.name)}</code> ${esc(n.mode)} · centre ≈ ${n.hover_center_hz ? `${num(n.hover_center_hz)} Hz` : "?"} at hover · bandwidth ${n.bandwidth_hz ? `${num(n.bandwidth_hz)} Hz` : "?"} · harmonics ${n.harmonics.join(", ")}</div>`,
              )
              .join("")
          : `<div class="muted">None enabled.</div>`
      }
    </div>
    ${r.notes.length ? `<div class="card"><h2>Notes</h2>${list(r.notes)}</div>` : ""}`;
}

function changesTable(changes, reasons = false) {
  return `<table class="changes"><tr><th>Parameter</th><th class="num">Current</th><th></th><th class="num">Proposed</th>${reasons ? "<th>Why</th>" : ""}</tr>
    ${changes
      .map(
        (c) =>
          `<tr><td class="mono">${esc(c.name)}</td><td class="num">${c.current === null ? "unset" : fmt(c.current)}</td><td class="arrow">→</td><td class="num new">${fmt(c.value)}</td>${reasons ? `<td>${esc(c.reason)}</td>` : ""}</tr>`,
      )
      .join("")}</table>`;
}

function filtersView(r, svg) {
  const row = (label, e, tag = "") =>
    e
      ? `<tr><td><b>${label}</b> ${tag}</td><td class="num">${num(e.noise_rms, 2)} °/s</td><td class="num">${num(e.lag_deg)}°</td><td class="num">${num(e.delay_ms, 1)} ms</td><td>${esc(e.description)}</td></tr>`
      : "";
  const n = r.frontier.length;
  const picks = [...new Set([0, 1, 2, 3, 4, 5].map((i) => Math.round((i * (n - 1)) / 5)))].filter((i) => n > 2 && i < n);
  return `
    <h1>Gyro filters</h1>
    <p class="lead">Your recorded noise run through ArduPilot's own filters: noise left above 45 Hz against the delay the filters add at ${num(r.lag_ref_hz)} Hz.</p>
    ${
      r.validation
        ? `<div class="banner ${r.validation.rms_error_db < 4 ? "pass" : "warn"}">Simulating your current filters reproduces the logged filtered gyro within ${num(r.validation.rms_error_db, 1)} dB (${num(r.validation.band_hz[0])}–${num(r.validation.band_hz[1])} Hz).</div>`
        : `<div class="banner info">This log has no post-filter gyro data to check the simulation against.</div>`
    }
    <div class="card">
      <table><tr><th></th><th class="num">Noise &gt;45 Hz</th><th class="num">Phase lag</th><th class="num">Delay</th><th>Settings</th></tr>
        ${row("Current", r.current)}
        ${row("Recommended", r.recommended, chip("pass", "same noise, less delay"))}
        ${row("Quieter", r.quieter, chip("info", "less noise, same delay"))}
      </table>
    </div>
    ${
      r.recommended
        ? `<div class="card"><h2>Recommended changes</h2>${changesTable(r.changes)}
        <div class="actions"><button class="btn primary" data-action="write" data-source="filters" data-title="recommended filter settings">Write to vehicle…</button></div></div>`
        : `<div class="banner pass">Your current filters are already a good balance: nothing gives the same noise with clearly less delay.</div>`
    }
    ${
      r.quieter_changes.length
        ? `<div class="card"><h2>Quieter option</h2>${changesTable(r.quieter_changes)}
        <div class="actions"><button class="btn" data-action="write" data-source="filters_quieter" data-title="quieter filter settings">Write to vehicle…</button></div></div>`
        : ""
    }
    ${svg ? `<div class="plot">${svg}</div>` : ""}
    ${
      picks.length
        ? `<div class="card"><h2>Other trade-offs</h2><p class="muted" style="margin-top:0">From least delay to least noise.</p>
        <table><tr><th class="num">Noise</th><th class="num">Lag</th><th class="num">Delay</th><th>Settings</th></tr>
        ${picks.map((i) => r.frontier[i]).map((e) => `<tr><td class="num">${num(e.noise_rms, 2)} °/s</td><td class="num">${num(e.lag_deg)}°</td><td class="num">${num(e.delay_ms, 1)} ms</td><td>${esc(e.description)}</td></tr>`).join("")}
        </table></div>`
        : ""
    }
    ${r.notes.length ? `<div class="card"><h2>Notes</h2>${list(r.notes)}</div>` : ""}
    <div class="banner info">Filters change how the attitude loop responds. After changing them, hover carefully first, watch for oscillation and check motor temperatures after a short flight.</div>`;
}

function axisCard(a) {
  const g = a.gains;
  const s = a.step;
  const fltd = g.fltd === null ? "–" : g.fltd === 0 ? "off" : `${fmt(g.fltd)} Hz`;
  const over = s ? (s.overshoot_pct > 25 ? "fail" : s.overshoot_pct > 15 ? "warn" : "pass") : null;
  return `<div class="card">
    <h2>${esc(a.axis[0].toUpperCase() + a.axis.slice(1))} ${s ? chip(over, `${num(s.overshoot_pct)}% overshoot`) : ""} ${a.includes_autotune ? chip("warn", "includes AutoTune") : ""}</h2>
    <div class="muted" style="margin-bottom:10px">P ${fmt(g.p)} · I ${fmt(g.i)} · D ${fmt(g.d)} · FF ${fmt(g.ff)} · D filter ${fltd} · SMAX ${fmt(g.smax)} · angle P ${fmt(g.angle_p)}</div>
    ${
      s
        ? `<dl class="kv">
        <dt>Rise time</dt><dd>${ms(s.rise_ms)}</dd>
        <dt>Delay</dt><dd>${ms(s.delay_ms)}</dd>
        <dt>Settles in</dt><dd>${ms(s.settling_ms)}</dd>
        <dt>Reaches</dt><dd>${num(s.steady_state * 100)}% of target</dd>
        <dt>D-term noise share</dt><dd>${num(a.terms.d_noise_share * 100)}%</dd>
        <dt>Windows averaged</dt><dd>${s.windows}</dd>
      </dl>`
        : `<div class="muted">Not enough stick inputs on this axis for a step response.</div>`
    }
    ${a.findings.length ? `<div style="margin-top:10px">${list(a.findings)}</div>` : ""}
  </div>`;
}

function pidView(r, svg) {
  return `
    <h1>Rate PIDs</h1>
    <p class="lead">Step response worked out from normal flight (rate target vs measured rate at ${num(r.sample_rate_hz)} Hz).</p>
    ${svg ? `<div class="plot">${svg}</div>` : ""}
    <div class="grid">${r.axes.map(axisCard).join("")}</div>
    ${
      r.suggestions.length
        ? `<div class="card"><h2>Suggested changes</h2>${changesTable(r.suggestions, true)}
        <div class="actions"><button class="btn primary" data-action="write" data-source="pid" data-title="suggested PID changes">Write to vehicle…</button>
        <span class="hint">Small steps: test-hover after each change.</span></div></div>`
        : ""
    }
    ${
      r.autotune.length
        ? `<div class="card"><h2>AutoTune results that weren't saved</h2>${changesTable(r.autotune, true)}
        <div class="actions"><button class="btn" data-action="write" data-source="pid_autotune" data-title="AutoTune gains">Write to vehicle…</button></div></div>`
        : ""
    }
    ${r.notes.length ? `<div class="card"><h2>Notes</h2>${list(r.notes)}</div>` : ""}
    <div class="banner info">Fix the filters before tuning PIDs, and change gains in small steps.</div>`;
}

const shortId = (uid) => uid.slice(-6);

const minutes = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** A tiny line of values, oldest first; gaps where a flight had no value. */
function sparkline(values) {
  const pts = values.map((v, i) => [i, v]).filter(([, v]) => v !== null && v !== undefined);
  if (pts.length < 2) return "";
  const [w, h] = [150, 34];
  const ys = pts.map(([, v]) => v);
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
  const x = (i) => 3 + (i / Math.max(1, values.length - 1)) * (w - 6);
  const y = (v) => (hi === lo ? h / 2 : h - 4 - ((v - lo) / (hi - lo)) * (h - 8));
  const line = pts.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const [li, lv] = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none"><polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="1.8" vector-effect="non-scaling-stroke"/><circle cx="${x(li)}" cy="${y(lv)}" r="2.5" fill="var(--accent)"/></svg>`;
}

/** Lower is better for every metric shown: colour a value against the previous flight's. */
function trend(now, before) {
  if (now === null || now === undefined || before === null || before === undefined || before === 0) return "";
  const change = (now - before) / Math.abs(before);
  return change < -0.1 ? "better" : change > 0.1 ? "worse" : "";
}

const worstOvershoot = (f) => {
  const v = f.summary.axes.map((a) => a.overshoot_pct).filter((x) => x !== null && x !== undefined);
  return v.length ? Math.max(...v) : null;
};

function historyView() {
  const head = `<h1>Flight history</h1>
    <p class="lead">Every log in Documents/ArduTune/logs, filed under the vehicle that flew it (each log records its flight controller's ID). Flights are numbered in the order flown, from the flight controller's power-up count, so the order is right even without GPS; a date is shown only when the log had a GPS fix. Lower is better for every number; green and red mark a change of more than 10% from the previous flight.</p>
    <div class="actions" style="margin-top:0">
      <button class="btn" data-action="refreshHistory" ${state.historyBusy ? "disabled" : ""}>Refresh</button>
      <button class="btn" data-action="importLog">Add a log file…</button>
      <span class="hint">Logs downloaded with another ground station or copied off the SD card can be added too.</span>
    </div>`;
  const groups = state.history;
  if (!groups) return head + busy("Reading flight logs…");
  const n = state.compare.selected.length;
  const bar = n ? `<div class="banner info">${n} flight${n === 1 ? "" : "s"} picked to compare. ${n >= 2 ? `<button class="btn primary" data-action="goCompare">Compare them</button>` : "Pick one more."} <button class="link" data-action="compareClear">clear</button></div>` : "";
  if (!groups.length) return head + `<div class="card"><div class="muted">No logs yet. Download some from Logs on vehicle, or add log files.</div></div>`;
  return (
    head +
    bar +
    (state.historyBusy ? busy("Reading new logs…") : "") +
    groups
      .map((g) => {
        const flights = g.flights;
        const oldest = [...flights].reverse();
        const metric = (label, unit, get, digits = 0) => {
          const vals = oldest.map(get);
          const latest = vals[vals.length - 1];
          return `<div class="metric"><div class="label">${label}</div><div class="value">${latest === null || latest === undefined ? "–" : `${num(latest, digits)}<span class="unit"> ${unit}</span>`}</div>${sparkline(vals)}</div>`;
        };
        const rows = flights
          .map((f, i) => {
            const prev = flights[i + 1];
            const s = f.summary;
            const cell = (v, pv, digits = 0) => `<span class="${trend(v, pv)}">${v === null || v === undefined ? "–" : num(v, digits)}</span>`;
            const axes = ["roll", "pitch", "yaw"]
              .map((ax) => {
                const a = s.axes.find((x) => x.axis === ax);
                const pa = prev?.summary.axes.find((x) => x.axis === ax);
                return cell(a?.overshoot_pct, pa?.overshoot_pct);
              })
              .join(" / ");
            const osc = s.axes.filter((a) => a.oscillation_hz).map((a) => `${a.axis} ${num(a.oscillation_hz)} Hz`);
            const open = state.historyOpen.has(f.path);
            const changes = f.changes.length
              ? `<button class="link" data-action="toggleChanges" data-path="${esc(f.path)}">${f.changes.length} change${f.changes.length === 1 ? "" : "s"}</button>`
              : prev
                ? `<span class="muted">none</span>`
                : `<span class="muted">first</span>`;
            return `<tr>
              <td style="min-width:190px"><button class="link" style="white-space:nowrap" data-action="openHistoryLog" data-path="${esc(f.path)}" title="Open ${esc(f.file_name)}">#${f.number} · ${f.when ? `${esc(f.when)} UTC` : "no GPS time"}</button>
                <div class="muted">${s.boot_count ? `boot ${s.boot_count}, ${minutes(s.after_boot_s)} after power-on · ` : ""}${minutes(s.flight_s)} flight${s.autotune ? " · AutoTune" : ""}</div></td>
              <td class="num">${cell(s.vibration, prev?.summary.vibration)}</td>
              <td class="num">${cell(s.noise_pre, prev?.summary.noise_pre, 1)} → ${cell(s.noise_post, prev?.summary.noise_post, 1)}</td>
              <td class="num">${axes}${osc.length ? `<div class="warn-text">oscillation: ${esc(osc.join(", "))}</div>` : ""}</td>
              <td style="white-space:nowrap">${changes}${f.build_changes?.length ? `<div class="build-change">Build: ${esc(f.build_changes.join("; "))}</div>` : ""}</td>
              <td><label class="muted" title="Compare this flight"><input type="checkbox" data-cmp="${esc(f.path)}" ${state.compare.selected.includes(f.path) ? "checked" : ""}> compare</label></td>
            </tr>
            ${
              open
                ? `<tr class="note"><td colspan="6"><table class="changes"><tr><th>Parameter</th><th class="num">Before</th><th></th><th class="num">This flight</th></tr>${f.changes
                    .map(([n, b, a]) => `<tr><td class="mono">${esc(n)}</td><td class="num">${fmt(b)}</td><td class="arrow">→</td><td class="num new">${fmt(a)}</td></tr>`)
                    .join("")}</table></td></tr>`
                : ""
            }`;
          })
          .join("");
        const name = g.id
          ? `<button class="link" data-action="askNameDrone" data-uid="${esc(g.id)}" data-from-log="${g.from_log}" data-board="${esc(g.board ?? "")}" data-name="${esc(g.named ? g.label : "")}">${g.named ? "Rename" : "Name"}</button>`
          : "";
        return `<div class="card">
          <h2>${esc(g.label)} ${g.connected ? chip("pass", "connected") : ""}</h2>
          <p class="muted">${g.board ? `${esc(g.board)} · ` : ""}${flights.length} flight${flights.length === 1 ? "" : "s"}${name ? ` · ${name}` : ""}${g.id ? "" : " · these logs don't record a flight controller ID"}</p>
          ${
            flights.length > 1
              ? `<div class="metrics">
                  ${metric("Vibration", "m/s²", (f) => f.summary.vibration)}
                  ${metric("Gyro noise after filters", "deg/s", (f) => f.summary.noise_post, 1)}
                  ${metric("Worst overshoot", "%", worstOvershoot)}
                </div>`
              : ""
          }
          <div class="scroll-x"><table>
            <tr><th>Flight</th><th class="num">Vibration<div class="muted">m/s²</div></th><th class="num">Gyro noise<div class="muted">before → after filters, deg/s</div></th><th class="num">Overshoot<div class="muted">roll / pitch / yaw, %</div></th><th>Tuning changes</th><th></th></tr>
            ${rows}
          </table></div>
        </div>`;
      })
      .join("")
  );
}

/** Asks for a name for a new vehicle; offers renaming a named one. */
function nameCard(v) {
  if (!v.uid)
    return `<div class="banner info">This flight controller doesn't report a chip ID, so its backups can't be told apart from other vehicles'. They are labelled by system ID (${v.system_id}).</div>`;
  if (v.name)
    return `<div class="actions" style="margin-top:-6px"><button class="link" data-action="askNameDrone" data-uid="${esc(v.uid)}" data-name="${esc(v.name)}">Rename this vehicle</button></div>`;
  return `<div class="card"><h2>Name this vehicle</h2>
      <p class="muted">ArduTune recognises each flight controller by its chip ID. A name makes this vehicle's backups easy to find when you have several.</p>
      <div class="actions" style="margin-top:0">
        <input type="text" id="droneNameInline" spellcheck="false" maxlength="40" placeholder="e.g. 5-inch freestyle, 7-inch long range">
        <button class="btn primary" data-action="saveDroneName" data-uid="${esc(v.uid)}">Save</button>
      </div></div>`;
}

function connectionView() {
  const v = state.vehicle;
  if (v)
    return `
      <h1>${esc(v.name ?? t("vehicle"))}</h1>
      <p class="lead">${t("conn-connected-over-html", { address: `<code>${esc(v.address)}</code>` })}</p>
      ${WEB ? "" : nameCard(v)}
      <div class="stats">
        ${stat(t("conn-type"), esc(v.kind), esc(v.ardupilot ? "ArduPilot" : t("conn-not-ardupilot")))}
        ${v.uid ? stat(t("conn-flight-controller"), esc(v.board ?? t("conn-unknown-board")), `ID …${esc(shortId(v.uid))}`) : ""}
        ${v.uid ? "" : stat(t("conn-system-id"), v.system_id)}
        ${stat(t("conn-state"), v.armed ? chip("fail", t("conn-armed")) : chip("pass", t("conn-disarmed")))}
        ${stat(t("conn-parameters"), v.params)}
      </div>
      ${v.armed ? `<div class="banner fail">${esc(t("conn-armed-no-writes"))}</div>` : ""}
      ${state.vehicleBusy ? busy(state.vehicleBusy) : ""}
      <div class="actions">
        <button class="btn" data-action="go" data-view="vlogs">${esc(navLabel("vlogs"))}</button>
        <button class="btn" data-action="refreshStatus">${esc(t("conn-refresh"))}</button>
        <button class="btn" data-action="reboot" ${v.armed ? "disabled" : ""}>${esc(t("conn-reboot"))}</button>
        <button class="btn danger" data-action="disconnect">${esc(t("conn-disconnect"))}</button>
      </div>`;

  if (WEB) {
    const supported = "serial" in navigator;
    return `
    <h1>${esc(t("conn-title"))}</h1>
    <p class="lead">${esc(t("conn-lead-web"))}</p>
    ${supported ? "" : `<div class="banner warn">${t("conn-no-web-serial-html")}</div>`}
    <div class="card">
      <h2>USB</h2>
      <p class="muted">${esc(t("conn-usb-web-hint"))}</p>
      <div class="actions"><button class="btn primary" data-action="connect" ${state.connecting || !supported ? "disabled" : ""}>${esc(state.connecting ? t("conn-connecting") : t("conn-connect"))}</button></div>
    </div>
    <p class="muted">${t("conn-web-limits-html", { desktop: `<a href="${DESKTOP_URL}" target="_blank" rel="noopener">${esc(t("conn-desktop-app"))}</a>` })}</p>`;
  }

  const ports = state.ports;
  const portList = !ports
    ? busy(t("conn-looking-for-ports"))
    : `<label class="port"><input type="radio" name="port" value="auto" ${state.address === "auto" ? "checked" : ""}> <span><b>${esc(t("conn-automatic"))}</b> <span class="muted">— ${esc(t("conn-automatic-hint"))}</span></span></label>
       ${ports
         .map(
           (p) =>
             `<label class="port"><input type="radio" name="port" value="${esc(p.address)}" ${state.address === p.address ? "checked" : ""}> <span><code>${esc(p.name)}</code> <span class="muted">${esc(p.description)}</span> ${p.likely_autopilot ? chip("pass", t("conn-flight-controller-chip")) : ""}</span></label>`,
         )
         .join("")}`;
  return `
    <h1>${esc(t("conn-title"))}</h1>
    <p class="lead">${esc(t("conn-lead-desktop"))}</p>
    <div class="card">
      <h2>${esc(t("conn-port"))}</h2>
      ${portList}
      <div class="actions">
        <input type="text" id="address" value="${esc(state.address)}" spellcheck="false" placeholder="serial:/dev/ttyACM0:115200 · udpin:0.0.0.0:14550 · tcpout:host:5760">
        <button class="btn primary" data-action="connect" ${state.connecting ? "disabled" : ""}>${esc(state.connecting ? t("conn-connecting") : t("conn-connect"))}</button>
        <button class="btn" data-action="refreshPorts">${esc(t("conn-rescan"))}</button>
      </div>
      <div class="actions"><span class="hint">${t("conn-address-formats-html")}</span></div>
    </div>`;
}

function notConnected(what) {
  return `<div class="banner info">${esc(t("not-connected", { what }))}</div><button class="btn primary" data-action="go" data-view="connection">${esc(t("connect-ellipsis"))}</button>`;
}

function vehicleLogsView() {
  const head = `<h1>Logs on the vehicle</h1><p class="lead">Download a log from the flight controller's SD card and analyse it. ${
    WEB ? "Each download is also saved to your browser's downloads. Over USB a big log takes a few minutes." : "Logs are saved in Documents/ArduTune/logs."
  }</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-logs"));
  const logs = state.vehicleLogs;
  return `${head}
    ${state.vehicleBusy ? busy(state.vehicleBusy) : ""}
    ${loggingCard()}
    <div class="card">
      ${
        !logs
          ? `<div class="muted">No list yet.</div>`
          : logs.length
            ? `<table><tr><th class="num">ID</th><th>Date (UTC)</th><th class="num">Size</th><th>${WEB ? "" : "On this computer"}</th><th></th></tr>
          ${logs
            .slice()
            .reverse()
            .map(
              (l) =>
                `<tr><td class="num">${l.id}</td><td>${esc(l.date ?? "no GPS time")}</td><td class="num">${num(l.size_mb, 1)} MB</td>
                <td>${l.downloaded ? `<span title="${esc(l.downloaded)}">${chip("pass", "downloaded")}</span>` : ""}</td>
                <td class="num">${
                  l.downloaded
                    ? `<button class="btn primary" data-action="openHistoryLog" data-path="${esc(l.downloaded)}">Open</button>
                       <button class="btn" data-action="downloadLog" data-id="${l.id}" title="Download it again from the vehicle" ${state.vehicleBusy ? "disabled" : ""}>Download again</button>`
                    : `<button class="btn" data-action="downloadLog" data-id="${l.id}" ${state.vehicleBusy ? "disabled" : ""}>Download and open</button>`
                }
                <button class="btn danger" data-action="askDelete" data-id="${l.id}" ${state.vehicleBusy ? "disabled" : ""}>Delete</button></td></tr>`,
            )
            .join("")}</table>`
            : `<div class="muted">No logs on the flight controller.</div>`
      }
      <div class="actions"><button class="btn" data-action="refreshVehicleLogs" ${state.vehicleBusy ? "disabled" : ""}>Refresh list</button>
        ${logs?.length ? `<button class="btn danger" data-action="askErase" ${state.vehicleBusy ? "disabled" : ""}>Erase all logs…</button>` : ""}</div>
    </div>`;
}

/** Tuning or normal logs: the vehicle's logging, with a switch between the two presets. */
function loggingCard() {
  const l = state.logging;
  if (!l) return "";
  const off = state.vehicleBusy ? "disabled" : "";
  const option = (mode, label) =>
    `<button class="${l.mode === mode ? "on" : ""}" ${l.mode === mode ? "disabled" : `data-action="write" data-source="logging:${mode}" data-title="${label.toLowerCase()}" ${off}`}>${label}</button>`;
  return `<div class="card">
    <h2>Logging <span class="seg">${option("tuning", "Tuning logs")}${option("normal", "Normal logs")}</span></h2>
    <p>${l.mode === "partial" ? chip("warn", "mixed") : chip("info", l.mode)} ${esc(l.summary)}</p>
    <p class="muted">${
      l.mode === "tuning"
        ? "Switch back to normal logs when tuning is finished: tuning logs fill the SD card fast."
        : "Tuning logs add fast attitude, PID and high-rate gyro data, which the noise, filter and PID analyses and the AutoTune check need. Logs get much larger, so use them for tuning flights only."
    } Switching shows the changes to review before anything is written.</p>
  </div>`;
}

function paramValueText(row, v) {
  const named = row.doc?.values?.find(([x]) => x === v);
  const units = row.doc?.units ? ` ${row.doc.units}` : "";
  return named && !row.doc?.bits?.length ? `${fmt(v)} <span class="muted">${esc(named[1])}</span>` : `${fmt(v)}${esc(units)}`;
}

function paramEditor(row) {
  const d = row.doc;
  const staged = state.staged[row.name];
  const v = staged ?? row.value;
  let input;
  if (d?.bits?.length) {
    input = `<div class="bits">${d.bits
      .map(([b, n]) => `<label><input type="checkbox" data-pbit="${b}" ${Math.floor(v / 2 ** b) % 2 ? "checked" : ""}> ${b}: ${esc(n)}</label>`)
      .join("")}</div>`;
  } else if (d?.values?.length) {
    const known = d.values.some(([x]) => x === v);
    input = `<select id="pval">${known ? "" : `<option value="${v}" selected>${fmt(v)} (not documented)</option>`}${d.values
      .map(([x, n]) => `<option value="${x}" ${x === v ? "selected" : ""}>${fmt(x)}: ${esc(n)}</option>`)
      .join("")}</select>`;
  } else {
    input = `<input type="text" id="pval" value="${fmt(v)}" spellcheck="false" inputmode="decimal">${d?.units ? ` <span class="muted">${esc(d.units)}</span>` : ""}`;
  }
  const facts = [
    d?.range ? `Range ${fmt(d.range[0])} to ${fmt(d.range[1])}` : null,
    d?.step ? `step ${fmt(d.step)}` : null,
    row.default !== null ? `default ${fmt(row.default)}` : null,
    row.integer ? "whole numbers" : null,
    d?.reboot ? "<b>reboot required</b>" : null,
    d?.readonly ? "<b>read-only</b>" : null,
  ].filter(Boolean);
  return `<tr class="editor"><td colspan="4">
    ${d ? `<div><b>${esc(d.name)}</b></div><p style="margin:4px 0 8px">${esc(d.desc)}</p>` : `<p class="muted">No description in the bundled metadata (the name may differ in this firmware version).</p>`}
    ${facts.length ? `<div class="muted" style="margin-bottom:8px">${facts.join(" · ")}</div>` : ""}
    ${input}
    <div class="actions">
      <button class="btn primary" data-action="stageParam" data-name="${esc(row.name)}" ${d?.readonly ? "disabled" : ""}>Stage change</button>
      ${row.default !== null && row.default !== row.value ? `<button class="btn" data-action="defaultParam" data-name="${esc(row.name)}" data-value="${row.default}">Stage default (${fmt(row.default)})</button>` : ""}
      ${staged !== undefined ? `<button class="btn" data-action="unstageParam" data-name="${esc(row.name)}">Undo</button>` : ""}
    </div>
  </td></tr>`;
}

function allParamsView() {
  const head = `<h1>Parameters</h1><p class="lead">Every parameter on the vehicle with its default and description. Stage changes, then review and write them together; every value is read back to verify it.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-params"));
  const pt = state.ptable;
  if (!pt) return head + (state.vehicleBusy ? busy(state.vehicleBusy) : `<button class="btn primary" data-action="loadParams">Read parameters</button>`);
  const f = state.pfilter;
  const words = f.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const groups = [...new Set(pt.rows.map((r) => r.name.split("_")[0]))].sort();
  // Best matches first: the name itself, name parts ("rc opt" → RC_OPTIONS),
  // then the display name, then the description.
  const score = (r) => {
    if (!words.length) return 1;
    const name = r.name.toLowerCase();
    const parts = name.split("_");
    const title = (r.doc?.name ?? "").toLowerCase();
    const desc = (r.doc?.desc ?? "").toLowerCase();
    if (words.join("_") === name || words.join("") === name.replace(/_/g, "")) return 100;
    let ordered = 0;
    let at = 0;
    for (const w of words) {
      const i = parts.findIndex((p, k) => k >= at && p.startsWith(w));
      if (i < 0) break;
      ordered += 1;
      at = i + 1;
    }
    if (ordered === words.length) return 50 + (parts[0].startsWith(words[0]) ? 10 : 0);
    if (words.every((w) => name.includes(w))) return 30;
    if (words.every((w) => title.includes(w) || name.includes(w))) return 20;
    if (words.every((w) => title.includes(w) || name.includes(w) || desc.includes(w))) return 10;
    return 0;
  };
  const matches = pt.rows
    .filter((r) => {
      if (f.group && r.name.split("_")[0] !== f.group) return false;
      if (f.changed && (r.default === null || r.default === r.value)) return false;
      if (f.standard && r.doc?.advanced) return false;
      return true;
    })
    .map((r) => [score(r), r])
    .filter(([sc]) => sc > 0)
    .sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name, undefined, { numeric: true }))
    .map(([, r]) => r);
  const shown = matches.slice(0, PARAM_ROWS);
  const staged = Object.entries(state.staged);
  const rows = shown
    .map((r) => {
      const changed = r.default !== null && r.default !== r.value;
      const s = state.staged[r.name];
      return `<tr class="prow ${state.popen === r.name ? "open" : ""}" data-action="openParam" data-name="${esc(r.name)}">
        <td class="mono">${esc(r.name)}${changed ? ` <span class="dot on" title="changed from default"></span>` : ""}</td>
        <td class="num">${s !== undefined ? `<s class="muted">${fmt(r.value)}</s> <b class="new">${fmt(s)}</b>` : paramValueText(r, r.value)}</td>
        <td class="num muted">${r.default === null ? "–" : fmt(r.default)}</td>
        <td>${esc(r.doc?.name ?? "")}</td></tr>${state.popen === r.name ? paramEditor(r) : ""}`;
    })
    .join("");
  const stagedBar = staged.length
    ? `<div class="staged"><b>${staged.length} staged change${staged.length > 1 ? "s" : ""}</b>
        <span class="muted">${staged.map(([n, v]) => `${esc(n)} → ${fmt(v)}`).join(", ")}</span>
        <span style="flex:1"></span>
        <button class="btn" data-action="discardStaged">Discard</button>
        <button class="btn primary" data-action="writeStaged">Review and write…</button></div>`
    : "";
  return `${head}
    <div class="card ptools">
      <input type="text" id="psearch" value="${esc(f.text)}" placeholder="Search names and descriptions, e.g. notch, RC_OPTIONS, failsafe" spellcheck="false" autocomplete="off">
      <select data-pfilter="group"><option value="">All groups</option>${groups.map((g) => `<option ${g === f.group ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>
      <label><input type="checkbox" data-pfilter="changed" ${f.changed ? "checked" : ""}> Changed from default</label>
      <label><input type="checkbox" data-pfilter="standard" ${f.standard ? "checked" : ""}> Hide advanced</label>
      <button class="btn" data-action="loadParams" ${state.vehicleBusy ? "disabled" : ""}>Reload</button>
      ${stagedBar}
    </div>
    ${state.vehicleBusy ? busy(state.vehicleBusy) : ""}
    ${pt.has_defaults ? "" : `<div class="banner info">This firmware doesn't report default values, so "changed from default" isn't available.</div>`}
    <div class="card" style="padding:6px 10px">
      <table class="ptable"><tr><th>Name</th><th class="num">Value</th><th class="num">Default</th><th>What it is</th></tr>${rows}</table>
      <div class="muted" style="padding:8px">${matches.length > shown.length ? `Showing ${shown.length} of ${matches.length}: refine the search to see the rest.` : `${matches.length} of ${pt.rows.length} parameters.`}
        Descriptions: ArduPilot parameter metadata from ${esc(pt.docs_fetched)}.</div>
    </div>`;
}

function firmwareView() {
  const head = `<h1>Firmware</h1><p class="lead">What the flight controller runs, newer ArduPilot releases for its board, and installing firmware over USB.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-firmware"));
  const fw = state.fw;
  if (!fw) return head + (state.vehicleBusy ? busy(state.vehicleBusy) : `<button class="btn primary" data-action="loadFirmware">Read firmware version</button>`);
  const r = state.releases;
  const releases =
    r === "loading"
      ? busy("Checking firmware.ardupilot.org…")
      : Array.isArray(r)
        ? `<table><tr><th>Channel</th><th>Version</th><th></th><th></th></tr>${r
            .map((x) => {
              const what = { stable: "Stable: recommended", beta: "Beta: release candidate", latest: "Latest: development build" }[x.channel];
              const ver = x.error ? `<span class="muted">couldn't check: ${esc(x.error)}</span>` : x.version ? esc(x.version) : `<span class="muted">no build for this board</span>`;
              return `<tr><td>${esc(what)}</td><td>${ver}</td><td>${x.newer ? chip("pass", "newer") : x.version && x.version === fw.version ? chip("info", "installed") : ""}</td>
                <td class="num">${x.version ? `<button class="btn ${x.channel === "stable" && x.newer ? "primary" : ""}" data-action="installRelease" data-channel="${x.channel}" ${state.vehicleBusy ? "disabled" : ""}>Install…</button>` : ""}</td></tr>`;
            })
            .join("")}</table>`
        : `<p class="muted" style="margin:0">ArduTune works offline; checking for releases contacts firmware.ardupilot.org.</p>`;
  return `${head}
    <div class="stats">
      ${stat("Firmware", esc(fw.version ?? "unknown"), esc(fw.description ?? ""))}
      ${stat("Board", esc(fw.board ?? "unknown"), fw.board_id ? `board ID ${fw.board_id}` : "")}
      ${stat("Build", esc(fw.git_hash ?? "–"), fw.version?.includes("dev") ? "development build" : fw.version?.includes("beta") ? "beta" : "release")}
    </div>
    <div class="card"><h2>Releases for ${esc(fw.board ?? "this board")}</h2>${releases}
      <div class="actions">
        ${Array.isArray(r) ? "" : `<button class="btn primary" data-action="checkReleases" ${!fw.board ? "disabled" : ""}>Check for updates</button>`}
        <button class="btn" data-action="pickFirmware" ${state.vehicleBusy ? "disabled" : ""}>Install from file…</button>
        <span class="hint">A firmware file (.apj) must be built for this board; ArduTune checks the board ID before writing anything.</span>
      </div>
    </div>
    ${fw.banner?.length ? `<div class="card"><h2>Startup banner</h2>${list(fw.banner)}</div>` : ""}`;
}

function setupView() {
  const head = `<h1>Setup overview</h1><p class="lead">Your vehicle's setup checked step by step, from frame to logging, against its live parameters and status. Fix the steps in order; you review every change before it is written, and each value is verified.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-setup"));
  const head2 = head + `<div class="banner info"><b>Guided setup.</b> Step through the setup pages in order, from firmware to the first hover; progress is kept for this drone. <div class="actions">${wizardLink(true)}</div></div>`;
  return setupOverviewBody(head2);
}

function setupOverviewBody(head) {
  const g = state.setup;
  const again = `<div class="actions"><button class="btn" data-action="setupGuide" ${state.vehicleBusy ? "disabled" : ""}>${g ? "Check again" : "Check the setup"}</button></div>`;
  if (!g) return head + (state.vehicleBusy ? busy(state.vehicleBusy) : again);
  const label = { pass: "OK", warn: "check", fail: "fix", info: "not checked" };
  const counts = ["fail", "warn", "pass"].map((st) => [st, g.steps.filter((x) => x.status === st).length]);
  return `${head}
    <div class="stats">${counts.map(([st, n]) => stat(st === "fail" ? "To fix" : st === "warn" ? "To check" : "OK", n)).join("")}</div>
    ${state.vehicleBusy ? busy(state.vehicleBusy) : ""}
    ${g.steps
      .map(
        (st, i) => `<div class="card">
        <h2>${i + 1}. ${esc(st.title)} ${chip(st.status, label[st.status])}</h2>
        <p class="muted" style="margin-top:-4px">${esc(st.why)}</p>
        <ul class="checks">${st.items
          .map((it) => `<li><div>${chip(it.status)}</div><div><div class="title">${esc(it.title)}</div>${it.detail ? `<div class="detail">${esc(it.detail)}</div>` : ""}</div></li>`)
          .join("")}</ul>
        ${
          st.changes.length
            ? `<h2 style="margin-top:14px">Suggested changes</h2>${changesTable(st.changes, true)}
              <div class="actions"><button class="btn primary" data-action="write" data-source="setup:${esc(st.id)}" data-title="${esc(st.title.toLowerCase())} settings" ${state.vehicleBusy ? "disabled" : ""}>Write to vehicle…</button></div>`
            : ""
        }
      </div>`,
      )
      .join("")}
    ${again}`;
}

/** A channel's value on a 800-2200 µs scale, with its calibrated range and trim. */
function rcBar(c, captured = null) {
  const pct = (v) => Math.max(0, Math.min(100, ((v - 800) / 1400) * 100));
  const [lo, hi] = captured ?? [c.min, c.max];
  const range = lo && hi ? `<div class="range" style="left:${pct(lo)}%;width:${pct(hi) - pct(lo)}%"></div>` : "";
  const trim = c.trim && !captured ? `<div class="trim" style="left:${pct(c.trim)}%"></div>` : "";
  const needle = c.value ? `<div class="needle" style="left:${pct(c.value)}%"></div>` : "";
  return `<div class="rcbar">${range}${trim}${needle}</div>`;
}

/** What the page has seen a channel do since it opened. */
function rcSeen(ch) {
  return state.rc.seen[ch] ?? { lo: 0, hi: 0, vals: new Set() };
}

/** A channel that moved since the page opened, or already does something. */
function rcUsed(c) {
  const s = rcSeen(c.ch);
  return c.kind !== "free" || s.hi - s.lo >= 100;
}

/** A knob or slider: it rests at many values, not just a switch's two or three. */
function rcIsKnob(c) {
  if (c.option !== null && (state.rc.choices?.knob_options ?? []).includes(c.option)) return true;
  const s = rcSeen(c.ch);
  return s.vals.size >= 6 && s.hi - s.lo >= 200;
}

/** A stick's deflection, -1..1 (throttle 0..1), as ArduPilot reads it after RCn_REVERSED. */
function stickAxis(c) {
  if (!c?.value || !c.min || !c.max) return 0;
  const v = c.reversed ? c.min + c.max - c.value : c.value;
  if (c.role === "Throttle") return Math.max(0, Math.min(1, (v - c.min) / (c.max - c.min)));
  const trim = c.trim ?? (c.min + c.max) / 2;
  const d = v >= trim ? (v - trim) / (c.max - trim) : (v - trim) / (trim - c.min);
  return Math.max(-1, Math.min(1, d));
}

/** One gimbal: x right, y up, both -1..1. */
function gimbal(id, x, y, xs, ys) {
  const left = 50 + x * 44;
  const top = 50 - y * 44;
  const label = (c) => (c ? `${esc(c.role)} <span class="mono">${c.value ?? "–"}</span>` : "");
  return `<div class="gimbalbox">
    <div class="gimbal"><div class="gx"></div><div class="gy"></div><div class="dot" data-anim="${id}" style="left:${left.toFixed(1)}%;top:${top.toFixed(1)}%"></div></div>
    <div class="glabel">${label(ys)}<br>${label(xs)}</div>
  </div>`;
}

function sticksCard(v) {
  const by = (role) => v.channels.find((c) => c.kind === "stick" && c.role === role);
  const [roll, pitch, thr, yaw] = ["Roll", "Pitch", "Throttle", "Yaw"].map(by);
  // Pitch forward is low PWM in ArduPilot; throttle runs bottom to top.
  const pitchUp = -stickAxis(pitch);
  const thrUp = stickAxis(thr) * 2 - 1;
  const mode1 = state.rc.stickMode === 1;
  const leftG = mode1 ? gimbal("gl", stickAxis(yaw), pitchUp, yaw, pitch) : gimbal("gl", stickAxis(yaw), thrUp, yaw, thr);
  const rightG = mode1 ? gimbal("gr", stickAxis(roll), thrUp, roll, thr) : gimbal("gr", stickAxis(roll), pitchUp, roll, pitch);
  const rows = [roll, pitch, thr, yaw]
    .filter(Boolean)
    .map(
      (c) => `<tr><td class="muted">CH ${c.ch}</td><td>${esc(c.role)}${c.reversed ? ` <span class="muted">· reversed</span>` : ""}</td><td class="num mono">${c.value ? `${c.value} µs` : "–"}</td>
        <td class="num"><button class="btn small" data-action="rcReverse" data-ch="${c.ch}" data-rev="${c.reversed}">${c.reversed ? "Un-reverse" : "Reverse"}</button></td></tr>`,
    )
    .join("");
  return `<div class="card">
    <h2>Sticks <span class="seg">${[2, 1].map((n) => `<button class="${(state.rc.stickMode ?? 2) === n ? "on" : ""}" data-action="rcStickMode" data-mode="${n}">Mode ${n}</button>`).join("")}</span></h2>
    <div class="sticks">
      <div class="gimbals">${leftG}${rightG}</div>
      <div>
        <table class="sticktable">${rows}</table>
        <p class="muted">Move each stick: the dot should follow it. If it goes the other way, reverse that channel. Throttle down should put the dot at the bottom.</p>
      </div>
    </div>
  </div>`;
}

/** A switch's position as three segments, the active one lit. */
function switchSegs(c) {
  const at = c.value ? (c.value < 1200 ? 0 : c.value > 1800 ? 2 : 1) : -1;
  return `<div class="segs">${["low", "mid", "high"].map((n, i) => `<span class="${i === at ? "on" : ""}">${n}</span>`).join("")}</div>`;
}

function otherRow(c) {
  const knob = rcIsKnob(c);
  const v = state.rc.status.view;
  let indicator;
  let role;
  let actions = "";
  if (c.kind === "mode") {
    const active = v.modes.find((m) => m.active);
    indicator = `<div class="segs six">${v.modes.map((m) => `<span class="${m.active ? "on" : ""}" title="${esc(m.name)}">${m.position}</span>`).join("")}</div>`;
    role = `${chip("info", "modes")} Flight mode <span class="muted">· ${esc(active?.name ?? "–")}</span>`;
  } else if (c.kind === "switch") {
    indicator = knob ? rcBar(c) : switchSegs(c);
    const at = c.position === "low" ? 0 : c.position === "middle" ? 1 : c.position === "high" ? 2 : -1;
    const meaning = c.positions
      ? `<div class="posmeaning">${["Low", "Middle", "High"]
          .map((n, i) => (c.positions[i] ? `<span class="${i === at ? "now" : ""}">${n}: ${esc(c.positions[i])}</span>` : ""))
          .filter(Boolean)
          .join("")}</div>`
      : "";
    role = `${chip(knob ? "info" : "pass", knob ? "knob" : "switch")} ${esc(c.role)}${meaning}`;
    actions = `<button class="btn small" data-action="${knob ? "rcKnob" : "rcAssign"}" data-ch="${c.ch}">Change</button><button class="btn small" data-action="rcRemove" data-ch="${c.ch}" data-role="${esc(c.role)}">Remove</button>`;
  } else {
    indicator = knob ? rcBar(c) : switchSegs(c);
    role = `<span class="muted">${c.value ? (knob ? "Knob, no function" : "No function") : "Not received"}</span>`;
    actions = c.value ? `<button class="btn small" data-action="${knob ? "rcKnob" : "rcAssign"}" data-ch="${c.ch}">Set function</button>` : "";
  }
  return `<div class="swrow ${c.value ? "" : "nosignal"}">
    <div class="rcch">CH ${c.ch}</div>
    ${indicator}
    <div class="rcval">${c.value ? `${c.value} µs` : "–"}</div>
    <div class="rcrole">${role}</div>
    <div class="rcact">${actions}</div>
  </div>`;
}

function autotuneView() {
  const head = `<h1>AutoTune</h1><p class="lead">Gets the vehicle ready for ArduPilot's AutoTune: what to do before it, settings that suit the vehicle's size, the switches it needs, an optional QuikTune first, and how to fly, test and save the tune.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-autotune"));
  const a = state.autotune;
  const v = a.view;
  const bp = buildProp();
  const prop = bp
    ? `<p class="muted">Settings below suit ${esc(fmt(bp))}-inch props, from the drone build. <button class="link" data-action="go" data-view="build">Edit build</button></p>`
    : `<div class="banner info">Enter the prop size on <button class="link" data-action="go" data-view="build">Drone build</button> for AutoTune settings that suit the drone's size.</div>`;
  if (!v) return head + prop + busy("Reading the vehicle…");
  const busyOff = state.vehicleBusy ? "disabled" : "";
  const pr = v.prop_in ?? "";
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  const stateChip = { done: chip("pass", "done"), todo: chip("warn", "to do"), optional: chip("info", "optional"), unknown: chip("info", "?") };
  const steps = `<ol class="steps">${v.steps
    .map((s) => `<li class="${s.state}"><div class="stepname">${esc(s.title)} ${stateChip[s.state] ?? ""}</div><div class="muted">${esc(s.detail)}</div>${s.view !== "autotune" ? `<button class="link" data-action="go" data-view="${s.view}">Open</button>` : ""}</li>`)
    .join("")}</ol>`;
  const optionName = { 17: "AUTOTUNE Mode", 180: "Test autotuned gains", 300: "Scripting1 (QuikTune)" };
  const switchBtn = (opt, label) => `<button class="btn" data-action="rcAssign" data-option="${opt}" data-oname="${esc(optionName[opt] ?? `option ${opt}`)}" ${busyOff}>${label}</button>`;
  const checks = v.checks
    .map((c) => {
      const btns = [
        c.changes.length ? `<button class="btn primary" data-action="write" data-source="autotune:${c.id}:${pr}" data-title="${esc(c.title.toLowerCase())}" ${busyOff}>Fix it…</button>` : "",
        c.switch ? switchBtn(c.switch, "Put it on a switch…") : "",
        c.view ? `<button class="btn" data-action="go" data-view="${c.view}">${esc(t("open-page", { page: navLabel(c.view) }))}</button>` : "",
      ].join("");
      return `<div class="banner ${kind(c.status)}"><b>${esc(c.title)}</b> ${esc(c.detail)}${btns ? `<div class="actions">${btns}</div>` : ""}</div>`;
    })
    .join("");
  const sw = v.switches;
  const start = sw.autotune ? `flip channel ${sw.autotune} high` : sw.autotune_mode.length ? `switch to AutoTune (mode position ${sw.autotune_mode[0]})` : "turn AutoTune on (put it on a switch first)";
  const stop = sw.autotune ? `channel ${sw.autotune} low` : "switch out of AutoTune";
  const althold = sw.althold.length ? `AltHold (mode position ${sw.althold.join(" or ")})` : "AltHold";
  const loiter = sw.position_hold.length ? `Loiter (mode position ${sw.position_hold.join(" or ")})` : "Loiter";
  const field = `<div class="card"><h2>On the field</h2>
    <ol class="fieldlist">
      <li>A calm day and a big open space. Transmitter trims at zero, otherwise the sticks never count as centred and nothing happens.</li>
      <li>Take off and climb to a comfortable height, then hover in <b>${esc(loiter)}</b> with a good GPS fix: started from Loiter (or PosHold), AutoTune holds position itself, so you don't have to correct the drift, which pauses it. Without a good GPS, use <b>${esc(althold)}</b> and keep it in place with small corrections between twitches. Never start AutoTune from Stabilize: it starts from any mode the moment it's switched on.</li>
      <li>Turn the vehicle side-on to the wind (nose into the wind for roll), then <b>${esc(start)}</b>.</li>
      <li>It twitches left and right for a few minutes, then forward and back, then yaw. Moving the sticks pauses it and flies on the old gains; let go and it carries on.</li>
      <li>To stop at any time and get the old gains back: <b>${esc(stop)}</b>.</li>
      <li>When it's done it flies on the old gains again. Flip ${sw.autotune ? `channel ${sw.autotune}` : "the switch"} low and high again to try the new ones.</li>
      <li><b>To keep them: land with ${sw.autotune ? `channel ${sw.autotune}` : "AutoTune"} still high and disarm.</b> Low before disarming throws the tune away.</li>
    </ol>
    <p class="muted">${sw.test_gains ? `Channel ${sw.test_gains} switches between the new and old gains in any mode after the tune; its position at the next disarm decides which are kept.` : "Optional: a switch to compare the new and old gains in any flight mode after the tune."}</p>
    ${sw.test_gains ? "" : `<div class="actions">${switchBtn(180, "Add a test-gains switch…")}</div>`}
  </div>`;
  const rec = `<div class="card"><h2>AutoTune settings${v.prop_in ? ` for ${v.prop_in}-inch props` : ""}</h2>
    <p class="muted">${esc(v.recommended_note)}</p>
    ${v.recommended.length ? `${changesTable(v.recommended, true)}<div class="actions"><button class="btn primary" data-action="write" data-source="autotune:recommended:${pr}" data-title="AutoTune settings" ${busyOff}>Write…</button></div>` : v.prop_in ? `<p>${chip("pass", "set")} The vehicle already has them.</p>` : ""}
  </div>`;
  const q = v.quiktune;
  const quikFly = `<ol class="fieldlist">
      <li>Switch low. Take off and hover about 3 m up in Loiter over open ground (AltHold if the GPS can't be trusted; then hold the position yourself).</li>
      <li>Switch to the middle: QuikTune raises each gain until it oscillates, then backs off. Moving the sticks pauses it.</li>
      <li>High saves the gains; low cancels and brings the old ones back. Land and disarm.</li>
    </ol>`;
  const quikBody = {
    builtin: `<p>${q.enabled ? chip("pass", "on") : chip("info", "off")} This firmware has QuikTune.${q.channel ? ` It's on channel ${q.channel}.` : ""}</p>
      ${q.changes.length ? `${changesTable(q.changes, true)}` : ""}
      <div class="actions">${q.changes.length ? `<button class="btn primary" data-action="write" data-source="autotune:quiktune:${pr}" data-title="QuikTune" ${busyOff}>Turn QuikTune on…</button>` : ""}${q.channel ? "" : switchBtn(q.function, "Put it on a 3-position switch…")}</div>
      ${quikFly}`,
    script: `<p>Scripting is on. QuikTune is ArduPilot's <code>VTOL-quicktune.lua</code> script (in the ArduPilot repository under <code>libraries/AP_Scripting/applets</code>): copy it to <code>APM/scripts</code> on the flight controller's SD card, reboot, and open this page again to set it up.</p>`,
    scripting_off: `<p>QuikTune is a Lua script. Turn scripting on, reboot, then copy <code>VTOL-quicktune.lua</code> (ArduPilot repository, <code>libraries/AP_Scripting/applets</code>) to <code>APM/scripts</code> on the SD card and reboot again.</p>
      ${changesTable(q.changes, true)}<div class="actions"><button class="btn" data-action="write" data-source="autotune:quiktune:${pr}" data-title="Lua scripting" ${busyOff}>Turn scripting on…</button></div>`,
    unsupported: `<p class="muted">This flight controller can't run Lua scripts (not enough memory), so QuikTune isn't available. Go straight to AutoTune.</p>`,
  }[q.availability];
  const quik = `<div class="card"><h2>QuikTune ${chip("info", "optional")}</h2>
    <p class="muted">A quick first tune of the rate gains while hovering in place, before the noise filter and AutoTune. Useful when the vehicle isn't stable enough in AltHold yet.</p>${quikBody}</div>`;
  const lr = v.log;
  const after = `<div class="card"><h2>After the flight</h2>
    ${
      lr
        ? lr.ran
          ? `<p>${lr.saved.length ? `${chip("pass", "saved")} Gains saved for <b>${esc(lr.saved.join(", "))}</b>.` : `${chip("warn", "not saved")} The open log shows AutoTune ran, but no gains were saved (switched low or disarmed in another mode before landing).`}${lr.completed.length ? ` Finished: ${esc(lr.completed.join(", "))}.` : ""}</p>
            ${lr.messages.length ? `<ul class="plain">${lr.messages.map((m) => `<li><code>${esc(m)}</code></li>`).join("")}</ul>` : ""}
            <div class="actions"><button class="btn" data-action="go" data-view="pid">Step response (PIDs)</button></div>`
          : `<p class="muted">The open log has no AutoTune in it. Open the log of the AutoTune flight.</p>`
        : `<p class="muted">Download and open the log of the AutoTune flight to see what was saved and compare the step response before and after.</p>`
    }
    <div class="actions"><button class="btn" data-action="go" data-view="vlogs">Logs on vehicle</button></div>
    ${
      v.after.length
        ? `<h3>Optional changes after a tune</h3><p class="muted">From ArduPilot's AutoTune page: softer gains if the tune feels too stiff, and less pitch overshoot on large props.</p>${changesTable(v.after, true)}
          <div class="actions"><button class="btn" data-action="write" data-source="autotune:after:${pr}" data-title="after-tune changes" ${busyOff}>Write…</button></div>`
        : ""
    }
  </div>`;
  return `${head}${prop}${steps}
    ${checks || `<div class="banner pass"><b>Ready for AutoTune.</b> The vehicle passes the checks ArduTune can make; the rest is on the field.</div>`}
    <div class="configgrid wide">
      <div>${rec}${field}</div>
      <div>${quik}${after}</div>
    </div>`;
}

function assistantView() {
  const head = `<h1>AI assistant</h1><p class="lead">Let Claude, or another AI assistant that speaks MCP, help set up, tune and troubleshoot the vehicle. It reads what ArduTune reads: the vehicle, its parameters, the checks and your flight logs with ArduTune's analyses. It can only propose changes: they open here for you to review and confirm, like any other write.</p>`;
  const s = state.mcp.status;
  if (!s) return head + busy("Reading the assistant settings…");
  const token = state.mcp.showToken ? s.token : "•".repeat(32);
  const url = s.url ?? "http://127.0.0.1:47653/mcp";
  const claude = `claude mcp add --transport http ardutune ${url} --header "Authorization: Bearer ${s.token}"`;
  const json = JSON.stringify({ mcpServers: { ardutune: { type: "http", url, headers: { Authorization: `Bearer ${s.token}` } } } }, null, 2);
  const copy = (what, text) => `<button class="btn small" data-action="copyText" data-text="${esc(text)}">Copy</button>`;
  return `${head}
    <div class="card">
      <h2>Server ${s.running ? chip("pass", "on") : chip("info", "off")}</h2>
      <p class="muted">${
        s.running
          ? `Listening on <code>${esc(url)}</code>, on this computer only. Clients need the token below.`
          : "Off: no AI assistant can reach ArduTune. Turn it on to connect one; it stays on across restarts until you turn it off."
      }</p>
      <div class="actions">
        <button class="btn ${s.running ? "" : "primary"}" data-action="mcpToggle" data-on="${!s.running}">${s.running ? "Turn off" : "Turn on"}</button>
      </div>
    </div>
    <div class="card">
      <h2>Connect an assistant</h2>
      <div class="form gpsform">
        <label>Token</label><div><code>${esc(token)}</code> <button class="link" data-action="mcpShowToken">${state.mcp.showToken ? "hide" : "show"}</button> ${copy("token", s.token)} <button class="link" data-action="mcpNewToken">new token</button></div>
      </div>
      <h3>Claude Code</h3>
      <p class="muted">Run once in a terminal, then ask Claude about your drone.</p>
      <pre class="snippet">${esc(claude.replace(s.token, state.mcp.showToken ? s.token : "<token>"))}</pre>
      <div class="actions">${copy("command", claude)}</div>
      <h3>Other MCP clients</h3>
      <p class="muted">Streamable HTTP with a bearer token. Most clients take a configuration like this:</p>
      <pre class="snippet">${esc(state.mcp.showToken ? json : json.replace(s.token, "<token>"))}</pre>
      <div class="actions">${copy("config", json)}</div>
      <p class="muted">A new token disconnects clients set up with the old one. The token lets a program on this computer read the vehicle and propose changes; keep it to yourself.</p>
    </div>
    <div class="card">
      <h2>What it can do</h2>
      <ul class="plain">
        <li>Read the vehicle: status, parameters with ArduPilot's descriptions, setup guide, pre-arm, GPS, RC, serial ports, frame and hardware, AutoTune readiness.</li>
        <li>Download logs from the vehicle, read your flight history and run ArduTune's analyses (readiness, noise, filters, PIDs, crash diagnosis).</li>
        <li>Propose changes, which open here for review. It can't arm, run motors, reboot, calibrate or flash firmware.</li>
      </ul>
    </div>
    <div class="card">
      <h2>Recent activity</h2>
      ${
        s.activity.length
          ? `<table class="ports"><tr><th>Time (UTC)</th><th>Tool</th><th></th></tr>${s.activity
              .map((a) => `<tr><td class="muted">${esc(a.time)}</td><td class="mono">${esc(a.tool)}</td><td>${a.ok ? chip("pass", "ok") : chip("warn", "error")}</td></tr>`)
              .join("")}</table>`
          : `<p class="muted">Nothing yet.</p>`
      }
    </div>`;
}

function configView() {
  const head = `<h1>Frame and hardware</h1><p class="lead">The settings every build needs: frame and motor layout, ESC protocol and motors, how the flight controller is mounted, and the battery monitor. Change what doesn't match your build, then write it all at once.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-config"));
  const v = state.config.view;
  if (!v) return head + busy("Reading the configuration…");
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  const staged = state.config.staged;
  const n = Object.keys(staged).length;
  const value = (name) => staged[name] ?? formSettings("config").find((s) => s.name === name)?.value;
  const cls = value("FRAME_CLASS");
  const type = value("FRAME_TYPE");
  const preview = cls === 1 ? v.previews.find(([ft]) => ft === type)?.[1] : null;
  const typeName = formSettings("config").find((s) => s.name === "FRAME_TYPE")?.options.find(([x]) => x === type)?.[1];
  const frameChanged = "FRAME_CLASS" in staged || "FRAME_TYPE" in staged;
  const reboot = Object.keys(staged).some((name) => formSettings("config").find((s) => s.name === name)?.reboot);
  const groups = v.groups
    .map((g) => `<div class="card"><h2>${esc(g.title)}</h2><div class="form gpsform">${g.settings.map((s) => `<label>${esc(s.label)}</label><div>${formSetting(s, "config")}</div>`).join("")}</div></div>`)
    .join("");
  const diagram = preview
    ? `<div class="card"><h2>${esc(typeName ?? "Layout")}</h2>${motorDiagram({ positions: preview }, null)}
        <p class="muted">Seen from above. Letters are the motor test order, M1-M4 the motor numbers, arrows the spin direction.${frameChanged ? " Run the motor test after writing and rebooting." : ""}</p>
        <div class="actions"><button class="btn" data-action="go" data-view="motors">Motor test</button></div></div>`
    : cls && cls !== 1
      ? `<div class="card"><h2>Layout</h2><p class="muted">ArduTune draws quad layouts only: compare with the motor order diagram for this frame in the ArduPilot documentation, then run the motor test.</p></div>`
      : "";
  return `${head}
    ${v.checks.map((c) => `<div class="banner ${kind(c.status)}"><b>${esc(c.title)}</b> ${esc(c.detail)}</div>`).join("")}
    <div class="configgrid">
      <div>${groups}</div>
      <div>${diagram}
        <div class="card"><h2>Configure the ESCs</h2>
          <p class="muted">AM32, Bluejay and BLHeli_32 ESCs have their own settings (direction, timing, startup power, RPM telemetry), set with their own tool through the flight controller.</p>
          ${escToolHint()}
          <ol class="fieldlist">
            <li>ESC passthrough on, ESC protocol DShot (left), written; remove the propellers.</li>
            <li>Connect the flight battery so the ESCs have power.</li>
            <li>Disconnect ArduTune: only one program can use the USB port.</li>
            <li>In the tool, choose the flight controller's port and connect:
              <ul class="plain"><li><b>AM32:</b> AM32 Configurator (am32.ca)</li><li><b>Bluejay, BLHeli_S:</b> esc-configurator.com (Chrome, needs ArduPilot 4.5+)</li><li><b>BLHeli_32:</b> BLHeliSuite32, interface "BLHeli32/AM32 Bootloader (Betaflight/Cleanflight)"</li></ul></li>
            <li>Close the tool and reconnect ArduTune; run the motor test if you changed directions.</li>
          </ol>
          <p class="muted">A board with a safety switch needs it pressed (or BRD_SAFETY_DEFLT = 0). Outputs on an IOMCU (the MAIN outputs of Pixhawk-style boards) can't pass through.</p>
          <div class="actions"><button class="btn" data-action="disconnect">Disconnect ArduTune</button></div></div>
        <div class="card"><h2>Battery</h2><p class="muted">The pack comes from the drone build; its low and critical levels, the capacity and the monitor's calibration are on Battery and failsafes.</p>
          <div class="actions"><button class="btn" data-action="go" data-view="battery">Battery and failsafes</button></div></div>
      </div>
    </div>
    <div class="savebar">
      <span class="muted">${n ? `${n} change${n === 1 ? "" : "s"} staged${reboot ? "; some take effect after a reboot" : ""}` : "No changes"}</span>
      <button class="btn primary" data-action="configWrite" ${n && !state.vehicleBusy ? "" : "disabled"}>Write ${n || ""} change${n === 1 ? "" : "s"}…</button>
      ${n ? `<button class="link" data-action="configDiscard">discard</button>` : ""}
    </div>`;
}

/** The configurator for the ESC firmware in the drone build. */
function escToolHint() {
  const esc_ = state.profile?.profile?.esc;
  const tool = {
    blheli_s: ["Bluejay / BLHeli_S", "esc-configurator.com, in Chrome (needs ArduPilot 4.5+)"],
    am32: ["AM32", "AM32 Configurator (am32.ca)"],
    blheli32: ["BLHeli_32", "BLHeliSuite32, interface \"BLHeli32/AM32 Bootloader (Betaflight/Cleanflight)\""],
  }[esc_];
  return tool
    ? `<div class="banner info">Your build has <b>${esc(tool[0])}</b> ESCs: use ${esc(tool[1])}.</div>`
    : `<p class="muted">Set the ESC firmware on <button class="link" data-action="go" data-view="build">Drone build</button> and ArduTune points to the right tool.</p>`;
}

function portsView() {
  const head = `<h1>Serial ports</h1><p class="lead">What each of the flight controller's serial ports does and what's arriving on it. Set a port up for a GPS, receiver, OSD, ESC telemetry or telemetry radio in one step. Changes take effect after a reboot.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-ports"));
  const v = state.serial.view;
  if (!v) return head + busy("Reading the serial ports…");
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  const checks = v.checks
    .map((c) => {
      const btn = c.setup && c.port === null ? `<div class="actions"><button class="btn primary" data-action="portPick" data-setup="${c.setup}">Choose the port…</button></div>` : c.port !== null ? `<div class="actions"><button class="btn" data-action="portEdit" data-n="${c.port}">Change SERIAL${c.port}…</button></div>` : "";
      return `<div class="banner ${kind(c.status)}"><b>${esc(c.title)}</b> ${esc(c.detail)}${btn}</div>`;
    })
    .join("");
  const setupName = (id) => v.setups.find((s) => s.id === id)?.name;
  const rows = v.ports
    .map((p) => {
      const what = p.usb ? `USB <span class="muted">· ${esc(p.protocol_name)}</span>` : p.protocol === -1 ? `<span class="muted">Nothing</span>` : `${esc(setupName(p.setup) && p.setup !== "off" ? setupName(p.setup) : p.protocol_name)}${p.setup && setupName(p.setup) !== p.protocol_name && p.setup !== "off" ? ` <span class="muted">· ${esc(p.protocol_name)}</span>` : ""}`;
      const opts = p.options.length ? ` <span class="muted">· ${esc(p.options.join(", "))}</span>` : "";
      const live = p.live ? esc(p.live) : p.rx_bps === null ? "" : `<span class="muted">quiet</span>`;
      return `<tr class="${p.protocol === -1 ? "dim" : ""}">
        <td><b>SERIAL${p.n}</b>${p.hw ? ` <span class="muted">${esc(p.usb ? "USB" : p.hw)}</span>` : ""}</td>
        <td>${what}${opts}</td>
        <td class="muted">${p.usb || p.protocol === -1 ? "" : esc(p.baud_name ?? "")}</td>
        <td>${live}</td>
        <td class="num">${p.usb ? "" : `<button class="btn small" data-action="portEdit" data-n="${p.n}">Change</button>`}</td>
      </tr>`;
    })
    .join("");
  return `${head}
    ${checks}
    <div class="card">
      <table class="ports"><tr><th>Port</th><th>Does</th><th>Baud</th><th>Live</th><th></th></tr>${rows}</table>
      ${v.traffic ? "" : `<p class="muted">This firmware doesn't report port traffic or the hardware names (ArduPilot 4.1 and later do).</p>`}
      <p class="muted">The board's wiring diagram shows which pads belong to which SERIAL port${v.traffic ? " (the UART name next to each port helps match them)" : ""}.</p>
    </div>`;
}

/** The settings of a page ("gps", "config") with their staged edits. */
const formSettings = (scope) => (scope === "gps" ? state.gps.page?.settings : state.config.view?.groups)?.flatMap((g) => g.settings) ?? [];

/** A setting as a form control: a list, ticks for a bitmask, or a number; edits are staged on state[scope]. */
function formSetting(s, scope) {
  const staged = state[scope].staged[s.name];
  const value = staged !== undefined ? staged : s.value;
  const attrs = `data-scope="${scope}" data-sname="${esc(s.name)}"`;
  const help = s.help ? `<div class="muted fhelp">${esc(s.help)}</div>` : "";
  const reboot = s.reboot && staged !== undefined ? ` <span class="chip info">reboot</span>` : "";
  if (s.kind === "bits") {
    const ticks = s.options
      .map(([bit, name]) => `<label class="tick"><input type="checkbox" ${attrs} data-bit="${bit}" ${(value & (1 << bit)) !== 0 ? "checked" : ""}> ${esc(name)}</label>`)
      .join("");
    return `<div class="ticksrow">${ticks}</div>${scope === "gps" ? `<div class="muted fhelp">None ticked: the receiver's own default.</div>` : ""}${help}`;
  }
  if (s.kind === "select") {
    const known = s.options.some(([v]) => v === value);
    const opts = (known ? s.options : [[value, `${value}`], ...s.options]).map(([v, n]) => `<option value="${v}" ${v === value ? "selected" : ""}>${esc(n)}</option>`).join("");
    return `<select ${attrs}>${opts}</select>${reboot}${help}`;
  }
  const hint = s.options.length ? `<span class="muted">${s.options.map(([v, n]) => `${esc(n)} = ${v}`).join(", ")}</span>` : "";
  // Parameters are 32-bit floats: 0.1 arrives as 0.10000000149.
  const shown = value === null || value === undefined ? "" : String(Number(Number(value).toPrecision(6)));
  return `<input type="number" step="any" ${attrs} value="${esc(shown)}" style="width:100px"> <span class="muted">${esc(s.unit)}</span> ${hint}${reboot}${help}`;
}

function gpsUnit(u) {
  const row = (label, value) => `<tr><td class="muted">${label}</td><td>${value}</td></tr>`;
  const fixKind = u.fix_type >= 3 ? "pass" : u.fix_type >= 1 ? "warn" : "fail";
  const pos = u.position ? `<span class="mono">${u.position[0].toFixed(6)}, ${u.position[1].toFixed(6)}</span> · ${u.position[2].toFixed(0)} m` : "–";
  return `<div class="card">
    <h2>GPS ${u.number} ${chip(fixKind, u.fix)}</h2>
    <table class="kv">
      ${row("Receiver", `${esc(u.kind ?? "off")}${u.port ? ` <span class="muted">on ${esc(u.port)}</span>` : ""}`)}
      ${row("Satellites", u.satellites ?? "–")}
      ${row("Accuracy", u.h_acc !== null ? `${u.h_acc.toFixed(1)} m across${u.v_acc !== null ? `, ${u.v_acc.toFixed(1)} m up and down` : ""}` : "–")}
      ${row("HDOP", u.hdop !== null ? u.hdop.toFixed(2) : "–")}
      ${row("Position", pos)}
      ${row("Speed", u.speed !== null ? `${u.speed.toFixed(1)} m/s${u.course !== null && u.speed > 0.5 ? ` towards ${u.course.toFixed(0)}°` : ""}` : "–")}
      ${row("Satellite systems", esc(u.constellations.join(", ")))}
      ${row("Update rate", u.rate_hz ? `${u.rate_hz} Hz` : "–")}
      ${u.first_fix_s !== null ? row("First fix", `${u.first_fix_s.toFixed(0)} s after power-up`) : ""}
    </table>
  </div>`;
}

function gpsView(embedded = false) {
  const head = embedded
    ? `<h2 class="pagesection">GPS</h2><p class="muted">What the GPS sees now, whether it can be trusted, and its settings.</p>`
    : `<h1>GPS</h1><p class="lead">What the GPS sees now, whether it can be trusted, and its settings.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-gps"));
  const pg = state.gps.page;
  if (!pg) return head + busy("Listening to the GPS…");
  const u1 = pg.units[0];
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  const checks = pg.checks
    .map((c, i) => {
      const buttons = [
        c.changes.length ? `<button class="btn ${c.status === "fail" ? "primary" : ""}" data-action="write" data-source="gps:${i}" data-title="${esc(c.changes.length > 1 ? "GPS fixes" : "GPS fix")}" ${state.vehicleBusy ? "disabled" : ""}>${c.changes.some((x) => /GPS\d?_TYPE2?$/.test(x.name) && x.value === 0) ? "Turn the GPS off…" : "Fix it…"}</button>` : "",
        c.gps_switch ? `<button class="btn" data-action="askGpsSwitch" ${state.vehicleBusy ? "disabled" : ""}>Put GPS on a switch…</button>` : "",
        c.accept_position ? `<button class="btn" data-action="gpsAccept">The vehicle really is here</button>` : "",
        c.ports_link ? `<button class="btn primary" data-action="goPorts">Serial ports…</button>` : "",
      ].join("");
      return `<div class="banner ${kind(c.status)}"><b>${esc(c.title)}</b> ${esc(c.detail)}${buttons ? `<div class="actions">${buttons}</div>` : ""}</div>`;
    })
    .join("");
  const e = pg.ekf;
  const ratio = ([name, r]) => {
    const pct = Math.min(100, (r / 1.2) * 100);
    const cls = r >= 1 ? "fail" : r >= 0.5 ? "warn" : "pass";
    return `<div class="ratio"><span>${esc(name)}</span><div class="ratiobar"><div class="${cls}" style="width:${pct}%"></div><div class="limit"></div></div><span class="mono">${r.toFixed(2)}</span></div>`;
  };
  const staged = Object.keys(state.gps.staged).length;
  const settings = pg.settings
    .map((g) => `<h3>${esc(g.title)}</h3><div class="form gpsform">${g.settings.map((s) => `<label>${esc(s.label)}</label><div>${formSetting(s, "gps")}</div>`).join("")}</div>`)
    .join("");
  return `${head}
    <div class="stats">
      ${stat("Fix", u1 ? chip(u1.fix_type >= 3 ? "pass" : u1.fix_type >= 1 ? "warn" : "fail", u1.fix) : chip("info", "GPS off"))}
      ${stat("Satellites", u1?.satellites ?? "–", u1?.hdop !== null && u1 ? `HDOP ${u1.hdop.toFixed(1)}` : "")}
      ${stat("Accuracy", u1?.h_acc != null ? `${u1.h_acc.toFixed(1)} m` : "–")}
      ${stat("EKF", e ? (e.using_gps ? chip("pass", "uses GPS") : chip("warn", "no GPS position")) : "–", e?.glitching ? "GPS glitch" : "")}
    </div>
    ${checks}
    <div class="gpsgrid">
      ${pg.units.map(gpsUnit).join("")}
      ${
        e
          ? `<div class="card"><h2>EKF's view</h2>
              <p class="muted" style="margin-top:-4px">How far each sensor is from what the EKF expects. Above 1 (the line) it stops trusting that sensor.</p>
              ${e.ratios.map(ratio).join("")}
              ${pg.messages.length ? `<h3>Vehicle says</h3><ul class="plain">${pg.messages.slice(-6).map((m) => `<li><code>${esc(m)}</code></li>`).join("")}</ul>` : ""}
            </div>`
          : ""
      }
    </div>
    <div class="card">
      <h2>Settings <button class="link" data-action="gpsSettings">${state.gps.showSettings ? "hide" : "show"}</button></h2>
      ${
        state.gps.showSettings
          ? `${settings}<p class="muted">Receiver type and satellite system changes apply after a reboot.</p>
            <div class="actions"><button class="btn primary" data-action="gpsWrite" ${staged && !state.vehicleBusy ? "" : "disabled"}>Write ${staged || ""} change${staged === 1 ? "" : "s"}…</button>${staged ? `<button class="link" data-action="gpsDiscard">discard</button>` : ""}</div>`
          : ""
      }
    </div>`;
}

function rcView() {
  const head = `<h1>RC channels</h1><p class="lead">Your sticks, switches and knobs live, and what each one does. Put functions on switches and knobs, set the flight mode for each switch position, and calibrate the radio.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-rc"));
  const st = state.rc.status;
  if (!st) return head + busy("Reading the radio…");
  const v = st.view;
  const choices = state.rc.choices;
  const others = v.channels.filter((c) => c.kind !== "stick");
  const used = others.filter(rcUsed);
  const unused = others.filter((c) => !rcUsed(c));
  const shown = state.rc.showAll ? others : used;
  const active = v.modes.find((m) => m.active);
  const modeRows = v.modes
    .map((m) => {
      const name = `FLTMODE${m.position}`;
      const staged = state.rc.modes[name];
      const value = staged !== undefined ? Number(staged) : m.mode;
      const options = (choices?.modes ?? [[m.mode, m.name]]).map(([val, label]) => `<option value="${val}" ${val === value ? "selected" : ""}>${esc(label)}</option>`).join("");
      return `<tr class="${m.active ? "activerow" : ""}"><td>${m.position}</td><td class="muted">${m.band[0] === 0 ? `up to ${m.band[1]}` : m.band[1] >= 2200 ? `${m.band[0]} and up` : `${m.band[0]}–${m.band[1]}`} µs</td><td><select data-fltmode="${name}">${options}</select></td><td>${m.active ? chip("pass", "now") : ""}</td></tr>`;
    })
    .join("");
  const staged = Object.keys(state.rc.modes).length;
  const hidden = unused.length
    ? `<p class="muted">${state.rc.showAll ? "" : `${unused.length} more channel${unused.length === 1 ? " hasn't" : "s haven't"} moved since this page opened: flip a switch or turn a knob to bring its channel up here. `}<button class="link" data-action="rcShowAll">${state.rc.showAll ? "Hide channels that haven't moved" : `Show ${unused.length === 1 ? "it" : "them"}`}</button></p>`
    : "";
  return `${head}
    <div class="stats">
      ${stat("Receiver", v.signal ? chip("pass", "signal") : chip("fail", "no signal"), st.rssi_pct !== null ? `RSSI ${st.rssi_pct}%` : "")}
      ${stat("Flight mode", esc(active?.name ?? "–"), v.mode_channel ? `switch on channel ${v.mode_channel}` : "no mode switch")}
    </div>
    ${v.signal ? "" : `<div class="banner warn">No radio input. Turn the transmitter on, and connect the battery if the receiver only gets power from it.</div>`}
    ${v.notes.map((n) => `<div class="banner ${n.status === "fail" ? "fail" : "warn"}"><b>${esc(n.title)}</b> ${esc(n.detail)}</div>`).join("")}
    ${sticksCard(v)}
    <div class="card">
      <h2>Switches and knobs</h2>
      <div class="rcrows">${shown.map(otherRow).join("") || `<p class="muted">No switch has a function yet and none has moved.</p>`}</div>
      ${hidden}
      <div class="actions">
        <button class="btn primary" data-action="rcAssign" ${v.signal ? "" : "disabled"}>Put a function on a switch…</button>
        <button class="btn" data-action="rcSplit" ${v.signal ? "" : "disabled"}>Two functions on a 3-position switch…</button>
        <button class="btn" data-action="rcKnob" ${v.signal ? "" : "disabled"}>Set up a knob…</button>
        <button class="btn" data-action="rcCal" ${v.signal ? "" : "disabled"}>Calibrate the radio…</button>
      </div>
    </div>
    ${
      v.mode_channel
        ? `<div class="card"><h2>Flight modes on channel ${v.mode_channel}</h2>
            <p class="muted" style="margin-top:-4px">A two-position switch uses positions 1 and 6; a three-position switch 1, 4 and 6 (with ArduPilot's default end points). Keep a mode that flies without GPS (Stabilize, AltHold) on one position.</p>
            <table class="modes"><tr><th>Position</th><th>Channel</th><th>Mode</th><th></th></tr>${modeRows}</table>
            <div class="actions"><button class="btn primary" data-action="rcWriteModes" ${staged ? "" : "disabled"}>Write ${staged || ""} mode change${staged === 1 ? "" : "s"}…</button></div></div>`
        : ""
    }`;
}

const CAL_STATUS = {
  waiting: ["info", "starting"],
  running: ["info", "turn the vehicle"],
  success: ["pass", "calibrated"],
  failed: ["fail", "failed"],
  bad_orientation: ["fail", "orientation wrong"],
  bad_radius: ["fail", "field strength wrong"],
  bad_offsets: ["fail", "offsets too large"],
  bad_scaling: ["fail", "scaling wrong"],
  bad_fit: ["fail", "poor fit"],
};

/** The 80 directions the calibration wants to see, filled as they are covered. */
function coverage(mask) {
  const cells = Array.from({ length: 80 }, (_, i) => (mask[i >> 3] >> (i & 7)) & 1);
  return `<div class="coverage" title="Directions covered">${cells.map((on) => `<span class="${on ? "on" : ""}"></span>`).join("")}</div>`;
}

/** Compass calibration, then the GPS: one setup step, compass first. */
function compassGpsView() {
  const head = `<h1>Compass and GPS</h1><p class="lead">Calibrate the compass with everything mounted (battery in place: current and magnets near the compass shift it), then check that the GPS has a good fix.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-compass-gps"));
  return head + compassView(true) + gpsView(true);
}

function compassView(embedded = false) {
  const why = `The flight controller calibrates every compass while you turn the vehicle through all directions. A good calibration gives a steady heading; a bad one causes "toilet-bowling" and fly-aways in GPS modes.`;
  const head = embedded ? `<h2 class="pagesection">Compass</h2><p class="muted">${why}</p>` : `<h1>Compass calibration</h1><p class="lead">${why}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-compass"));
  const { cal, running, accepted } = state.compass;
  const how = `<div class="card"><h2>How</h2><ul class="plain">
      <li>Go outdoors or at least away from steel: desks, cars, rebar floors, speakers, phones. Take off any metal watch.</li>
      <li>USB power is enough. Fit everything that flies with the vehicle (battery, GPS mast, camera) in its flight position, so the calibration includes it.</li>
      <li>Hold the vehicle and turn it slowly so each side points down in turn (nose, tail, left, right, top, bottom), then roll it through the in-between angles until the bar is full.</li>
    </ul></div>`;
  const start = (label) => `<div class="actions"><button class="btn primary" data-action="startCompassCal" ${state.vehicleBusy || state.vehicle.armed ? "disabled" : ""}>${label}</button></div>`;
  if (!cal) return head + how + start("Start calibration");
  const all = cal.compasses;
  const finished = all.length > 0 && all.every((c) => c.done);
  const ok = finished && all.every((c) => c.ok);
  const saved = ok && (all.every((c) => c.autosaved) || accepted);
  const cards = all
    .map((c) => {
      const [kind, text] = CAL_STATUS[c.status] ?? ["info", c.status];
      const ofs = c.offsets ? c.offsets.map((v) => num(v)).join(", ") : null;
      return `<div class="card">
        <h2>Compass ${c.id + 1} ${chip(kind, text)}</h2>
        <div class="bar big"><div style="width:${c.percent}%"></div></div>
        <div class="muted" style="margin:6px 0">${c.percent}%${c.attempt > 1 ? ` · attempt ${c.attempt}` : ""}${c.fitness !== null ? ` · fitness ${num(c.fitness, 1)} (lower is better; over 16 is rejected)` : ""}${ofs ? ` · offsets ${ofs}` : ""}</div>
        ${c.done ? "" : coverage(c.coverage)}
        ${c.advice ? `<div class="advice"><b>What it means:</b> ${esc(c.advice)}</div>` : ""}
      </div>`;
    })
    .join("");
  const banner = !finished
    ? running
      ? `<div class="banner info">Keep turning the vehicle slowly through every direction.${all.length ? "" : " Waiting for the flight controller…"}</div>`
      : `<div class="banner warn">Calibration stopped.</div>`
    : saved
      ? `<div class="banner pass"><b>Calibration saved.</b> Reboot the flight controller to use it, then check the heading in a ground station matches the vehicle's nose.</div>`
      : ok
        ? `<div class="banner warn">Every compass calibrated, but the result wasn't saved automatically.</div>`
        : `<div class="banner fail">The calibration failed and nothing was saved. Read the advice below, then try again.</div>`;
  const buttons = running
    ? `<button class="btn" data-action="cancelCompassCal">Cancel</button>`
    : saved
      ? `<button class="btn primary" data-action="reboot" ${state.vehicleBusy ? "disabled" : ""}>Reboot now</button>`
      : ok
        ? `<button class="btn primary" data-action="acceptCompassCal">Save the calibration</button>`
        : `<button class="btn primary" data-action="startCompassCal" ${state.vehicleBusy ? "disabled" : ""}>Try again</button>`;
  return `${head}${banner}${cards}<div class="actions">${buttons}</div>
    ${cal.messages.length ? `<div class="card"><h2>What the vehicle said</h2>${list(cal.messages)}</div>` : ""}
    ${finished ? "" : how}`;
}

const SPIN = { cw: "clockwise ↻", ccw: "counter-clockwise ↺" };

/** Top view of the expected layout: nose up, each motor with its test letter, number and direction. */
function motorDiagram(l, spinning) {
  const c = 120;
  const at = (p) => {
    const a = (p.angle * Math.PI) / 180;
    return [c + 74 * Math.sin(a), c + 10 - 74 * Math.cos(a)];
  };
  const arms = l.positions.map((p) => at(p)).map(([x, y]) => `<line x1="${c}" y1="${c + 10}" x2="${x}" y2="${y}" class="arm"/>`);
  const motors = l.positions.map((p, i) => {
    const [x, y] = at(p);
    return `<circle cx="${x}" cy="${y}" r="29" class="prop ${spinning === i ? "spinning" : ""}"/>
        <text x="${x}" y="${y - 3}" class="letter">${esc(p.letter)}</text>
        <text x="${x}" y="${y + 14}" class="sub">M${p.motor} ${p.spin === "cw" ? "↻" : "↺"}</text>`;
  });
  return `<svg viewBox="0 0 240 250" class="quad" role="img" aria-label="Expected motor layout, seen from above">
    <text x="${c}" y="12" class="sub">FRONT</text>
    ${arms.join("")}
    <rect x="${c - 18}" y="${c - 8}" width="36" height="36" rx="7" class="body"/>
    <path d="M${c - 8} ${c + 4} L${c} ${c - 6} L${c + 8} ${c + 4} Z" class="nose"/>
    ${motors.join("")}
  </svg>`;
}

function motorsView() {
  const head = `<h1>Motor test</h1><p class="lead">Checks every motor is wired to the right output and spins the right way. ArduTune spins one motor at a time; you say which one turned and in which direction, and it works out the fix.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-motors"));
  const m = state.motors;
  const l = m.layout;
  if (!l) return head + busy("Reading the frame layout…");
  if (l.error) return head + `<div class="banner warn">${esc(l.error)}</div>`;
  const off = !m.propsOff || state.vehicleBusy || m.spinning !== null || state.vehicle.armed;
  const safety = `<div class="banner fail"><b>Remove all propellers.</b> The motors really spin. Connect the flight battery (ESCs need it) and keep clear of the motors.
      <label class="check"><input type="checkbox" id="propsOff" ${m.propsOff ? "checked" : ""}> The propellers are off</label></div>`;
  const throttle = `<label>Throttle <select id="mthrottle">${[5, 7, 10, 15].map((pct) => `<option value="${pct}" ${pct === m.throttle ? "selected" : ""}>${pct}%</option>`).join("")}</select></label>
    <span class="muted">for ${MOTOR_SECONDS} s. Raise it if a motor only twitches.</span>`;
  const options = (i) =>
    `<option value="" ${m.seen[i].spun === null ? "selected" : ""}>Which motor spun?</option>${l.positions
      .map((p, j) => `<option value="${j}" ${m.seen[i].spun === j ? "selected" : ""}>${esc(p.name)}</option>`)
      .join("")}<option value="none" ${m.seen[i].spun === "none" ? "selected" : ""}>Nothing spun</option>`;
  const dirs = (i) =>
    `<option value="" ${!m.seen[i].spin ? "selected" : ""}>Direction?</option>${Object.entries(SPIN)
      .map(([v, label]) => `<option value="${v}" ${m.seen[i].spin === v ? "selected" : ""}>${label}</option>`)
      .join("")}`;
  const rows = l.positions
    .map(
      (p, i) => `<div class="mrow">
        <button class="btn ${m.spinning === i ? "primary" : ""}" data-action="spinMotor" data-index="${i}" ${off ? "disabled" : ""}>${m.spinning === i ? "Spinning…" : `Spin ${esc(p.letter)}`}</button>
        <div class="mwhat">${l.known ? `<b>${esc(p.name)}</b>, ${SPIN[p.spin]}<div class="muted">motor ${p.motor}${p.output ? ` on output ${p.output}` : ", no output"}</div>` : `<span class="muted">test ${esc(p.letter)}</span>`}</div>
        ${l.known ? `<div class="mseen"><select data-mspun="${i}">${options(i)}</select><select data-mspin="${i}" ${m.seen[i].spun === "none" ? "disabled" : ""}>${dirs(i)}</select></div>` : ""}
      </div>`,
    )
    .join("");
  const complete = m.seen.every((o) => o.spun !== null && (o.spun === "none" || o.spin));
  const v = m.verdict;
  const verdict = v
    ? `<div class="card"><h2>Result ${v.ok ? chip("pass", "OK") : chip("fail", "fix")}</h2>
        <ul class="checks">${v.items
          .map((it) => `<li><div>${chip(it.status)}</div><div><div class="title">${esc(it.title)}</div>${it.detail ? `<div class="detail">${esc(it.detail)}</div>` : ""}</div></li>`)
          .join("")}</ul>
        ${
          v.changes.length
            ? `${changesTable(v.changes, true)}
              ${v.needs_reboot ? `<p class="muted">Motor direction changes take effect after a reboot (Connection → Reboot). Then test again.</p>` : `<p class="muted">Then test again.</p>`}
              <div class="actions"><button class="btn primary" data-action="writeMotors" ${state.vehicleBusy ? "disabled" : ""}>Write to vehicle…</button></div>`
            : ""
        }</div>`
    : "";
  return `${head}${safety}
    <div class="card">
      <h2>${esc(l.frame)}</h2>
      ${
        l.reversed && !l.warning
          ? `<p class="muted">The diagram shows FRAME_TYPE ${l.frame_type} (${esc(l.frame)}). If your motors turn the other way (props in vs props out), the frame type must match, or ArduPilot steers yaw backwards and the vehicle spins on take-off.
              <button class="link" data-action="write" data-source="frame:${l.reversed[0]}" data-title="frame type ${esc(l.reversed[1])}">Switch to ${esc(l.reversed[1])}…</button></p>`
          : ""
      }
      ${
        l.warning
          ? `<div class="banner fail"><b>Wrong frame type.</b> ${esc(l.warning)}
              ${l.reversed ? `<div class="actions"><button class="btn primary" data-action="write" data-source="frame:${l.reversed[0]}" data-title="frame type ${esc(l.reversed[1])}">Switch to ${esc(l.reversed[1])}…</button></div>` : ""}</div>`
          : ""
      }
      ${l.known || l.warning ? "" : `<p class="muted">ArduTune knows the expected layout for quads only. Tests still go clockwise from the front: compare with the motor order diagram for your frame in the ArduPilot documentation.</p>`}
      <div class="motors">
        ${l.known ? motorDiagram(l, m.spinning) : ""}
        <div>
          <div class="form-inline">${throttle}</div>
          <div class="mrows">${rows}</div>
          ${l.known ? `<p class="muted">Watch the motor bell from above; a strip of tape on it makes the direction easy to see.</p>
            <div class="actions"><button class="btn primary" data-action="checkMotors" ${complete && !state.vehicleBusy ? "" : "disabled"}>Check the results</button></div>` : ""}
        </div>
      </div>
    </div>
    ${verdict}`;
}

const CHEMISTRIES = [
  ["li_po", "LiPo (4.2 V full)"],
  ["li_po_hv", "LiPo HV (4.35 V full)"],
  ["li_ion", "Li-ion (4.1 V full)"],
];
const CHEM_NAMES = { li_po: "LiPo", li_po_hv: "LiPo HV", li_ion: "Li-ion" };

// ---------- drone build ----------

const ESC_FIRMWARES = [
  ["blheli_s", "BLHeli_S / Bluejay"],
  ["blheli32", "BLHeli_32"],
  ["am32", "AM32"],
  ["other", "Other / not sure"],
];
/** Motors by FRAME_CLASS (quad, hexa, octa, octa-quad, Y6, tri, dodeca-hexa). */
const MOTORS_BY_CLASS = { 1: 4, 2: 6, 3: 8, 4: 8, 5: 6, 7: 3, 12: 12 };

/** "15″ × 2 · 350 KV · 8S LiPo 10000 mAh" */
function buildSummary(p) {
  const parts = [];
  if (p.prop_in) parts.push(`${fmt(p.prop_in)}″${p.blades ? ` × ${p.blades}` : ""}`);
  if (p.motor_kv) parts.push(`${fmt(p.motor_kv)} KV`);
  if (p.cells) parts.push(`${p.cells}S${p.chemistry ? ` ${CHEM_NAMES[p.chemistry]}` : ""}${p.capacity_mah ? ` ${fmt(p.capacity_mah)} mAh` : ""}`);
  return parts.join(" · ");
}

function buildDraft() {
  if (!state.build.draft && state.profile) {
    const p = state.profile.profile;
    const text = (v) => (v === null || v === undefined ? "" : String(v));
    state.build.draft = {
      frame_mm: text(p.frame_mm),
      weight_g: text(p.weight_g),
      prop_in: text(p.prop_in),
      blades: text(p.blades),
      motor_kv: text(p.motor_kv),
      esc: p.esc ?? "",
      cells: text(p.cells),
      chemistry: p.chemistry ?? "",
      capacity_mah: text(p.capacity_mah),
    };
  }
  return state.build.draft;
}

async function saveBuild() {
  const d = buildDraft();
  if (!d) return;
  const num = (v) => {
    const text = String(v ?? "").trim().replace(",", ".");
    return text === "" ? null : Number(text);
  };
  for (const k of ["frame_mm", "weight_g", "prop_in", "motor_kv", "capacity_mah"]) {
    if (num(d[k]) !== null && !Number.isFinite(num(d[k]))) return toast(`Enter a number for ${k.replace(/_/g, " ")}.`);
  }
  const profile = {
    ...state.profile.profile,
    frame_mm: num(d.frame_mm),
    weight_g: num(d.weight_g),
    prop_in: num(d.prop_in),
    blades: num(d.blades),
    motor_kv: num(d.motor_kv),
    esc: d.esc || null,
    cells: num(d.cells),
    chemistry: d.chemistry || null,
    capacity_mah: num(d.capacity_mah),
  };
  try {
    const view = await invoke("save_drone_profile", { profile });
    set({ profile: view, build: { ...state.build, draft: null }, tune: { ...state.tune, result: null } });
    toast("Build saved.", "info");
    refreshSummary();
  } catch (e) {
    toast(e);
  }
}

/** Typical part weights (g) by prop size, to start the calculator from. */
const PART_WEIGHTS = {
  sizes: [5, 7, 10, 13, 15],
  frame: [110, 170, 400, 900, 1300],
  motor: [32, 55, 110, 200, 270],
  prop: [4, 8, 15, 30, 45],
  esc: [15, 25, 50, 90, 120],
  fc: [15, 15, 25, 35, 40],
  gps: [10, 15, 25, 35, 40],
  payload: [30, 40, 0, 0, 0],
  battery: [200, 350, 800, 1500, 2000],
};

function typicalWeight(part, prop) {
  const s = PART_WEIGHTS.sizes;
  const v = PART_WEIGHTS[part];
  const x = Math.min(Math.max(prop || 5, s[0]), s[s.length - 1]);
  const i = Math.max(0, s.findIndex((z) => z >= x) - 1);
  const j = Math.min(i + 1, s.length - 1);
  const f = s[j] === s[i] ? 0 : (x - s[i]) / (s[j] - s[i]);
  return Math.round(v[i] + (v[j] - v[i]) * f);
}

/** A pack's weight from its energy: about 150 Wh/kg for LiPo, 200 Wh/kg for Li-ion cells. */
function batteryWeight(d) {
  const cells = Number(d.cells);
  const mah = Number(String(d.capacity_mah).replace(",", "."));
  if (!cells || !mah) return null;
  const [volts, whPerG] = d.chemistry === "li_ion" ? [3.6, 0.2] : [d.chemistry === "li_po_hv" ? 3.8 : 3.7, 0.15];
  return Math.round((cells * volts * mah) / 1000 / whPerG);
}

function weightParts() {
  const d = buildDraft() ?? {};
  const prop = Number(String(d.prop_in).replace(",", ".")) || 5;
  const motors = MOTORS_BY_CLASS[state.profile?.profile?.frame_class] ?? 4;
  return [
    ["frame", "Frame (arms, plates, standoffs)", typicalWeight("frame", prop)],
    ["motors", `Motors (${motors} ×)`, typicalWeight("motor", prop) * motors],
    ["props", `Props (${motors} ×)`, typicalWeight("prop", prop) * motors],
    ["esc", "ESCs", typicalWeight("esc", prop)],
    ["fc", "Flight controller and receiver", typicalWeight("fc", prop)],
    ["gps", "GPS and compass", typicalWeight("gps", prop)],
    ["payload", "Camera, gimbal or payload", typicalWeight("payload", prop)],
    ["battery", "Battery", batteryWeight(d) ?? typicalWeight("battery", prop)],
  ];
}

function weightTotal() {
  const sum = weightParts().reduce((acc, [k, , typical]) => acc + (Number(state.build.calc[k] ?? typical) || 0), 0);
  return sum * 1.05; // wiring, straps, screws
}

function weightCalculator() {
  const rows = weightParts()
    .map(([k, label, typical]) => `<label>${esc(label)} <span><input type="text" inputmode="numeric" data-wpart="${k}" value="${esc(state.build.calc[k] ?? typical)}" style="width:6em"> g</span></label>`)
    .join("");
  return `<div class="card"><h2>Weight calculator</h2>
    <p class="muted">Start values are typical for the prop size and battery; change them to the weights on your parts' spec sheets. Wiring, straps and screws add about 5%.</p>
    <div class="form">${rows}<label><b>Take-off weight</b> <span><b id="wtotal">${Math.round(weightTotal())} g</b></span></label></div>
    <div class="actions"><button class="btn primary" data-action="useWeightTotal">Use this total</button> <button class="btn" data-action="toggleWeightCalc">Close</button></div>
  </div>`;
}

function buildView() {
  const head = `<h1>Drone build</h1><p class="lead">What this drone is made of, entered once: Initial tune, AutoTune, the notch filter and the battery settings read it from here.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-build"));
  const v = state.profile;
  if (!v) return head + busy("Reading the vehicle…");
  const d = buildDraft();
  const sel = (field, options, blank) =>
    `<select data-build="${field}">${blank ? `<option value="">${esc(blank)}</option>` : ""}${options
      .map(([val, label]) => `<option value="${esc(val)}" ${String(d[field]) === String(val) ? "selected" : ""}>${esc(label)}</option>`)
      .join("")}</select>`;
  const box = (field, placeholder, width = "6em") =>
    `<input type="text" inputmode="decimal" spellcheck="false" data-build="${field}" value="${esc(d[field])}" placeholder="${esc(placeholder)}" style="width:${width}">`;
  const cells = Array.from({ length: 14 }, (_, i) => [i + 1, `${i + 1}S`]);
  const blades = [2, 3, 4, 5, 6].map((n) => [n, `${n} blades`]);
  const form = `<div class="card">
    <h2>Build</h2>
    <div class="form">
      <label>Frame size <span>${box("frame_mm", "450")} mm <span class="muted">motor to motor, diagonally</span></span></label>
      <label>Props <span>${box("prop_in", "5")} inches ${sel("blades", blades, "blades?")}</span></label>
      <label>Motor KV <span>${box("motor_kv", "900")}</span></label>
      <label>ESC firmware <span>${sel("esc", ESC_FIRMWARES, "not sure yet")}</span></label>
      <label>Battery <span>${sel("cells", cells, "cells?")} ${sel("chemistry", CHEMISTRIES, "type?")} ${box("capacity_mah", "5000")} mAh</span></label>
      <label>Take-off weight <span>${box("weight_g", "optional")} g <button class="link" data-action="toggleWeightCalc">Calculator</button></span></label>
    </div>
    <p class="muted">Take-off weight is optional: weigh the drone ready to fly (battery, GPS, camera, everything that flies) on a kitchen or luggage scale, or add up its parts with the calculator. Without it, ArduTune judges the power from the hover throttle it learns on the first flights.</p>
    <p class="muted">The blade count decides which motor noise harmonics the notch filter has to cover: two-blade props are loudest at twice the motor frequency, three-blade at three times.</p>
    ${v.missing.length ? `<p>${chip("warn", "to fill in")} ${esc(v.missing.join(", "))}</p>` : ""}
    <div class="actions"><button class="btn primary" data-action="saveBuild">Save build</button>
      <span class="hint">Frame layout and motor order: <button class="link" data-action="go" data-view="config">Frame and hardware</button></span></div>
  </div>`;
  const changes = v.changes.length
    ? `<div class="card"><h2>The flight controller doesn't match this build</h2>
        <p class="muted">These settings follow from the build. Write them, or correct the build if it's wrong.</p>
        ${changesTable(v.changes, true)}
        <div class="actions"><button class="btn primary" data-action="write" data-source="profile" data-title="settings from the build" ${state.vehicleBusy ? "disabled" : ""}>Write to vehicle…</button></div></div>`
    : "";
  const pw = v.power;
  const power = pw
    ? `<div class="card"><h2>Power</h2>
        <div class="stats">
          ${stat("Thrust", `${num(pw.thrust_g / 1000, 1)} kg`, `about ${num(pw.thrust_g_per_motor / 1000, 1)} kg per motor × ${pw.motors}, estimated`)}
          ${pw.thrust_to_weight ? stat("Thrust to weight", `${num(pw.thrust_to_weight, 1)} : 1`, pw.expected_hover ? `hover around ${num(pw.expected_hover * 100, 0)}% expected` : "") : ""}
          ${pw.learned_hover ? stat("Hover throttle", `${num(pw.learned_hover * 100, 0)}%`, "learned in flight (MOT_THST_HOVER)") : ""}
        </div>
        <div class="banner ${pw.status === "warn" ? "warn" : pw.status === "pass" ? "pass" : "info"}">${esc(pw.verdict)}</div>
        <p class="muted">The thrust is estimated from the prop size, KV and battery (typical props, within about a third of a thrust stand's figure). Once the drone has flown, the hover throttle it learns decides.</p></div>`
    : "";
  return head + form + (state.build.showCalc ? weightCalculator() : "") + power + changes;
}

// ---------- battery and failsafes ----------

/** Status items as a check list. */
function checkList(items) {
  return `<ul class="checks">${items
    .map((c) => `<li><div>${chip(c.status)}</div><div><div class="title">${esc(c.title)}</div>${c.detail ? `<div class="detail">${esc(c.detail)}</div>` : ""}</div></li>`)
    .join("")}</ul>`;
}

function batteryView() {
  const head = `<h1>Battery and failsafes</h1><p class="lead">The battery monitor and its calibration, the low and critical levels for the pack, and what the drone does on its own when the battery runs low or the radio link is lost.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-battery"));
  const b = state.battery;
  if (!b) return head + busy(state.vehicleBusy || "Reading the battery…");
  const off = state.vehicleBusy ? "disabled" : "";
  const L = b.live;
  const val = (v, unit, digits = 1) => (v === null || v === undefined ? "–" : `${num(v, digits)} ${unit}`);
  const live = `<div class="stats">
      ${stat("Voltage", val(L.volts, "V", 2))}
      ${stat("Current", val(L.amps, "A"))}
      ${stat("Used", val(L.consumed_mah, "mAh", 0), b.current_sensor ? "since power-up" : "no current sensor")}
      ${stat("Remaining", val(L.remaining_pct, "%", 0))}
    </div>`;
  const k = b.pack;
  const pack = k
    ? `<p><b>${k.cells}S ${esc(CHEM_NAMES[k.chemistry])}${k.capacity_mah ? `, ${fmt(k.capacity_mah)} mAh` : ""}</b> <span class="muted">${k.from === "build" ? "from the drone build" : "read from MOT_BAT_VOLT_MAX/MIN"}</span> · <button class="link" data-action="go" data-view="build">${k.from === "build" ? "Edit build" : "Enter the pack on Drone build"}</button></p>`
    : `<div class="banner warn">ArduTune doesn't know the pack, so it can't suggest the failsafe levels. <button class="link" data-action="go" data-view="build">Enter it on Drone build</button></div>`;
  const changes = b.changes.length
    ? `<div class="card"><h2>Suggested changes</h2>${changesTable(b.changes, true)}
        <div class="actions"><button class="btn primary" data-action="write" data-source="battery" data-title="battery and failsafe settings" ${off}>Write to vehicle…</button></div></div>`
    : "";
  const consumed = L.consumed_mah ?? "";
  const calibrate = `<div class="card"><h2>Calibrate the sensors</h2>
      <h3>Voltage</h3>
      <p class="muted">Measure the battery with a voltmeter while it's connected, and compare. A difference of more than 0.1 V is worth correcting: the failsafe levels depend on it.</p>
      <div class="form"><label>The drone reads <span><input type="text" id="bvread" inputmode="decimal" value="${L.volts ? num(L.volts, 2) : ""}" style="width:6em"> V</span></label>
        <label>The voltmeter shows <span><input type="text" id="bvmeas" inputmode="decimal" style="width:6em"> V</span></label></div>
      <div class="actions"><button class="btn" data-action="calibrateVolts" ${off}>Calibrate…</button></div>
      ${
        b.current_sensor
          ? `<h3>Current</h3>
        <p class="muted">After a flight, before disconnecting, note how much the drone counted as used. Then charge the pack and note how much the charger put back. If they differ, the current scale is off and so is the remaining capacity.</p>
        <div class="form"><label>The drone counted <span><input type="text" id="bcread" inputmode="decimal" value="${consumed === "" ? "" : num(consumed, 0)}" style="width:6em"> mAh</span></label>
          <label>The charger put back <span><input type="text" id="bcmeas" inputmode="decimal" style="width:6em"> mAh</span></label></div>
        <div class="actions"><button class="btn" data-action="calibrateCurrent" ${off}>Calibrate…</button></div>`
          : ""
      }
    </div>`;
  return `${head}${live}
    <div class="actions"><button class="btn" data-action="loadBattery" ${off}>Read again</button></div>
    <div class="card"><h2>Battery</h2>${pack}${checkList(b.monitor_items)}</div>
    <div class="card"><h2>Failsafes</h2>${checkList(b.failsafe_items)}</div>
    ${changes}${calibrate}`;
}

// ---------- accelerometer ----------

/** ArduPilot's ACCELCAL_VEHICLE_POS positions: name and how to place the drone. */
const ACCEL_POSITIONS = {
  1: ["Level", "Flat on a level surface, the way it sits for take-off."],
  2: ["On its left side", "Roll it onto its left side, so the left arms point down and the frame stands upright."],
  3: ["On its right side", "Roll it onto its right side, so the right arms point down."],
  4: ["Nose down", "Stand it on its nose, pointing straight down."],
  5: ["Nose up", "Stand it on its tail, nose straight up."],
  6: ["On its back", "Upside down, flat on its back."],
};

function accelView() {
  const head = `<h1>Accelerometer</h1><p class="lead">Calibrating the accelerometers gives the flight controller a true sense of level and of gravity, so it holds attitude and height properly. ArduPilot asks for six positions; take the props off first, and keep the drone still in each position.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-accel"));
  const a = state.accel;
  const st = a.status;
  const busyOff = state.vehicleBusy || a.running ? "disabled" : "";
  const status = st
    ? `<div class="stats">
        ${stat("Calibration", st.calibrated === null ? chip("info", "unknown") : st.calibrated ? chip("pass", "done") : chip("fail", "not yet"))}
        ${st.level_deg ? stat("Level offset", `${num(st.level_deg[0], 1)}° roll, ${num(st.level_deg[1], 1)}° pitch`, "AHRS_TRIM_X/Y") : ""}
      </div>`
    : "";
  const cal = a.cal;
  const dots = [1, 2, 3, 4, 5, 6]
    .map((n) => `<span class="accdot ${a.done.includes(n) ? "on" : cal?.position === n ? "now" : ""}" title="${esc(ACCEL_POSITIONS[n][0])}">${n}</span>`)
    .join("");
  let six;
  if (a.running) {
    const pos = cal?.position;
    six = pos
      ? `<div class="accnow"><div class="accdots">${dots}</div>
          <h3>${esc(ACCEL_POSITIONS[pos]?.[0] ?? `Position ${pos}`)}</h3><p>${esc(ACCEL_POSITIONS[pos]?.[1] ?? "")}</p>
          <div class="actions"><button class="btn primary" data-action="placeAccel" ${a.placing ? "disabled" : ""}>${a.placing ? "Measuring…" : "It's in position"}</button>
          <button class="btn" data-action="stopAccelCal">Stop</button></div></div>`
      : `<div class="accnow"><div class="accdots">${dots}</div>${busy(a.done.length ? "Measuring…" : "Calibrating the gyros: keep it still…")}</div>`;
  } else if (cal?.done === true) {
    six = `<div class="banner pass"><b>Calibrated.</b> The level position also set the level offset; level it again below only if it drifts in AltHold.</div>
      <div class="actions"><button class="btn" data-action="startAccelCal" ${busyOff}>Calibrate again</button></div>`;
  } else if (cal?.done === false) {
    six = `<div class="banner fail"><b>The calibration failed.</b> ${esc(cal.messages.slice(-2).join(" ") || "Keep the drone still in each position and hold the positions square.")}</div>
      <div class="actions"><button class="btn primary" data-action="startAccelCal" ${busyOff}>Try again</button></div>`;
  } else {
    six = `<ol class="fieldlist">${[1, 2, 3, 4, 5, 6].map((n) => `<li><b>${esc(ACCEL_POSITIONS[n][0])}:</b> ${esc(ACCEL_POSITIONS[n][1])}</li>`).join("")}</ol>
      <div class="actions"><button class="btn primary" data-action="startAccelCal" ${busyOff}>Start the calibration</button></div>`;
  }
  const messages = cal?.messages?.length ? `<ul class="plain muted">${cal.messages.slice(-4).map((m) => `<li><code>${esc(m)}</code></li>`).join("")}</ul>` : "";
  const large = (buildProp() ?? 0) >= 13;
  return `${head}${status}
    <div class="card"><h2>Six-position calibration ${chip("info", "recommended")}</h2>
      <p class="muted">The flight controller asks for each position in turn. Square the drone up in each one (a box corner helps), wait until it's still, then confirm.</p>
      ${six}${messages}</div>
    <div class="configgrid">
      <div class="card"><h2>Level</h2>
        <p class="muted">The six-position calibration levels the drone from its first position. Level it again on its own when it drifts in AltHold with the sticks centred and no wind: stand it on a surface that's level for the frame, then measure.</p>
        <div class="actions"><button class="btn" data-action="levelAccel" ${busyOff}>Level it now</button></div></div>
      <div class="card"><h2>Too big to turn over?</h2>
        <p class="muted">${large ? "On a drone this size, turning it over can be impractical. " : ""}ArduPilot's simple calibration needs the drone level only. It corrects the offsets but not the scale, so it's less accurate: use it only when the six positions aren't possible.</p>
        <div class="actions"><button class="btn" data-action="simpleAccel" ${busyOff}>Simple calibration</button></div></div>
    </div>`;
}

// ---------- comparing flights ----------

/** Every flight from Flight history, by path: { label, drone, autotune, minutes }. */
function historyFlights() {
  const out = new Map();
  for (const g of state.history ?? []) {
    for (const f of g.flights) out.set(f.path, { label: `#${f.number} · ${f.when ?? "no GPS time"}`, drone: g.label, autotune: f.summary.autotune, flight_s: f.summary.flight_s });
  }
  return out;
}

function compareLabel(path) {
  return historyFlights().get(path)?.label ?? path.split(/[\\/]/).pop();
}

async function compareAddLog() {
  const path = await invoke("pick_file", { kind: "log" });
  if (!path) return;
  const c = state.compare;
  set({ compare: { ...c, extra: [...new Set([...c.extra, path])], selected: [...c.selected.filter((p) => p !== path), path], reference: c.reference ?? path, result: null } });
}

async function runCompare() {
  const c = state.compare;
  if (c.selected.length < 2) return toast("Pick at least two flights.");
  const reference = Math.max(0, c.selected.indexOf(c.reference));
  set({ compare: { ...c, running: true } });
  try {
    const result = await invoke("compare_flights", { paths: c.selected, labels: c.selected.map(compareLabel), reference });
    set({ compare: { ...state.compare, result, running: false } });
  } catch (e) {
    set({ compare: { ...state.compare, running: false } });
    toast(e);
  } finally {
    hideProgress();
  }
}

function compareView() {
  const head = `<h1>Compare flights</h1><p class="lead">Two or more flights side by side against a reference flight: what was changed between them, what that did to noise, vibration and the step response, and the noise and steps overlaid. Usually flights of one drone, before and after a change.</p>`;
  const c = state.compare;
  const flights = historyFlights();
  const pick = (path) => `<label><input type="checkbox" data-cmp="${esc(path)}" ${c.selected.includes(path) ? "checked" : ""}> ${esc(compareLabel(path))}</label>`;
  const byDrone = (state.history ?? [])
    .filter((g) => g.flights.length)
    .map(
      (g) => `<div class="cmpgroup"><div class="title">${esc(g.label)}</div>${g.flights
        .map((f) => `<div>${pick(f.path)} <span class="muted">${minutes(f.summary.flight_s)}${f.summary.autotune ? " · AutoTune" : ""}</span></div>`)
        .join("")}</div>`,
    )
    .join("");
  const extra = c.extra.filter((p) => !flights.has(p)).map((p) => `<div>${pick(p)}</div>`).join("");
  const picker = `<div class="card"><h2>Flights</h2>
    ${state.history ? byDrone || `<p class="muted">No flights in Flight history yet.</p>` : busy("Reading flight logs…")}
    ${extra ? `<div class="cmpgroup"><div class="title">Other log files</div>${extra}</div>` : ""}
    <div class="actions"><button class="btn" data-action="compareAddLog">Add a log file…</button></div></div>`;
  const chosen = c.selected.length
    ? `<div class="card"><h2>Reference</h2><p class="muted">The flight the others are compared with, usually the one before a change.</p>
        ${c.selected.map((p) => `<label class="cmpref"><input type="radio" name="cmpref" value="${esc(p)}" ${p === c.reference ? "checked" : ""}> ${esc(compareLabel(p))}</label>`).join("")}
        <div class="actions"><button class="btn primary" data-action="runCompare" ${c.selected.length < 2 || c.running ? "disabled" : ""}>Compare ${c.selected.length} flights</button> <button class="link" data-action="compareClear">clear</button>
        <span class="hint">Each flight is analysed once; large logs take a few seconds the first time.</span></div></div>`
    : "";
  return head + `<div class="configgrid"><div>${picker}</div><div>${chosen}</div></div>` + (c.running ? busy("Analysing the flights…") : "") + (c.result ? compareResult(c.result) : "");
}

function compareResult(r) {
  const cards = r.cards;
  const ref = cards[r.reference];
  const against = r.against
    .map((a) => {
      const k = cards[a.index];
      const changes = a.changes.length
        ? `<table class="changes"><tr><th>Parameter</th><th class="num">${esc(ref.label)}</th><th></th><th class="num">${esc(k.label)}</th></tr>${a.changes
            .map(([n, b, v]) => `<tr><td class="mono">${esc(n)}</td><td class="num">${b === null ? "–" : fmt(b)}</td><td class="arrow">→</td><td class="num new">${v === null ? "–" : fmt(v)}</td></tr>`)
            .join("")}</table>`
        : `<p class="muted">No tuning parameters changed.</p>`;
      return `<div class="card"><h2>${esc(k.label)} <span class="muted">against ${esc(ref.label)}</span></h2>
        <ul class="plain">${a.findings.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
        <h3>What changed</h3>${changes}</div>`;
    })
    .join("");
  const val = (v, digits = 0, unit = "") => (v === null || v === undefined ? "–" : `${num(v, digits)}${unit}`);
  const axisVal = (k, axis, field, digits = 0, unit = "") => val(k.axes.find((a) => a.axis === axis)?.[field], digits, unit);
  const rows = [
    ["Flight time", (k) => minutes(k.flight_s)],
    ["Vibration", (k) => val(k.vibration, 0, " m/s²")],
    ["Gyro noise before → after filters", (k) => `${val(k.noise_pre, 1)} → ${val(k.noise_post, 1)} deg/s`],
    ["Motor noise in hover", (k) => val(k.hover_hz, 0, " Hz")],
    ["Hover throttle", (k) => val(k.hover_throttle === null ? null : k.hover_throttle * 100, 0, "%")],
    ["Motor outputs apart", (k) => val(k.motor_spread_pct, 0, "%")],
    ...["roll", "pitch", "yaw"].map((ax) => [`${ax[0].toUpperCase()}${ax.slice(1)}: overshoot, delay`, (k) => `${axisVal(k, ax, "overshoot_pct", 0, "%")}, ${axisVal(k, ax, "delay_ms", 0, " ms")}`]),
  ];
  const table = `<div class="card"><h2>Side by side</h2><div class="scroll-x"><table>
    <tr><th></th>${cards.map((k, i) => `<th class="num">${esc(k.label)}${i === r.reference ? `<div class="muted">reference</div>` : ""}${k.autotune ? `<div class="muted">AutoTune</div>` : ""}</th>`).join("")}</tr>
    ${rows.map(([label, get]) => `<tr><td>${esc(label)}</td>${cards.map((k) => `<td class="num">${get(k)}</td>`).join("")}</tr>`).join("")}
  </table></div></div>`;
  const plots = [r.noise_svg, r.steps_svg].filter(Boolean).map((svg) => `<div class="card"><div class="plot">${svg}</div></div>`).join("");
  return against + table + plots;
}

// ---------- guided first setup ----------

/** [id, title, page]: the Initial setup pages in order, plus naming and the first hover. */
/** [id, page]: the Initial setup pages in order, plus naming and the first hover. Titles: navLabel(page), or "wizard-step-<id>". */
const WIZARD_STEPS = [
  ["name", null],
  ["firmware", "firmware"],
  ["build", "build"],
  ["config", "config"],
  ["ports", "ports"],
  ["motors", "motors"],
  ["rc", "rc"],
  ["accel", "accel"],
  ["compass", "compass"],
  ["battery", "battery"],
  ["tune", "tune"],
  ["prearm", "prearm"],
  ["finish", null],
];
const wizardTitle = ([id, view]) => (view ? navLabel(view) : t(`wizard-step-${id}`));

/** The steps this build can do (the web app skips the desktop-only pages). */
const wizardSteps = () => WIZARD_STEPS.filter(([, view]) => !(WEB && view && WEB_DESKTOP_ONLY.has(view)));

function readWizard(uid) {
  if (!uid) return null;
  try {
    return JSON.parse(localStorage.getItem(`ardutune.setup.${uid}`) ?? "null");
  } catch {
    return null;
  }
}

function saveWizard() {
  const uid = state.vehicle?.uid;
  if (!uid) return;
  const { step, done, skipped } = state.wizard;
  try {
    localStorage.setItem(`ardutune.setup.${uid}`, JSON.stringify({ step, done, skipped }));
  } catch {
    // Private window or blocked storage: progress lasts until the app closes.
  }
}

/** "Set up" / "Continue setup (4 of 13)" / "Set up again", for the drone card and the Setup overview. */
function wizardLink(button = false) {
  const saved = readWizard(state.vehicle?.uid);
  const n = wizardSteps().length;
  const done = saved ? wizardSteps().filter(([id]) => saved.done.includes(id)).length : 0;
  const label = !saved ? "Start guided setup" : done >= n ? "Guided setup again" : `Continue guided setup (${done} of ${n} done)`;
  return `<button class="${button ? "btn primary" : "link"}" data-action="openWizard">${esc(button ? label : !saved ? "Set up" : done >= n ? "Set up again" : `Setup ${done}/${n}`)}</button>`;
}

function openWizard(step = null) {
  if (!state.vehicle) return toast("Connect to the drone first.");
  const saved = readWizard(state.vehicle.uid) ?? { step: null, done: [], skipped: [] };
  const steps = wizardSteps();
  const first = steps.find(([id]) => !saved.done.includes(id) && !saved.skipped.includes(id))?.[0] ?? steps[0][0];
  state.wizard = { open: true, step: step ?? saved.step ?? first, done: saved.done, skipped: saved.skipped };
  wizardGo(state.wizard.step);
}

function wizardGo(id) {
  const step = wizardSteps().find(([s]) => s === id) ?? wizardSteps()[0];
  state.wizard = { ...state.wizard, open: true, step: step[0] };
  saveWizard();
  // The page's own loaders run as if it were opened from the menu.
  go(step[1] ?? "setup", true);
  if (step[0] === "finish" && state.vehicle) refreshSummary();
}

function wizardMove(delta) {
  const steps = wizardSteps();
  const i = steps.findIndex(([id]) => id === state.wizard.step);
  const next = steps[Math.min(Math.max(i + delta, 0), steps.length - 1)];
  wizardGo(next[0]);
}

async function wizardNext(skip = false) {
  // One reboot for everything this step wrote that needs it.
  if (state.wizard.rebootDue && !(await reboot())) return;
  const w = state.wizard;
  if (w.step === "name" && !skip) {
    const name = document.getElementById("wizName")?.value.trim() ?? "";
    if (!name) return toast("Give the drone a name, or skip this step.");
    if (name !== state.vehicle?.name) await nameDrone(state.vehicle.uid, name);
  }
  const mark = (list) => [...new Set([...list, w.step])];
  state.wizard = skip
    ? { ...w, skipped: mark(w.skipped), done: w.done.filter((s) => s !== w.step) }
    : { ...w, done: mark(w.done), skipped: w.skipped.filter((s) => s !== w.step) };
  const steps = wizardSteps();
  if (w.step === steps[steps.length - 1][0]) {
    saveWizard();
    set({ wizard: { ...state.wizard, open: false } });
    toast("Guided setup finished. It's on the Setup overview if you want to go through it again.", "info");
    return;
  }
  wizardMove(1);
}

function wizardName() {
  return `<h1>Name this drone</h1>
    <p class="lead">A name tells this drone's backups, logs and flights apart from your other drones'. It's kept on this computer, by the flight controller's ID.</p>
    <div class="card"><div class="form"><label>Name <span><input type="text" id="wizName" value="${esc(state.vehicle?.name ?? "")}" placeholder="15-inch long range" spellcheck="false" style="width:18em"></span></label></div></div>`;
}

function wizardFinish() {
  const l = state.logging;
  const logs = !l
    ? ""
    : l.mode === "tuning"
      ? `<p>${chip("pass", "tuning logs")} The first flights will be logged for the analyses.</p>`
      : `<div class="banner warn"><b>Switch to tuning logs for the first flights.</b> The noise and filter analysis needs the high-rate gyro data they record.
          <div class="actions"><button class="btn primary" data-action="write" data-source="logging:tuning" data-title="tuning logs" ${state.vehicleBusy ? "disabled" : ""}>Switch to tuning logs…</button></div></div>`;
  return `<h1>Ready for the first hover</h1>
    <p class="lead">The drone is set up. The first flight is a short hover that tells ArduTune how it actually behaves: its noise, its hover throttle and how it responds.</p>
    ${logs}
    <div class="card"><h2>The first flight</h2><ol class="fieldlist">
      <li>Props on, each the right way round for its motor (the motor test showed the directions). A full battery.</li>
      <li>A calm day and an open space. Arm in Stabilize or AltHold, take off to 2-3 m.</li>
      <li>Hover hands-off for 30-60 s in AltHold, then a few gentle stick moves on each axis.</li>
      <li>Land, disarm, and download the log on <b>Logs on vehicle</b>.</li>
      <li>Open it: <b>Readiness</b> first, then <b>Filters</b> sets the notch filter from the measured noise. After that, <b>AutoTune</b>.</li>
    </ol>
    <div class="actions"><button class="btn" data-action="go" data-view="vlogs">Logs on vehicle</button> <button class="btn" data-action="go" data-view="autotune">AutoTune</button></div></div>`;
}

function wizardView() {
  if (!state.vehicle) {
    state.wizard = { ...state.wizard, open: false };
    return content();
  }
  const w = state.wizard;
  const steps = wizardSteps();
  const i = Math.max(0, steps.findIndex(([id]) => id === w.step));
  const strip = steps
    .map((step, k) => {
      const [id] = step;
      const title = wizardTitle(step);
      const cls = id === w.step ? "now" : w.done.includes(id) ? "done" : w.skipped.includes(id) ? "skipped" : "";
      return `<button class="wizstep ${cls}" data-action="wizardGo" data-step="${id}" title="${esc(title)}">${w.done.includes(id) ? "✓" : k + 1} ${esc(title)}</button>`;
    })
    .join("");
  const body = w.step === "name" ? wizardName() : w.step === "finish" ? wizardFinish() : content();
  const last = i === steps.length - 1;
  return `<div class="wizhead"><div class="muted">Guided setup · step ${i + 1} of ${steps.length}</div><div class="wizsteps">${strip}</div></div>
    ${body}
    <div class="wizbar">
      <button class="link" data-action="closeWizard">Leave guided setup</button>
      <span class="spacer"></span>
      <button class="btn" data-action="wizardBack" ${i === 0 ? "disabled" : ""}>Back</button>
      ${last ? "" : `<button class="btn" data-action="wizardSkip">Skip for now</button>`}
      <button class="btn primary" data-action="wizardNext">${w.rebootDue ? "Reboot, then next step" : last ? "Finish" : "Done, next step"}</button>
    </div>`;
}

function tuneView() {
  const head = `<h1>Initial tune</h1><p class="lead">Starting values for a new build from its prop size and battery: gyro and rate filters, acceleration limits, thrust curve and battery range. They are the values ArduPilot's initial tune parameters calculator gives, so the first hover and AutoTune start from somewhere sensible.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-starting-values"));
  const tune = state.tune;
  if (!state.profile) return head + busy("Reading the drone's build…");
  const r = tune.result;
  const b = state.profile.profile;
  const battery = b.cells && b.chemistry ? `${b.cells}S ${CHEM_NAMES[b.chemistry]}` : null;
  const form = b.prop_in
    ? `<div class="card">
        <h2>From the drone build</h2>
        <p>${esc(fmt(b.prop_in))}-inch props, ${battery ? esc(battery) : "battery as set on the vehicle (4S LiPo if it isn't)"}. <button class="link" data-action="go" data-view="build">Edit build</button></p>
        <div class="actions"><button class="btn primary" data-action="calculateTune" ${state.vehicleBusy ? "disabled" : ""}>Calculate</button></div>
      </div>`
    : `<div class="banner warn"><b>Describe the build first.</b> The starting values follow from the prop size and battery. <div class="actions"><button class="btn primary" data-action="go" data-view="build">Drone build</button></div></div>`;
  if (!r) return head + form + (state.vehicleBusy ? busy(state.vehicleBusy) : "");
  const tuned = r.looks_tuned
    ? `<div class="banner warn"><b>This vehicle looks tuned:</b> its roll or pitch rate gains differ from the defaults. These are starting values for a new build; writing them replaces filter and acceleration settings a tune may have chosen. Untick anything you want to keep.</div>`
    : "";
  return `${head}${form}
    <div class="card">
      <h2>Starting values for ${esc(fmt(r.prop_in))}" props, ${r.cells}S ${esc(CHEM_NAMES[r.chemistry])}</h2>
      ${tuned}
      ${
        r.changes.length
          ? `${changesTable(r.changes, true)}
            <div class="actions"><button class="btn primary" data-action="writeTune" ${state.vehicleBusy ? "disabled" : ""}>Write to vehicle…</button></div>`
          : `<div class="banner pass">The vehicle already has these values.</div>`
      }
    </div>
    <div class="card"><h2>After the first hover</h2>${list(r.after)}</div>`;
}

function prearmView() {
  const head = `<h1>Pre-arm check</h1><p class="lead">Why won't it arm? ArduTune asks the flight controller to run its pre-arm checks, listens to what it says and explains each problem. Start a check and try to arm while it listens to catch the reason it refuses.</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-prearm"));
  const r = state.arming;
  const props = `<div class="banner warn"><b>Remove the propellers</b> before you try arming indoors or on the bench. If arming succeeds, the motors start spinning straight away.</div>`;
  const run = `${props}<div class="actions"><button class="btn primary" data-action="armingCheck" ${state.vehicleBusy ? "disabled" : ""}>${r ? "Check again" : "Run the check"}</button></div>`;
  if (!r) return head + (state.vehicleBusy ? busy(state.vehicleBusy) : run);
  const gps = r.gps.length
    ? r.gps
        .map(
          (g) =>
            `${esc(g.fix)}${g.satellites !== null ? `, ${g.satellites} sats` : ""}${g.hdop !== null && g.fix !== "no GPS" ? `, HDOP ${num(g.hdop, 2)}` : ""}${g.speed > 0.5 ? `, moving ${num(g.speed, 1)} m/s` : ""}`,
        )
        .join("; ")
    : "no data";
  const banner = r.armed
    ? `<div class="banner info">The vehicle is armed.</div>`
    : r.ready
      ? `<div class="banner pass">No pre-arm problems reported: it should arm. If it still refuses, run the check again and try arming while it listens.</div>`
      : `<div class="banner fail">It won't arm until the problems marked FAIL are fixed. Fix them in the order shown.</div>`;
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  return `${head}
    <div class="stats">
      ${stat("Flight mode", esc(r.mode ?? "unknown"))}
      ${stat("GPS", esc(gps))}
      ${stat("Ready to arm", r.armed ? chip("info", "armed") : r.ready ? chip("pass", "yes") : chip("fail", "no"))}
    </div>
    ${banner}
    ${state.vehicleBusy ? busy(state.vehicleBusy) : ""}
    ${r.problems
      .map(
        (p) => `<div class="card">
        <h2>${chip(kind(p.status), p.status)} <span class="muted">${esc(p.area)}:</span> ${esc(p.title)}</h2>
        ${p.messages.length ? `<div class="muted" style="margin-bottom:6px">Vehicle says: ${p.messages.map((m) => `<code>${esc(m)}</code>`).join(" ")}</div>` : ""}
        ${p.advice ? `<div class="advice"><b>What to do:</b> ${esc(p.advice)}</div>` : ""}
        ${
          p.changes?.length
            ? `<h2 style="margin-top:14px">Suggested changes</h2>${changesTable(p.changes, true)}
              <div class="actions">
                <button class="btn primary" data-action="write" data-source="prearm:${esc(p.area)}" data-title="${p.area === "GPS" ? "GPS off and landing failsafes" : `${esc(p.area.toLowerCase())} fixes`}" ${state.vehicleBusy ? "disabled" : ""}>Write to vehicle…</button>
                ${p.area === "GPS" ? `<button class="btn" data-action="askGpsSwitch" ${state.vehicleBusy ? "disabled" : ""}>Put GPS on a switch instead…</button>` : ""}
              </div>`
            : ""
        }
      </div>`,
      )
      .join("")}
    <div class="card"><h2>How to arm this vehicle</h2>${list(r.how_to_arm)}</div>
    ${r.messages.length ? `<div class="card"><h2>Everything the vehicle said</h2>${list(r.messages)}</div>` : ""}
    ${run}`;
}

/** Backups grouped by vehicle: the connected one first, then the others by their latest backup, untagged files last. */
function backupGroups(backups) {
  const groups = new Map();
  const here = state.vehicle?.uid;
  if (here && backups.some((b) => b.uid === here)) groups.set(here, []);
  for (const b of backups.filter((b) => b.uid)) {
    if (!groups.has(b.uid)) groups.set(b.uid, []);
    groups.get(b.uid).push(b);
  }
  const untagged = backups.filter((b) => !b.uid);
  return [...groups.entries()].map(([uid, list]) => ({ uid, list })).concat(untagged.length ? [{ uid: null, list: untagged }] : []);
}

function backupTable(list, untagged) {
  const v = state.vehicle;
  const busyNow = !!state.vehicleBusy;
  return `<table><tr><th>Saved (UTC)</th><th>Note</th><th class="num">Values</th><th></th></tr>
    ${list
      .map((b) => {
        const match = untagged && b.match ? `${chip(b.match.level === "same" ? "pass" : "info", b.match.level === "same" ? "this vehicle" : "probably this vehicle")} <span class="muted">${esc(b.match.why)}</span>` : "";
        return `<tr>
          <td style="white-space:nowrap">${b.saved ? esc(b.saved) : `<code>${esc(b.file_name)}</code>`}${untagged && b.system_id !== null && b.system_id !== undefined ? `<div class="muted">system ${b.system_id}</div>` : ""}</td>
          <td>${esc(b.reason ?? "")}</td>
          <td class="num">${b.params}</td>
          <td class="num" style="white-space:nowrap">
            ${match ? `<button class="btn" data-action="assignBackup" data-path="${esc(b.path)}" title="Mark it as a backup of ${esc(v?.label ?? "")}">Assign</button>` : ""}
            <button class="btn" data-action="restoreBackup" data-path="${esc(b.path)}" ${!v || busyNow ? "disabled" : ""}>Restore…</button>
            <button class="btn danger" data-action="askDeleteBackup" data-path="${esc(b.path)}">Delete</button></td></tr>
          ${match ? `<tr class="note"><td colspan="4">${match}</td></tr>` : ""}`;
      })
      .join("")}</table>`;
}

function paramsView() {
  const v = state.vehicle;
  const busyNow = !!state.vehicleBusy;
  const backups = state.backups;
  const groups = backups?.length
    ? backupGroups(backups)
        .map(({ uid, list }) => {
          if (!uid)
            return `<div class="card"><h2>Not tagged with a vehicle</h2>
              <p class="muted">Made before ArduTune recorded which vehicle a backup is from, or by another program.${v?.uid ? " Ones that look like the connected vehicle are marked; Assign files them under it." : " Connect a vehicle to see which of these look like it."}</p>
              ${backupTable(list, true)}</div>`;
          const b = list[0];
          const here = uid === v?.uid;
          const name = here ? v.label : b.vehicle;
          return `<div class="card"><h2>${esc(name)} ${here ? chip("pass", "connected") : ""}</h2>
            <p class="muted">${esc(b.board ?? "unknown board")} · ID …${esc(shortId(uid))} · ${list.length} backup${list.length === 1 ? "" : "s"}
              · <button class="link" data-action="askNameDrone" data-uid="${esc(uid)}" data-name="${esc(here ? (v.name ?? "") : b.vehicle)}">${here && !v.name ? "Name" : "Rename"}</button></p>
            ${here || !v ? "" : `<p class="muted">Not the connected vehicle: restoring one of these copies that vehicle's setup.</p>`}
            ${backupTable(list, false)}</div>`;
        })
        .join("")
    : backups
      ? `<div class="card"><h2>Backups</h2><div class="muted">No backups yet.</div></div>`
      : busy("Reading backups…");
  return `
    <h1>Backups</h1>
    <p class="lead">Back up all of a vehicle's parameters before you experiment, and put any of them back later. Each backup records which vehicle it came from, by its flight controller's chip ID. When writing changes you can also choose "Back up and write". Backups are kept in Documents/ArduTune/backups.</p>
    ${
      v
        ? `<div class="card"><h2>Back up ${esc(v.label ?? "now")}</h2>
          <div class="actions" style="margin-top:0">
            <input type="text" id="note" spellcheck="false" placeholder="Note (optional), e.g. before changing filters">
            <button class="btn primary" data-action="backupNow" ${busyNow ? "disabled" : ""}>Back up</button>
          </div>
          <div class="actions"><span class="hint">Reads every parameter from the vehicle again, so the backup matches it exactly.</span></div>
        </div>`
        : `<div class="banner info">Connect to a vehicle to back up or restore parameters. <button class="link" data-action="go" data-view="connection">Connect…</button></div>`
    }
    ${state.vehicleBusy ? busy(state.vehicleBusy) : ""}
    ${groups}
    <div class="actions"><button class="btn" data-action="pickParamFile" ${!v || busyNow ? "disabled" : ""}>Restore from another file…</button>
      <span class="hint">Restoring shows every difference first, and you choose which values to write.</span></div>`;
}

/** When a backup before writing is worth it, and how to make one. */
function backupAdvice(m, n) {
  const big = n >= 10 || m.source === "file";
  return big
    ? "<b>A backup is recommended</b> for a change this size: Back up and write saves every parameter first, so you can undo it from Backups."
    : "Back up and write saves every parameter first, so you can undo it from Backups. Worth doing before bigger changes; a backup from Backups works too.";
}

function modal() {
  const m = state.modal;
  if (!m) return "";
  let body;
  switch (m.stage) {
    case "connect":
      body = `<p>Connect to the vehicle first: the changes are checked against its current parameters before anything is written.</p>
        <div class="actions"><button class="btn primary" data-action="go" data-view="connection">Connect…</button><button class="btn" data-action="closeModal">Cancel</button></div>`;
      break;
    case "delete":
      body = `<p>This permanently removes ${m.id === null ? "every log" : "the log"} from the flight controller's SD card. It can't be undone; download anything you want to keep first.</p>
        ${m.id === null ? "" : `<p class="muted">Single logs are deleted as files over MAVLink FTP. The vehicle numbers logs from the oldest one, so the others may get new numbers.</p>`}
        ${m.newest ? `<div class="banner warn">This is the newest log. The flight controller keeps it open after disarming, and deleting an open file can corrupt the SD card, so ArduTune reboots the flight controller first, reconnects and then deletes it.</div>` : ""}
        ${state.vehicle?.armed ? `<div class="banner fail">The vehicle is armed. Disarm it first.</div>` : ""}
        <div class="actions"><button class="btn destroy" data-action="confirmDelete" ${state.vehicle?.armed ? "disabled" : ""}>${m.id === null ? "Erase all" : m.newest ? "Reboot and delete" : "Delete"}</button>
        <button class="btn" data-action="closeModal">Cancel</button></div>`;
      break;
    case "fw-loading":
      body = busy("Checking the firmware…");
      break;
    case "fw-confirm": {
      const p = m.prep;
      const cur = state.fw?.version;
      const target = m.release?.version;
      const direction = target && cur ? (m.release.newer ? "upgrade" : target === cur ? "reinstall" : "downgrade") : null;
      body = `
        <table>
          <tr><td>Firmware</td><td><b>${esc(target ?? p.label)}</b>${p.git_identity ? ` <span class="muted">(${esc(p.git_identity)})</span>` : ""}</td></tr>
          <tr><td>Installed now</td><td>${esc(cur ?? "unknown")}</td></tr>
          <tr><td>Board</td><td>${p.matches_board ? chip("pass", "matches") : chip("warn", "not checked")} ${esc(p.board_name ?? "")} · board ID ${p.board_id}</td></tr>
          <tr><td>Size</td><td>${num(p.size / 1e6, 2)} MB</td></tr>
        </table>
        ${direction === "downgrade" ? `<div class="banner warn">This is older than what's installed. Downgrading can reset or rename parameters; check them afterwards.</div>` : ""}
        ${direction === "upgrade" && cur && target && cur.split(".").slice(0, 2).join(".") !== target.split(".").slice(0, 2).join(".") ? `<div class="banner info">A new major version: read the release notes, as some parameters may be renamed or have new defaults.</div>` : ""}
        <div class="banner warn"><b>Before you start:</b> props off, keep the USB cable connected, don't power off until it says done (about a minute). The flight controller restarts twice.</div>
        <label class="port"><input type="checkbox" id="fwbackup" ${m.backup ? "checked" : ""}> <span><b>Back up parameters first</b> <span class="muted">(recommended: a new firmware can change parameters)</span></span></label>
        <div class="actions">
          <button class="btn destroy" data-action="flashFirmware" ${state.vehicle?.armed ? "disabled" : ""}>Flash firmware</button>
          <button class="btn" data-action="closeModal">Cancel</button>
        </div>`;
      break;
    }
    case "fw-flashing":
      body = busy("Flashing: keep USB connected and don't power off…");
      break;
    case "fw-done": {
      const r = m.result;
      body = `
        <div class="banner pass">Firmware written and verified${r.version ? `: now running <b>${esc(r.version)}</b>` : ""}.</div>
        ${r.backup ? `<p>Previous parameters saved to <code>${esc(r.backup)}</code>.</p>` : ""}
        ${
          !r.reconnected
            ? `<div class="banner warn">ArduTune couldn't reconnect. Unplug and replug USB, then connect again and check the parameters.</div>`
            : r.changed.length
              ? `<p><b>${r.changed.length} parameter${r.changed.length > 1 ? "s" : ""} changed</b> with the new firmware:</p>
                 <div class="scroll"><table class="changes"><tr><th>Parameter</th><th class="num">Before</th><th></th><th class="num">After</th></tr>${r.changed
                   .map((c) => `<tr><td class="mono">${esc(c.name)}</td><td class="num">${c.before === null ? "new" : fmt(c.before)}</td><td class="arrow">→</td><td class="num">${c.after === null ? "removed" : fmt(c.after)}</td></tr>`)
                   .join("")}</table></div>
                 <p class="muted">Restore any of them from Backups if needed.</p>`
              : `<p>All parameters are unchanged.</p>`
        }
        <div class="actions"><button class="btn primary" data-action="closeModal">Done</button></div>`;
      break;
    }
    case "fw-failed":
      body = `<div class="banner fail">${esc(m.error)}</div>
        <p>If the flight controller doesn't start, it is waiting in its bootloader: keep USB connected and flash again. If nothing responds at all, hold the board's BOOT button while plugging in USB and flash it with DFU (STM32CubeProgrammer, or ArduPilot's firmware with bootloader).</p>
        <div class="actions"><button class="btn" data-action="go" data-view="connection">Connection</button><button class="btn" data-action="closeModal">Close</button></div>`;
      break;
    case "deleteBackup":
      body = `<p>The backup file is deleted from this computer. This can't be undone.</p>
        <div class="actions"><button class="btn destroy" data-action="confirmDeleteBackup">Delete</button>
        <button class="btn" data-action="closeModal">Cancel</button></div>`;
      break;
    case "planning":
      body = busy("Comparing with the vehicle's parameters…");
      break;
    case "switchLearn":
    case "switchListening": {
      const listening = m.stage === "switchListening";
      body = `<p>A switch on your transmitter will turn the GPS off (switch high) or on (low), so you can choose before each flight. ArduPilot's switch function for this is "GPS Disable" (RCn_OPTION = 65).</p>
        <ul class="plain">
          <li>Turn the transmitter on, and connect the battery if the receiver only gets power from it.</li>
          <li>Pick a free two-position switch: not the arm switch or the flight mode switch.</li>
          <li>Click Start, then flip that switch from one end to the other a few times within 6 seconds.</li>
        </ul>
        <p class="muted">With GPS spoofed, put the switch on GPS off before powering up: a false position seen at start-up stays until the next reboot. With the GPS off, fly Stabilize or AltHold only.</p>
        ${m.error ? `<div class="banner warn">${esc(m.error)}</div>` : ""}
        ${listening ? busy("Flip the switch now…") : ""}
        <div class="actions">
          <button class="btn primary" data-action="detectSwitch" ${listening ? "disabled" : ""}>${m.error ? "Try again" : "Start"}</button>
          <button class="btn" data-action="closeModal" ${listening ? "disabled" : ""}>Cancel</button>
        </div>`;
      break;
    }
    case "rcAssign":
    case "rcListening": {
      const listening = m.stage === "rcListening";
      const opts = state.rc.choices?.options ?? [];
      const q = (m.query ?? "").toLowerCase();
      const common = [153, 65, 31, 4, 17, 41];
      const list = (q ? opts.filter(([v, n]) => n.toLowerCase().includes(q) || String(v) === q) : opts.filter(([v]) => common.includes(v))).slice(0, 30);
      const free = (state.rc.status?.view.channels ?? []).filter((c) => c.kind === "free" && c.ch > 4);
      body = !m.option
        ? `<p>Which function?</p>
          <input type="text" id="rcq" value="${esc(m.query ?? "")}" placeholder="Search, e.g. RTL, AutoTune, camera, arm" spellcheck="false" autocomplete="off" autofocus style="width:100%">
          <p class="muted">${q ? `${list.length} match${list.length === 1 ? "" : "es"}` : "Common functions; search for any of ArduPilot's switch functions."}</p>
          <div class="optlist">${list.map(([val, name]) => `<button class="opt" data-action="rcPick" data-value="${val}" data-name="${esc(name)}">${esc(name)} <span class="muted">${val}</span></button>`).join("")}</div>
          <div class="actions"><button class="btn" data-action="closeModal">Cancel</button></div>`
        : `<p><b>${esc(m.option[1])}</b> (RC${m.ch ?? "n"}_OPTION = ${m.option[0]}) <button class="link" data-action="rcUnpick">change</button></p>
          ${
            m.ch
              ? `<p>On channel ${m.ch}.</p><div class="actions"><button class="btn primary" data-action="rcAssignChannel" data-ch="${m.ch}">Continue…</button><button class="btn" data-action="closeModal">Cancel</button></div>`
              : `<p>Flip the switch you want to use from one end to the other a few times within 6 seconds after clicking Start. ArduTune finds its channel, and refuses sticks, the flight mode channel and channels that already do something.</p>
                ${m.error ? `<div class="banner warn">${esc(m.error)}</div>` : ""}
                ${listening ? busy("Flip the switch now…") : ""}
                <div class="actions">
                  <button class="btn primary" data-action="detectRcSwitch" ${listening ? "disabled" : ""}>${m.error ? "Try again" : "Start"}</button>
                  ${free.length ? `<span class="muted">or pick</span> <select id="rcch">${free.map((c) => `<option value="${c.ch}">channel ${c.ch}${c.value ? "" : " (no signal)"}</option>`).join("")}</select> <button class="btn" data-action="rcAssignChannel" ${listening ? "disabled" : ""}>Use it</button>` : ""}
                  <button class="btn" data-action="closeModal" ${listening ? "disabled" : ""}>Cancel</button>
                </div>`
          }
          <p class="muted">Most functions act when the switch goes high (above 1800 µs); some use three positions. Check the function in ArduPilot's documentation before flying.</p>`;
      break;
    }
    case "portEdit": {
      const v = state.serial.view;
      const port = v?.ports.find((x) => x.n === m.n);
      if (!m.custom) {
        body = `<p class="muted">Currently: ${esc(port?.protocol_name ?? "–")}${port && port.protocol !== -1 ? ` at ${esc(port.baud_name ?? "")}` : ""}.</p>
          <div class="optlist setups">${(v?.setups ?? [])
            .map((s) => `<button class="opt ${port?.setup === s.id ? "current" : ""}" data-action="portSetup" data-n="${m.n}" data-setup="${s.id}"><span><b>${esc(s.name)}</b><br><span class="muted">${esc(s.detail)}</span></span>${port?.setup === s.id ? chip("pass", "now") : ""}</button>`)
            .join("")}</div>
          <div class="actions"><button class="link" data-action="portCustom">Something else…</button><button class="btn" data-action="closeModal">Cancel</button></div>`;
      } else {
        const sel = (field, list, value) => `<select data-pfield="${field}">${list.map(([x, n]) => `<option value="${x}" ${x === value ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
        body = `<div class="form">
            <label>Protocol</label><div>${sel("protocol", [[-1, "Nothing"], ...(v?.protocols ?? []).filter(([x]) => x !== -1)], m.protocol)}</div>
            <label>Baud</label><div>${sel("baud", v?.bauds ?? [], m.baud)}</div>
            <label>Wiring</label><div class="ticksrow">${(v?.option_bits ?? []).map(([b, n]) => `<label class="tick"><input type="checkbox" data-pbit="${b}" ${(m.options & (1 << b)) !== 0 ? "checked" : ""}> ${esc(n)}</label>`).join("")}</div>
          </div>
          <p class="muted">InvertRX/TX for receivers that need it (SBUS on some boards), HalfDuplex for one-wire devices, SwapTXRX on F7/H7 boards when TX and RX are wired the wrong way round.</p>
          <div class="actions"><button class="btn primary" data-action="portWriteCustom">Continue…</button><button class="btn" data-action="closeModal">Cancel</button></div>`;
      }
      break;
    }
    case "portPick": {
      const v = state.serial.view;
      const free = (v?.ports ?? []).filter((x) => !x.usb);
      body = `<p>Pick the port from the board's wiring diagram. Ports that already do something are marked; choosing one replaces what it does.</p>
        <div class="actions"><select id="portn">${free.map((x) => `<option value="${x.n}" ${x.protocol === -1 ? "" : ""}>SERIAL${x.n}${x.hw ? ` (${esc(x.hw)})` : ""} — ${x.protocol === -1 ? "free" : esc(x.protocol_name)}</option>`).join("")}</select>
        <button class="btn primary" data-action="portSetup" data-setup="${m.setup}">Continue…</button><button class="btn" data-action="closeModal">Cancel</button></div>`;
      break;
    }
    case "rcSplit": {
      const opts = state.rc.choices?.options ?? [];
      const free = (state.rc.status?.view.channels ?? []).filter((c) => c.kind === "free" && c.ch > 4);
      const fsel = (field) =>
        `<select data-mfield="${field}"><option value="">Choose a function…</option>${opts.map(([v, n]) => `<option value="${v}" ${String(v) === String(m[field]) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
      const csel = (field) => `<select data-mfield="${field}">${free.map((c) => `<option value="${c.ch}" ${String(c.ch) === String(m[field]) ? "selected" : ""}>channel ${c.ch}</option>`).join("")}</select>`;
      const chans = state.rc.status?.view.channels ?? [];
      const val = (ch) => chans[Number(ch) - 1]?.value ?? null;
      const tick = (k, label) => `<li class="${m.checked[k] ? "ok" : ""}">${m.checked[k] ? "✓" : "○"} ${label}</li>`;
      const sw = esc(m.sw || "SA");
      const done = m.checked.up && m.checked.mid && m.checked.down;
      const ready = m.up && m.down && m.a && m.b && m.a !== m.b;
      body = `<p>ArduPilot gives each channel one function. To get a different function at each end of a 3-position switch, the transmitter turns the switch into two channels: one goes high with the switch up, the other with it down. The middle leaves both off.</p>
        <div class="form">
          <label>Switch up</label><div>${fsel("up")} on ${csel("a")}</div>
          <label>Switch down</label><div>${fsel("down")} on ${csel("b")}</div>
          <label>Transmitter switch</label><div><input type="text" data-mfield="sw" value="${sw}" maxlength="4" style="width:70px" spellcheck="false"> <span class="muted">its name on the radio, e.g. SA, SB, SC</span></div>
        </div>
        ${m.a === m.b && m.a ? `<div class="banner warn">Choose two different channels.</div>` : ""}
        <h3>1. On the transmitter (EdgeTX or OpenTX), model's MIXES page</h3>
        <ol class="recipe">
          <li><b>CH${esc(m.a)}</b>: Source <b>MAX</b>, Weight <b>−100</b>. Add a second line: Source <b>MAX</b>, Weight <b>+100</b>, Switch <b>${sw}↑</b>, Multiplex <b>REPLACE</b>.</li>
          <li><b>CH${esc(m.b)}</b>: the same, with Switch <b>${sw}↓</b>.</li>
        </ol>
        <p class="muted">With ExpressLRS, use channels 6–12: channels 13–16 are only sent in a 16-channel switch mode.</p>
        <h3>2. Check it: move the switch through all three positions</h3>
        <ul class="ticks">${tick("up", `Up: CH${esc(m.a)} high, CH${esc(m.b)} low`)}${tick("mid", "Middle: both low")}${tick("down", `Down: CH${esc(m.b)} high, CH${esc(m.a)} low`)}</ul>
        <p class="muted mono">CH${esc(m.a)} ${val(m.a) ?? "–"} µs · CH${esc(m.b)} ${val(m.b) ?? "–"} µs</p>
        ${m.error ? `<div class="banner warn">${esc(m.error)}</div>` : ""}
        <div class="actions">
          <button class="btn primary" data-action="writeSplit" ${ready && done ? "" : "disabled"}>Write both functions…</button>
          ${ready && !done ? `<button class="link" data-action="writeSplit">Write without checking</button>` : ""}
          <button class="btn" data-action="closeModal">Cancel</button>
        </div>`;
      break;
    }
    case "rcKnob":
    case "rcKnobListening": {
      const listening = m.stage === "rcKnobListening";
      const choices = state.rc.choices;
      const name = (v) => choices?.options.find(([o]) => o === v)?.[1] ?? `option ${v}`;
      const funcs = (choices?.knob_options ?? [219]).map((v) => [v, v === 219 ? "Tune a gain in flight (Transmitter Tuning)" : `Camera ${name(v)}`]);
      const free = (state.rc.status?.view.channels ?? []).filter((c) => c.kind === "free" && c.ch > 4);
      const r = knobRange(m.tune);
      const valid = m.func !== "219" || (Number(m.min) < Number(m.max) && m.min !== "" && m.max !== "");
      body = `<div class="form">
          <label>The knob</label><div>${
            m.ch
              ? `channel ${m.ch} <button class="link" data-action="rcKnob">change</button>`
              : `<button class="btn" data-action="detectKnob" ${listening ? "disabled" : ""}>Find it</button> <span class="muted">turn it end to end within 6 s</span>${free.length ? ` <span class="muted">or</span> <select id="rcknobch">${free.map((c) => `<option value="${c.ch}">channel ${c.ch}</option>`).join("")}</select> <button class="btn" data-action="rcKnobChannel" ${listening ? "disabled" : ""}>Use it</button>` : ""}`
          }</div>
          <label>Does</label><div><select data-mfield="func">${funcs.map(([v, n]) => `<option value="${v}" ${String(v) === m.func ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
          ${
            m.func === "219"
              ? `<label>Tunes</label><div><select data-mfield="tune">${(choices?.tune ?? []).map(([v, n]) => `<option value="${v}" ${String(v) === m.tune ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>${r.target ? ` <span class="muted mono">${esc(r.target)} = ${fmt(r.now)}</span>` : ""}</div>
                <label>Knob down</label><div><input type="number" step="any" data-mfield="min" value="${esc(m.min)}" style="width:110px"></div>
                <label>Knob up</label><div><input type="number" step="any" data-mfield="max" value="${esc(m.max)}" style="width:110px"></div>`
              : ""
          }
        </div>
        ${listening ? busy("Turn the knob now…") : ""}
        ${m.error ? `<div class="banner warn">${esc(m.error)}</div>` : ""}
        ${
          m.func === "219"
            ? `<p class="muted">In flight the knob sets the gain anywhere between these two values, so start with a narrow range around the current value. After landing, read the value it was at on the Parameters page, then remove the knob.</p>`
            : `<p class="muted">The knob points the camera mount on that axis. The mount needs to be set up first (MNT1_TYPE).</p>`
        }
        <div class="actions">
          <button class="btn primary" data-action="writeKnob" ${m.ch && valid && !listening ? "" : "disabled"}>Continue…</button>
          <button class="btn" data-action="closeModal" ${listening ? "disabled" : ""}>Cancel</button>
        </div>`;
      break;
    }
    case "rcCalStart":
      body = `<p>ArduTune records the lowest and highest value of every channel while you move the sticks and switches, then the centre of each stick.</p>
        <ul class="plain"><li>Remove the propellers or disconnect the motors' battery: nothing arms, but be safe.</li><li>Turn the transmitter on and set its trims to centre.</li></ul>
        <div class="actions"><button class="btn primary" data-action="rcCalMove">Start</button><button class="btn" data-action="closeModal">Cancel</button></div>`;
      break;
    case "rcCalMove": {
      const chans = state.rc.status?.view.channels ?? [];
      const rows = chans
        .filter((c) => c.value || m.captured[c.ch])
        .map((c) => `<div class="rcrow"><div class="rcch">CH ${c.ch}</div>${rcBar(c, m.captured[c.ch])}<div class="rcval">${m.captured[c.ch] ? `${m.captured[c.ch][0]}–${m.captured[c.ch][1]}` : "–"}</div></div>`)
        .join("");
      body = `<p>Move <b>every stick to all its ends</b> (full circles) and flip every switch to both ends, a few times. The shaded bar is the range recorded so far.</p>
        <div class="rcrows">${rows}</div>
        <div class="actions"><button class="btn primary" data-action="rcCalCentre">Next: centre the sticks</button><button class="btn" data-action="closeModal">Cancel</button></div>`;
      break;
    }
    case "rcCalCentre":
      body = `<p>Now <b>centre the roll, pitch and yaw sticks and put the throttle all the way down</b>, then click Done. ArduTune shows the new end points and centres for review before writing them.</p>
        <div class="actions"><button class="btn primary" data-action="finishRcCalibration">Done</button><button class="btn" data-action="closeModal">Cancel</button></div>`;
      break;
    case "nameDrone":
      body = `<p class="muted">Backups made on this flight controller are listed under this name.</p>
        <div class="actions" style="margin-top:0">
          <input type="text" id="droneName" value="${esc(m.name)}" spellcheck="false" maxlength="40" autofocus>
          <button class="btn primary" data-action="saveDroneName" data-uid="${esc(m.uid)}">Save</button>
          <button class="btn" data-action="closeModal">Cancel</button>
        </div>`;
      break;
    case "confirm": {
      const p = m.plan;
      const why = p.rows.some((r) => r.reason);
      const n = m.selected.size;
      const all = n === p.rows.length;
      body = `
        ${p.armed ? `<div class="banner fail">The vehicle is armed. Disarm it to write parameters.</div>` : ""}
        ${p.warning ? `<div class="banner warn"><b>Another vehicle's backup.</b> ${esc(p.warning)}</div>` : ""}
        ${
          p.rows.length
            ? `<div class="scroll"><table><tr><th><input type="checkbox" id="selectAll" ${all ? "checked" : ""} title="Select all"></th><th>Parameter</th><th class="num">On vehicle</th><th></th><th class="num">Proposed</th>${why ? "<th>Why</th>" : ""}</tr>
            ${p.rows
              .map(
                (r) =>
                  `<tr><td><input type="checkbox" data-name="${esc(r.name)}" ${m.selected.has(r.name) ? "checked" : ""}></td><td class="mono">${esc(r.name)}</td><td class="num">${fmt(r.current)}</td><td class="arrow">→</td><td class="num new">${fmt(r.value)}</td>${why ? `<td>${esc(r.reason ?? "")}</td>` : ""}</tr>`,
              )
              .join("")}</table></div>`
            : `<div class="banner pass">Nothing to change: the vehicle already has these values.</div>`
        }
        ${p.unchanged.length ? `<p class="muted">${p.unchanged.length > 12 ? `${p.unchanged.length} values already match.` : `Already set: ${p.unchanged.map(esc).join(", ")}`}</p>` : ""}
        ${p.skipped?.length ? `<p class="muted">Left out ${p.skipped.length} value${p.skipped.length > 1 ? "s" : ""} the firmware manages itself (statistics, versions, sensor IDs).</p>` : ""}
        ${p.unknown.length ? `<div class="banner warn">The vehicle has no parameter ${p.unknown.map(esc).join(", ")}; skipped.</div>` : ""}
        <div class="actions">
          ${
            p.rows.length
              ? `<button class="btn primary" data-action="confirmWrite" ${p.armed || !n ? "disabled" : ""}>Write ${n} parameter${n === 1 ? "" : "s"}</button>
                 ${WEB ? "" : `<button class="btn" data-action="backupAndWrite" ${p.armed || !n ? "disabled" : ""}>Back up and write</button>`}`
              : ""
          }
          <button class="btn" data-action="closeModal">${p.rows.length ? "Cancel" : "Close"}</button>
        </div>
        ${p.rows.length && !WEB ? `<p class="muted" style="margin-bottom:0">${backupAdvice(m, n)}</p>` : ""}
        ${p.rows.length && WEB ? `<p class="muted" style="margin-bottom:0">The web version can't make backups yet: use the desktop app or your ground station to save the parameters first if you want to be able to undo this.</p>` : ""}`;
      break;
    }
    case "writing":
      body = busy(m.backup ? "Backing up, writing and verifying…" : "Writing and verifying…");
      break;
    case "done": {
      const r = m.result;
      const ok = r.results.filter((x) => !x.error).length;
      body = `
        ${r.backup ? `<p>Previous parameters saved to <code>${esc(r.backup)}</code>.</p>` : ""}
        <table>${r.results
          .map((x) => `<tr><td>${x.error ? chip("fail", "failed") : chip("pass", "ok")}</td><td class="mono">${esc(x.name)}</td><td>${x.error ? esc(x.error) : fmt(x.value)}</td></tr>`)
          .join("")}</table>
        ${(() => {
          const later = r.results.filter((x) => !x.error && x.reboot).map((x) => x.name);
          if (!later.length) return `<p><b>${ok} of ${r.results.length}</b> written and verified; they take effect now.</p><div class="actions"><button class="btn primary" data-action="closeModal">Close</button></div>`;
          const which = later.length > 4 ? `${later.length} of them` : later.join(", ");
          return `<p><b>${ok} of ${r.results.length}</b> written and verified. ${esc(which)} take${later.length === 1 && later.length <= 4 ? "s" : ""} effect after a reboot.</p>
            <div class="actions">${
              state.wizard.open
                ? `<button class="btn primary" data-action="wizardRebootLater">Reboot at the end of this step</button><button class="btn" data-action="reboot">Reboot now</button>`
                : `<button class="btn primary" data-action="reboot">Reboot now</button><button class="btn" data-action="closeModal">Later</button>`
            }</div>`;
        })()}`;
      break;
    }
  }
  const writing = ["planning", "confirm", "writing", "done"].includes(m.stage) && m.source !== undefined;
  const title = writing ? `${m.source === "file" ? "Restore" : "Write"} ${m.title}` : m.title;
  return `<div class="modal-back"><div class="modal"><h2>${esc(title)}</h2>${body}</div></div>`;
}

function content() {
  if (state.view !== "overview" && LOG_VIEWS.some(([id]) => id === state.view) && !state.log) return welcome();
  switch (state.view) {
    case "overview":
      return state.log || state.loadingLog ? overview() : welcome();
    case "diagnose":
      return analysisView("diagnose", diagnoseView);
    case "noise":
      return analysisView("noise", noiseView);
    case "filters":
      return analysisView("filters", filtersView);
    case "pid":
      return analysisView("pid", pidView);
    case "connection":
      return connectionView();
    case "vlogs":
      return vehicleLogsView();
    case "params":
      return paramsView();
    case "prearm":
      return prearmView();
    case "setup":
      return setupView();
    case "tune":
      return tuneView();
    case "build":
      return buildView();
    case "compare":
      return compareView();
    case "accel":
      return accelView();
    case "battery":
      return batteryView();
    case "rc":
      return rcView();
    case "gps":
      return compassGpsView();
    case "ports":
      return portsView();
    case "config":
      return configView();
    case "assistant":
      return assistantView();
    case "autotune":
      return autotuneView();
    case "history":
      return historyView();
    case "motors":
      return motorsView();
    case "compass":
      return compassGpsView();
    case "firmware":
      return firmwareView();
    case "allparams":
      return allParamsView();
    default:
      return welcome();
  }
}

const root = document.getElementById("app");
root.innerHTML = `<header></header><nav></nav><main></main><div id="overlay"></div>`;
const regions = Object.fromEntries(["header", "nav", "main", "#overlay"].map((sel) => [sel, root.querySelector(sel)]));
const shown = {};

/** Replaces a region only when its HTML changed: plots are large, and this keeps scroll position. */
function put(sel, html) {
  if (shown[sel] === html) return;
  const sameView = sel === "main" && shown.view === state.view;
  const focused = document.activeElement;
  const keep = focused?.id && regions[sel].contains(focused) ? { id: focused.id, start: focused.selectionStart, end: focused.selectionEnd } : null;
  const scroll = regions[sel].scrollTop;
  shown[sel] = html;
  regions[sel].innerHTML = html;
  if (sel === "main") {
    regions.main.scrollTop = sameView ? scroll : 0;
    shown.view = state.view;
  }
  if (keep) {
    const el = document.getElementById(keep.id);
    el?.focus();
    if (el && keep.start !== null && el.setSelectionRange) el.setSelectionRange(keep.start, keep.end);
  }
}

/** Glides gimbal dots from where they were drawn last to where they are now. */
const dotsAt = {};
function animateDots() {
  for (const el of document.querySelectorAll("[data-anim]")) {
    const id = el.dataset.anim;
    const to = [el.style.left, el.style.top];
    const from = dotsAt[id];
    dotsAt[id] = to;
    if (!from || (from[0] === to[0] && from[1] === to[1]) || el.dataset.placed) continue;
    el.dataset.placed = "1";
    el.style.transition = "none";
    [el.style.left, el.style.top] = from;
    void el.offsetWidth;
    el.style.transition = "";
    [el.style.left, el.style.top] = to;
  }
}

function render() {
  const toastMsg = state.toast;
  put("header", header());
  put("nav", nav());
  put("main", state.wizard.open ? wizardView() : content());
  animateDots();
  put(
    "#overlay",
    modal() + (toastMsg ? `<div class="toast" data-action="closeToast" style="${toastMsg.kind === "info" ? "background:var(--info-bg);color:var(--info)" : ""}">${esc(toastMsg.text)}</div>` : ""),
  );
}

// The web app opens dropped files through this.
if (WEB) window.ardutuneOpenLog = openLog;

await loadCatalogs();
document.documentElement.lang = LANG;
render();
