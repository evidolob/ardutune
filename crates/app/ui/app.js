// ArduTune desktop frontend. Plain ES module, no build step: the Rust side
// (crates/app/src) does the work; this file only renders and calls commands.

const tauri = window.__TAURI__;
const invoke = (cmd, args = {}) => tauri.core.invoke(cmd, args);
/** The web app (`crates/web`): log analysis, and the vehicle over Web Serial. */
const WEB = !!window.ARDUTUNE_WEB;
/** Pages the web app can't offer yet: they need the computer's files or firmware downloads. */
const WEB_DESKTOP_ONLY = new Set(["firmware", "compare", "params", "assistant"]);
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
      CATALOGS[lang] = parseFtl(await fetch(new URL(`locales/${lang}.ftl`, import.meta.url)).then((r) => r.text()));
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
  Object.assign(state, { analyses: {}, setup: null, arming: null, battery: null });
  state.config = { ...state.config, view: null };
  state.pids = { ...state.pids, view: null };
  state.motors = { ...state.motors, layout: null, verdict: null };
  go(state.view, state.wizard.open);
}

/** Views that analyse the open log. */
const LOG_VIEWS = ["overview", "noise", "filters", "pid", "diagnose"];
/** Everything under the Logs tab: the flights, then the open log's analyses. */
const LOGS_HOME = ["history", "compare"];
const inLogs = (view) => LOG_VIEWS.includes(view) || LOGS_HOME.includes(view);
/** Tabs in the sidebar without and with a vehicle; a rule goes where "-" stands. Labels are "nav-<id>" in the catalogs.
 *  Connected, they start in setup order: firmware first (an update can rename parameters), the build every step reads,
 *  hardware with one reboot, motor test, radio, sensors, battery and failsafes, the initial tune, then the pre-arm check. */
const TABS_OFFLINE = ["connection", "firmware", "-", "logs", "params", "assistant"];
const TABS_CONNECTED = ["setup", "status", "firmware", "build", "config", "ports", "motors", "rc", "accel", "compass", "battery", "tune", "prearm", "-", "pids", "autotune", "osd", "allparams", "logs", "params", "assistant"];
const TAB_ICONS = {
  status: "M3 12h4l3-8 4 16 3-8h4",
  pids: "M3 19h4c4 0 3-13 6-13 2 0 2 4 4 4h4M3 10h4M17 16h4",
  connection: "M9 7V3M15 7V3M7 7h10v5a5 5 0 0 1-10 0zM12 17v4",
  setup: "M4 6l1.5 1.5L8 5M4 12.5l1.5 1.5L8 11.5M4 19l1.5 1.5L8 18M12 6h8M12 13h8M12 20h8",
  firmware: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
  build: "M5 4h14v16H5zM9 9h6M9 13h6M9 17h3",
  config: "M6 6l12 12M18 6L6 18M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  ports: "M8 3v6M16 3v6M5 9h14v3a7 7 0 0 1-14 0zM12 19v3",
  motors: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 9C9 3 5 4 5 7s4 3 7 2M12 15c3 6 7 5 7 2s-4-3-7-2",
  rc: "M5 10h14v10H5zM8 10L6 3M9 15h.01M15 15h.01",
  accel: "M12 3v18M3 12h18M9 6l3-3 3 3M18 9l3 3-3 3",
  compass: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15 9l-2 4-4 2 2-4z",
  battery: "M3 8h16v8H3zM22 11v2M7 11v2M11 11v2",
  tune: "M5 4v16M12 4v16M19 4v16M3 9h4M10 15h4M17 7h4",
  prearm: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4",
  autotune: "M4 20L14 10M14 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM19 14v4M17 16h4",
  osd: "M3 5h18v12H3zM8 21h8M6 8h4M15 8h3M6 14h3M14 14h4M10 11h4",
  allparams: "M4 6h16M4 12h16M4 18h10",
  logs: "M4 4v16h16M7 15l4-5 3 3 5-7",
  params: "M4 8h16v12H4zM8 8V4h8v4M12 11v6M10 15l2 2 2-2",
  assistant: "M4 5h16v11H11l-5 4v-4H4zM8 10h8",
};
const svgIcon = (d, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const navLabel = (id) => t(`nav-${id}`);
/** The sidebar's shorter name of a page, where it has one. */
const TAB_NAMES = new Set(["build", "tune", "config", "ports", "motors", "battery", "prearm"]);
const tabLabel = (id) => (TAB_NAMES.has(id) ? t(`tab-${id}`) : navLabel(id));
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
  pids: { view: null, staged: {} }, // rate gains and filters; staged: setting edits
  osd: { view: null, staged: {}, screen: 1, sel: null }, // OSD page; staged: positions, items and settings; sel: the item chosen
  config: { view: null, staged: {} }, // frame and hardware page; staged: setting edits
  serial: { view: null, polling: false }, // serial ports page (state.ports is the connection list)
  gps: { page: null, polling: false, staged: {} }, // GPS page; staged: setting edits
  rc: { status: null, choices: null, polling: false, showAll: false, modes: {}, seen: {}, check: null, stickMode: Number(safeGet("ardutune.stickMode")) === 1 ? 1 : 2 },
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
  rebooting: false, // from the reboot until the parameters are read again
  modal: null,
  toast: null,
  navWide: safeGet("ardutune.nav") !== "icons", // the sidebar with names, or icons only
  theme: ["light", "dark"].includes(safeGet("ardutune.theme")) ? safeGet("ardutune.theme") : "system",
  help: false, // the page's explanation is open
  logsView: null, // where the Logs tab goes back to
  proposed: {}, // suggested changes waiting in the save bar: group → { source, view, title, values, reasons, reboot }
  showChecks: false, // the recording checks on a flight's Summary
  lastUid: null, // the drone last connected: unsaved edits survive a lost link to it
  version: null, // ArduTune's own
};

// ---------- helpers ----------

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Parameter values as ArduPilot shows them: f32 noise trimmed. */
const fmt = (v) => (v === null || v === undefined ? "–" : String(Number(Number(v).toPrecision(6))));
/** A measured number for reading: a decimal comma in Ukrainian. (Parameter values, `fmt`, keep the point.) */
const num = (v, digits = 0) => (v === null || v === undefined ? "–" : LANG === "uk" ? Number(v).toFixed(digits).replace(".", ",") : Number(v).toFixed(digits));
const ms = (v) => (v === null || v === undefined ? "–" : t("unit-ms-value", { v: num(v) }));
const chip = (kind, text = null) => `<span class="chip ${esc(kind)}">${esc(text ?? t(`status-${kind}`))}</span>`;
const list = (items) => (items?.length ? `<ul class="plain">${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "");
const stat = (label, value, sub = "") =>
  `<div class="stat"><div class="label">${esc(label)}</div><div class="value">${value}</div>${sub ? `<div class="sub">${sub}</div>` : ""}</div>`;
const busy = (text) => `<div class="busy"><div class="spinner"></div>${esc(text)}</div>`;

function set(patch) {
  Object.assign(state, patch);
  render();
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // No storage: it lasts until the app closes.
  }
}

/** Light or dark on the page, unless the system decides (style.css follows it by itself). */
function applyTheme() {
  if (state.theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = state.theme;
}

/** What the backends say when the drone's port is gone. */
const LOST = "connection to the vehicle was lost";

/** The link dropped (cable unplugged): back to "not connected". Unsaved edits stay for the same drone. */
function lostVehicle() {
  const n = state.vehicle ? new Set(pendingEdits().map((e) => e.name)).size : 0;
  const keep = !state.modal || state.modal.stage === "done" || state.modal.stage.startsWith("fw-");
  set({ vehicle: null, vehicleLogs: null, ...(keep ? {} : { modal: null }) });
  toast(n ? `${t("lost-link")} ${t("lost-link-edits", { n })}` : t("lost-link"));
}

/** What the app did or ran into, for the message strip. */
const appLog = [];
function say(text, severity) {
  appLog.push({ at: new Date(), severity, text: String(text) });
  if (appLog.length > 100) appLog.shift();
}

function toast(text, kind = "error") {
  if (kind === "error" && state.vehicle && String(text).includes(LOST)) return lostVehicle();
  say(text, kind === "error" ? 3 : 6);
  set({ toast: { text: String(text), kind } });
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => set({ toast: null }), kind === "error" ? 9000 : 5000);
}

// ---------- actions ----------

async function openLog(path, view = "overview") {
  if (state.log?.path === path) {
    state.log = { ...state.log, auto: false };
    return go(view);
  }
  set({ loadingLog: path.split(/[\\/]/).pop(), view, logsView: "overview", help: false });
  try {
    // The log opened last is the one that gets analysed.
    await autoOpening;
    const log = await invoke("open_log", { path });
    set({ log, analyses: {}, loadingLog: null, showChecks: false });
    if (view === "pids") await analyse("pid");
    analyseAll();
  } catch (e) {
    set({ loadingLog: null });
    if (!state.log && view === "overview") go("history");
    toast(e);
  }
}

/** Opening this drone's newest flight for the PIDs page, while it runs. */
let autoOpening = null;

/** The PIDs page shows the newest flight at once, unless another log was opened by hand. */
function showNewestFlight() {
  if (WEB || autoOpening || state.loadingLog || state.view !== "pids" || !state.vehicle) return;
  const f = pidsFlight();
  if (!f || f.open || (state.log && !state.log.auto) || state.pids.failed?.path === f.path) return;
  autoOpening = (async () => {
    set({ pids: { ...state.pids, opening: true } });
    try {
      const log = await invoke("open_log", { path: f.path });
      set({ log: { ...log, auto: true }, analyses: {}, showChecks: false });
    } catch (e) {
      state.pids = { ...state.pids, failed: { path: f.path, error: String(e) } };
    }
    autoOpening = null;
    set({ pids: { ...state.pids, opening: false } });
    if (state.log?.auto && !state.loadingLog) analyse("pid");
  })();
}

async function analyse(kind) {
  // Another log can be opened meanwhile: its results have their own object.
  const results = state.analyses;
  if (results[kind]) return;
  results[kind] = { loading: true };
  render();
  try {
    results[kind] = { data: await invoke("analysis", { kind }) };
  } catch (e) {
    results[kind] = { error: String(e) };
  }
  render();
}

/** Every analysis of the open log, one after another, for its Summary. */
async function analyseAll() {
  const results = state.analyses;
  for (const kind of ["diagnose", "pid", "filters", "noise"]) {
    if (state.analyses !== results || !state.log) return;
    await analyse(kind);
  }
}

/** What the Logs tab opens: the page last used there, else the flights. */
function logsHome() {
  return state.logsView && (state.log || !LOG_VIEWS.includes(state.logsView)) ? state.logsView : "history";
}

function go(view, inWizard = false) {
  // GPS is part of Compass and GPS.
  if (view === "gps") view = "compass";
  // Going anywhere outside the guided setup leaves it (it can be resumed).
  if (!inWizard && state.wizard.open) state.wizard = { ...state.wizard, open: false };
  if (view === "logs") view = logsHome();
  if (view === "vlogs") view = "history";
  if (inLogs(view)) state.logsView = view;
  set({ view, modal: null, help: false });
  if (["diagnose", "noise", "filters", "pid"].includes(view) && state.log) analyse(view);
  if (view === "overview" && state.log) analyseAll();
  if (view === "connection" && !state.ports) refreshPorts();
  if (view === "history" && state.vehicle) {
    refreshSummary();
    if (!state.vehicleLogs && !state.vehicleBusy) refreshVehicleLogs();
  }
  if (view === "params") refreshBackups();
  if (view === "history" || (view === "compare" && !state.history)) refreshHistory();
  if (view === "prearm" && state.vehicle && !state.arming && !state.vehicleBusy) armingCheck();
  if (view === "setup" && state.vehicle) {
    if (!state.motors.layout) loadMotors();
    if (!state.setup && !state.vehicleBusy) setupGuide();
  }
  if (view === "motors" && state.vehicle && !state.motors.layout && !state.vehicleBusy) loadMotors();
  if (view === "tune" && state.vehicle && !state.tune.pack && !state.vehicleBusy) loadPack();
  if (view === "rc" && state.vehicle) pollRc();
  if (view === "compass" && state.vehicle) pollGps();
  if (view === "ports" && state.vehicle) pollPorts();
  if (view === "config" && state.vehicle) loadConfig();
  if (view === "pids" && state.vehicle) loadPids();
  if (view === "osd" && state.vehicle) loadOsd();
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
    const ports = await invoke("list_ports");
    if (JSON.stringify(ports) !== JSON.stringify(state.ports)) set({ ports });
  } catch (e) {
    toast(e);
  }
}

async function connect() {
  set({ connecting: true });
  try {
    const vehicle = await invoke("connect", { address: state.address });
    // Edits waiting to be saved belong to the drone they were made on: kept when the link to it was lost, else dropped.
    const same = vehicle.uid && vehicle.uid === state.lastUid;
    set({
      ...(same ? {} : dropEdits()),
      vehicle,
      lastUid: vehicle.uid ?? null,
      connecting: false,
      vehicleLogs: null,
      arming: null,
      setup: null,
      battery: null,
      compass: { cal: null, running: false },
      motors: { ...state.motors, layout: null, seen: [], verdict: null, propsOff: false },
      tune: { ...state.tune, pack: null, result: null, cells: null, chemistry: null },
      ptable: null,
      popen: null,
      fw: null,
      releases: null,
      autotune: { ...state.autotune, view: null },
      logging: null,
      profile: null,
      build: { draft: null, calc: {}, showCalc: false },
    });
    state.config = { ...state.config, view: null };
    state.pids = { ...state.pids, view: null };
    state.osd = { ...state.osd, view: null, screen: 1, sel: null };
    state.gps = { ...state.gps, page: null };
    state.serial = { ...state.serial, view: null };
    state.rc = { ...state.rc, status: null, seen: {}, check: null };
    toast(t("toast-connected", { kind: vehicle.kind, n: vehicle.params }), "info");
    refreshSummary();
    // A flight controller ArduTune hasn't seen set up: start the guided setup.
    if (!vehicle.name && !readWizard(vehicle.uid)) openWizard();
    // Connected from the header: load the page in view, or start on the setup.
    else go(["welcome", "connection"].includes(state.view) ? "setup" : state.view);
  } catch (e) {
    set({ connecting: false });
    toast(e);
  } finally {
    hideProgress();
  }
}

/** Disconnects, after asking when edits would be lost. */
function askDisconnect() {
  if (pendingEdits().length) return set({ modal: { stage: "leave", title: t("leave-title") } });
  disconnect();
}

async function disconnect() {
  await invoke("disconnect");
  set({ ...dropEdits(), modal: null, vehicle: null, lastUid: null, vehicleLogs: null, autotune: { ...state.autotune, view: null }, logging: null, profile: null, build: { draft: null, calc: {}, showCalc: false } });
  if (!TABS_OFFLINE.includes(state.view) && !inLogs(state.view)) go("connection");
  refreshPorts();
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
  } finally {
    set({ vehicleBusy: null });
    hideProgress();
  }
}

async function refreshVehicleLogs() {
  const logs = await vehicleTask(t("task-log-list"), () => invoke("list_vehicle_logs"));
  if (logs) set({ vehicleLogs: logs });
}

async function downloadLog(id) {
  const path = await vehicleTask(t("task-download-log", { id }), () => invoke("download_vehicle_log", { id: Number(id) }));
  if (path) {
    if (!WEB) set({ vehicleLogs: state.vehicleLogs?.map((l) => (String(l.id) === String(id) ? { ...l, downloaded: path } : l)) ?? null });
    toast(WEB ? `Downloaded ${path.split("/").pop()} (in your browser's downloads). Opening it…` : `Saved to ${path}`, "info");
    await openLog(path);
    // Its flight number and date come from the history.
    refreshHistory();
  }
}

function askDelete(id) {
  const log = state.vehicleLogs?.find((l) => String(l.id) === String(id));
  const what = log ? t("vlogs-log-detail", { id: log.id, date: log.date ?? t("no-gps-time"), size: num(log.size_mb, 1) }) : t("vlogs-log-n", { id });
  const newest = Math.max(...(state.vehicleLogs ?? []).map((l) => l.id)) === Number(id);
  set({ modal: { stage: "delete", title: t("vlogs-delete-title", { what }), id: Number(id), newest } });
}

function askErase() {
  const n = state.vehicleLogs?.length ?? 0;
  set({ modal: { stage: "delete", title: t("vlogs-erase-title", { n }), id: null } });
}

async function confirmDelete() {
  const { id, newest } = state.modal;
  set({ modal: null });
  const text = id === null ? t("task-erasing") : newest ? t("task-reboot-delete", { id }) : t("task-deleting", { id });
  const logs = await (newest && id !== null ? rebootTask : vehicleTask)(text, () =>
    id === null ? invoke("erase_vehicle_logs") : invoke("delete_vehicle_log", { id, rebootFirst: !!newest }),
  );
  if (logs) {
    set({ vehicleLogs: logs });
    toast(id === null ? t("toast-erased") : t("toast-deleted", { id }), "info");
  }
}

/** Asks before deleting flights' logs from this computer. */
function askDeleteLogs(paths) {
  const flights = paths.map((p) => historyFlights().get(p)).filter(Boolean);
  if (!flights.length) return;
  const f = flights[0];
  const what = `${t("logs-flight-n", { n: f.number })}, ${f.when ? `${f.when} UTC` : t("no-gps-time")}`;
  const title = flights.length === 1 ? t("vlogs-delete-title", { what }) : t("logs-delete-n-title", { n: flights.length });
  const copies = (state.vehicleLogs ?? []).filter((x) => paths.includes(x.downloaded));
  set({ modal: { stage: "deleteLogs", title, paths, copies, size: flights.reduce((a, x) => a + x.size_mb, 0) } });
}

async function confirmDeleteLogs() {
  const { paths } = state.modal;
  set({ modal: null });
  try {
    await autoOpening;
    await invoke("delete_logs", { paths });
    if (paths.includes(state.log?.path)) {
      await invoke("close_log");
      set({ log: null, analyses: {}, logsView: null });
    }
    set({
      compare: { ...state.compare, selected: state.compare.selected.filter((p) => !paths.includes(p)), reference: null, result: null },
      vehicleLogs: state.vehicleLogs?.map((x) => (paths.includes(x.downloaded) ? { ...x, downloaded: null } : x)) ?? null,
    });
    toast(t("logs-deleted", { n: paths.length }), "info");
  } catch (e) {
    toast(e);
  }
  refreshHistory();
}

async function detectSwitch() {
  const m = state.modal;
  set({ modal: { ...m, stage: "switchListening", error: null } });
  try {
    const ch = await invoke("detect_switch", { listenS: 6, option: m.option });
    await stageChanges(`switch:${ch}:${m.option}`, { title: t("rc-gps-off") });
  } catch (e) {
    set({ modal: { ...m, stage: "switchLearn", error: String(e) } });
  }
}

async function armingCheck() {
  const listen = 8;
  const report = await vehicleTask(t("task-prearm", { s: listen }), () =>
    invoke("arming_check", { listenS: listen }),
  );
  if (report) set({ arming: report });
}

async function setupGuide() {
  const guide = await vehicleTask(t("task-setup"), () => invoke("setup_guide"));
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
          toast(t("accel-calibrated-toast"), "info");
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
  const page = await vehicleTask(t("battery-reading"), () => invoke("battery_page"));
  if (page) set({ battery: page });
}

/** A battery sensor calibration from the two numbers typed on the page. */
function calibrateBattery(kind) {
  const read = Number(String(document.getElementById(kind === "volts" ? "bvread" : "bcread")?.value ?? "").replace(",", "."));
  const measured = Number(String(document.getElementById(kind === "volts" ? "bvmeas" : "bcmeas")?.value ?? "").replace(",", "."));
  if (!read || !measured) return toast(kind === "volts" ? t("battery-enter-voltmeter") : t("battery-enter-capacities"));
  writeChanges(kind === "volts" ? "battery_volts" : "battery_current", kind === "volts" ? t("battery-title-volts") : t("battery-title-current"), null, { readings: [read, measured] });
}

async function levelAccel(simple) {
  const status = await vehicleTask(simple ? t("accel-calibrating-still") : t("accel-levelling-still"), () => invoke("accel_level", { simple }));
  if (status) {
    set({ accel: { ...state.accel, status }, setup: null });
    toast(simple ? t("accel-simple-done") : t("accel-level-saved"), "info");
  }
}

async function finishCompassCal(accept) {
  try {
    await invoke("compass_cal_finish", { accept });
    set({ compass: accept ? { ...state.compass, accepted: true } : { cal: null, running: false } });
    if (accept) toast(t("compass-saved-toast"), "info");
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
  if (!m.propsOff) return toast(t("motors-confirm-props"));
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
  const verdict = await vehicleTask(t("task-checking"), () => invoke("motor_check", { observations: observations() }));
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
  if (!buildProp()) return toast(t("tune-no-prop"));
  const result = await vehicleTask(t("tune-calculating"), () => invoke("initial_tune", { tune: tuneInput() }));
  if (result) set({ tune: { ...state.tune, result } });
}

async function loadParams() {
  const ptable = await vehicleTask(t("task-param-table"), () => invoke("param_table"));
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
  if (!row || !Number.isFinite(value)) return toast(t("toast-enter-number"));
  if (row.integer && !Number.isInteger(value)) return toast(t("toast-whole-numbers", { name }));
  // The last edit of a parameter counts, wherever it was made before.
  const rest = dropEdits(new Set([name]));
  if (value !== row.value) rest.staged[name] = value;
  set(rest);
}

async function loadFirmware() {
  const fw = await vehicleTask(t("task-firmware"), () => invoke("firmware_info"));
  if (fw) set({ fw });
}

async function checkReleases() {
  if (!state.fw?.board) return toast(t("fw-no-board"));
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
  set({ modal: { stage: "fw-loading", title: source === "file" ? t("fw-title-checking-file") : t("fw-title-downloading", { channel: source }) } });
  try {
    const prep = await invoke("firmware_prepare", { source, path });
    set({ modal: { stage: "fw-confirm", title: t("fw-title-flash", { label: prep.label }), prep, release, backup: true } });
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
/** A vehicle task with a reboot in it: shown in the header and in the progress box until it is over. */
async function rebootTask(text, fn) {
  set({ rebooting: true });
  showWaiting(text);
  try {
    return await vehicleTask(text, fn);
  } finally {
    set({ rebooting: false });
  }
}

async function reboot() {
  if (WEB) {
    const ok = await vehicleTask(t("rebooting"), () => invoke("reboot").then(() => true));
    if (ok) {
      set({ vehicle: null, vehicleLogs: null, modal: null });
      toast(t("rebooting-reconnect-later"), "info");
    }
    return ok;
  }
  set({ modal: null });
  const vehicle = await rebootTask(t("rebooting-reconnecting"), () => invoke("reboot", { reconnect: true }));
  if (vehicle) {
    set({ vehicle, vehicleLogs: null, setup: null, ptable: null, config: { ...state.config, view: null }, pids: { ...state.pids, view: null }, osd: { ...state.osd, view: null }, wizard: { ...state.wizard, rebootDue: false } });
    toast(t("rebooted-reconnected"), "info");
    refreshSummary();
    if (state.view === "config") loadConfig();
    if (state.view === "pids") loadPids();
    if (state.view === "osd") loadOsd();
    return true;
  }
  // The reconnect failed: the connection is gone.
  refreshStatus();
  return false;
}

/** The value waiting to be written for a parameter, from whichever page it was edited on. */
function pendingValue(name) {
  const at = [state.staged, state.pids.staged, state.config.staged, state.gps.staged, state.osd.staged, state.rc.modes, ...Object.values(state.proposed).map((e) => e.values)].find((e) => name in e);
  return at ? Number(at[name]) : undefined;
}

/** Every edit waiting to be saved, whichever page it was made on: [{ view, name, value, reboot }]. */
function pendingEdits() {
  const rebootOf = (scope) => new Set(formSettings(scope).filter((s) => s.reboot).map((s) => s.name));
  const [config, gps, pids, osd] = ["config", "gps", "pids", "osd"].map(rebootOf);
  const table = new Map((state.ptable?.rows ?? []).map((r) => [r.name, r]));
  const from = (view, edits, reboot) => Object.entries(edits).map(([name, value]) => ({ view, name, value: Number(value), reboot: reboot(name) }));
  return [
    ...Object.entries(state.proposed).flatMap(([, e]) => from(e.view, e.values, (n) => e.reboot.includes(n))),
    ...from("config", state.config.staged, (n) => config.has(n)),
    ...from("rc", state.rc.modes, () => false),
    ...from("pids", state.pids.staged, (n) => pids.has(n)),
    ...from("compass", state.gps.staged, (n) => gps.has(n)),
    ...from("osd", state.osd.staged, (n) => osd.has(n)),
    ...from("allparams", state.staged, (n) => !!table.get(n)?.doc?.reboot),
  ];
}

/** The state without edits: all of them, or without the ones in `names`. */
function dropEdits(names = null) {
  const keep = (edits) => (names ? Object.fromEntries(Object.entries(edits).filter(([n]) => !names.has(n))) : {});
  return {
    staged: keep(state.staged),
    proposed: Object.fromEntries(Object.entries(state.proposed).map(([g, e]) => [g, { ...e, values: keep(e.values) }]).filter(([, e]) => Object.keys(e.values).length)),
    config: { ...state.config, staged: keep(state.config.staged) },
    pids: { ...state.pids, staged: keep(state.pids.staged) },
    gps: { ...state.gps, staged: keep(state.gps.staged) },
    osd: { ...state.osd, staged: keep(state.osd.staged) },
    rc: { ...state.rc, modes: keep(state.rc.modes) },
  };
}

/** Reviews and writes the edits of every page. They stay until written, so closing the review loses nothing. */
async function saveEdits() {
  const values = new Map(pendingEdits().map((e) => [e.name, e.value]));
  writeValues(t("edits-title", { n: values.size }), [...values]);
}

/** Reviews and writes chosen values, as edits from the parameter list are. */
async function writeValues(title, values) {
  if (!values.length) return;
  set({ modal: { stage: "planning", title, source: "edits" } });
  try {
    const plan = await invoke("prepare_changes", { source: "edits", label: `writing ${title}`, values });
    // Suggestions from a log say why.
    const why = Object.assign({}, ...Object.values(state.proposed).map((e) => e.reasons));
    plan.rows = plan.rows.map((x) => ({ ...x, reason: x.reason ?? why[x.name] ?? null }));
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

async function loadOsd() {
  try {
    const view = await invoke("osd_page");
    set({ osd: { ...state.osd, view } });
  } catch (e) {
    toast(e);
  }
}

async function loadPids() {
  if (state.log) analyse("pid");
  // For the newest flight of this drone: a list read before connecting doesn't know which is its own.
  refreshHistory();
  showNewestFlight();
  try {
    set({ pids: { ...state.pids, view: await invoke("vehicle_gains") } });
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
      if (state.vehicleBusy || ["planning", "writing", "switchListening", "rcListening"].includes(m?.stage)) {
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }
      const chk = state.rc.check;
      const status = await invoke("rc_status", {
        staged: pendingEdits().map((e) => [e.name, e.value]),
        check: chk && chk.phase !== "done" ? { wanted: STICK_CHECK[chk.step][0], start: chk.start } : null,
      });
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
      // Not if it was started again or stopped meanwhile.
      const check = chk && state.rc.check === chk ? followCheck(chk, status) : state.rc.check;
      set({ rc: { ...state.rc, status, seen, check } });
      if (m?.stage.startsWith("ctl") && state.modal === m) set({ modal: followControl(m, status) });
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
    stageChanges(`switch:${ch}:${m.option[0]}`, { title: m.option[1] });
  } catch (e) {
    set({ modal: { ...m, stage: "rcAssign", error: String(e) } });
  }
}

/** Free channels that haven't moved, for a transmitter mix; ExpressLRS sends 6-12 in every mode. */
function quietChannels() {
  const chans = (state.rc.status?.view.channels ?? []).filter((c) => c.kind === "free" && c.ch > 4 && !rcUsed(c));
  return [...chans.filter((c) => c.ch >= 6 && c.ch <= 12), ...chans.filter((c) => c.ch < 6 || c.ch > 12)].map((c) => c.ch);
}

/** What the pilot moved: a knob, or a switch with two or three positions. */
function ctlKind(ch) {
  const c = state.rc.status.view.channels[ch - 1];
  if (rcIsKnob({ ...c, option: pendingValue(`RC${ch}_OPTION`) ?? c.option })) return "knob";
  const at = [...rcSeen(ch).vals].map((v) => v * 8);
  return at.some((v) => v > 1250 && v < 1750) ? "3" : "2";
}

/** One control's choices. `ch` is the channel the pilot moved or picked. */
function openControl(ch) {
  const c = state.rc.status.view.channels[ch - 1];
  const tuning = Object.fromEntries(["TUNE", "TUNE_MIN", "TUNE_MAX"].map((n) => [n, pendingValue(n) ?? state.rc.status.tuning[n]]));
  const option = pendingValue(`RC${ch}_OPTION`) ?? c.option;
  const knobs = state.rc.choices?.knob_options ?? [];
  const tune = option === 219 && tuning.TUNE ? tuning.TUNE : (state.rc.choices?.tune.find(([v]) => v === 4)?.[0] ?? 4);
  const r = option === 219 && tuning.TUNE ? { min: tuning.TUNE_MIN, max: tuning.TUNE_MAX } : knobRange(tune);
  return { stage: "ctlUse", title: t("ctl-title"), ch, kind: ctlKind(ch), query: "", func: String(knobs.includes(option) ? option : 219), tune: String(tune), min: String(r.min), max: String(r.max) };
}

/** Watches for the control the pilot moves; from its movement, what it is. */
function followControl(m, status) {
  if (m.stage === "ctlUse") return m.chosen || m.query ? m : { ...m, kind: ctlKind(m.ch) };
  const moves = { ...m.moves };
  for (const [ch, lo, hi] of status.ranges) {
    if (!lo || status.view.channels[ch - 1]?.kind === "stick") continue;
    const [a, b] = moves[ch] ?? [lo, hi];
    moves[ch] = [Math.min(a, lo), Math.max(b, hi)];
  }
  const moved = Object.keys(moves).map(Number).filter((ch) => moves[ch][1] - moves[ch][0] >= 300);
  if (!moved.length) return { ...m, moves };
  // A moment more, to tell a knob from a switch and one channel from several.
  const since = m.since ?? Date.now();
  if (Date.now() - since < 1500) return { ...m, moves, since };
  if (moved.length === 1 && status.view.channels[moved[0] - 1].kind !== "mode") return openControl(moved[0]);
  return { ...m, moves: {}, since: null, moved };
}

function startSplit() {
  const [a, b] = quietChannels();
  set({ modal: { stage: "rcSplit", title: t("rc-split"), up: "", down: "", a: a ?? "", b: b ?? "", sw: "SA", checked: {}, error: null } });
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

function writeKnob() {
  const m = state.modal;
  const named = (list, v) => list?.find(([x]) => x === Number(v))?.[1] ?? "";
  if (m.func === "219") stageChanges(`knob:${m.ch}:${m.tune}:${Number(m.min)}:${Number(m.max)}:1`, { title: named(state.rc.choices?.tune, m.tune) });
  else stageChanges(`switch:${m.ch}:${m.func}:1`, { title: named(state.rc.choices?.options, m.func) });
}

function writeSplit() {
  const m = state.modal;
  stageChanges(`split:${m.a}:${m.up}:${m.b}:${m.down}`, { title: t("rc-split") });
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
    set({ modal: { stage: "connect", title: t("modal-title-write", { what: title }) } });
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
    const written = new Set(result.results.filter((x) => !x.error).map((x) => x.name));
    set({ ...(m.source === "edits" ? dropEdits(written) : {}), modal: { ...m, stage: "done", result }, backups: null });
    // Every page works from the parameters: the one in view reads them again now, the others when they are opened.
    const stale = (view, patch) => state.view !== view && set(patch);
    stale("setup", { setup: null });
    stale("prearm", { arming: null });
    stale("allparams", { ptable: null });
    stale("motors", { motors: { ...state.motors, layout: null } });
    if (state.view === "config") loadConfig();
    if (state.view === "pids") loadPids();
    if (state.view === "osd") loadOsd();
    if (state.view === "allparams") loadParams();
    if (state.view === "setup") {
      loadMotors();
      setupGuide();
    }
    set({ tune: { ...state.tune, result: null } });
    if (state.view === "autotune") loadAutotune();
    if (state.view === "prearm") armingCheck();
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
  // The browser keeps no logs: there the list is what's on the drone.
  if (WEB || state.historyBusy) return;
  set({ historyBusy: true });
  try {
    set({ history: await invoke("flight_history") });
  } catch (e) {
    toast(e);
  } finally {
    set({ historyBusy: false });
    hideProgress();
    showNewestFlight();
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
  const vehicle = await vehicleTask(t("task-backup"), () => invoke("backup_params", { note }));
  if (vehicle) {
    set({ vehicle });
    toast(t("toast-backed-up", { n: vehicle.params }), "info");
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
  return b.saved ? t("backups-label", { when: b.saved }) : b.file_name;
}

function restoreBackup(path) {
  const b = state.backups?.find((x) => x.path === path);
  writeChanges("file", b ? backupLabel(b) : path, path);
}

function askDeleteBackup(path) {
  const b = state.backups?.find((x) => x.path === path);
  set({ modal: { stage: "deleteBackup", title: t("vlogs-delete-title", { what: b ? backupLabel(b) : t("backups-this") }), path } });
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
  set({ loadingLog: t("logs-sample-name"), view: "overview", logsView: "overview" });
  try {
    await autoOpening;
    set({ log: await invoke("open_sample"), analyses: {}, loadingLog: null, showChecks: false });
    analyseAll();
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
    set({ modal: { stage: "nameDrone", title: d.name ? t("name-rename-title", { name: d.name }) : t("name-title"), uid: d.uid, name: d.name ?? "", fromLog: d.fromLog === "true", board: d.board ?? null } }),
  refreshHistory,
  pinLive: (d) => {
    const pins = livePins();
    safeSet(quickKey(), JSON.stringify(pins.includes(d.key) ? pins.filter((k) => k !== d.key) : [...pins, d.key]));
    paintLive();
  },
  // A function on a switch, offered by another page: flip it, or pick the channel.
  rcAssign: (d) => set({ modal: { stage: "rcAssign", title: t("rc-put-on-switch", { name: d.oname }), option: [Number(d.option), d.oname], error: null } }),
  rcAssignChannel: () => {
    const m = state.modal;
    const ch = Number(document.getElementById("rcch")?.value);
    if (ch) stageChanges(`switch:${ch}:${m.option[0]}`, { title: m.option[1] });
  },
  ctlFind: () => set({ modal: { stage: "ctlFind", title: t("ctl-title"), moves: {}, since: null, moved: [] } }),
  ctlOpen: (d) => {
    const ch = Number(d.ch ?? document.getElementById("rcch")?.value);
    if (ch) set({ modal: openControl(ch) });
  },
  ctlKind: (d) => set({ modal: { ...state.modal, kind: d.kind, chosen: true } }),
  ctlPick: (d) => stageChanges(`switch:${state.modal.ch}:${d.value}:1`, { title: d.name }),
  toggleMsgs: () => set({ msgsOpen: !state.msgsOpen }),

  detectRcSwitch,
  rcRemove: (d) => stageChanges(`switch:${d.ch}:0`, { title: t("rc-no-function") }),
  rcReverse: (d) => reverseChannel(d.ch, d.rev !== "true"),
  rcShowAll: () => set({ rc: { ...state.rc, showAll: !state.rc.showAll } }),
  portEdit: (d) => {
    const p = state.serial.view?.ports.find((x) => x.n === Number(d.n));
    set({ modal: { stage: "portEdit", title: t("ports-set-up", { port: `SERIAL${d.n}` }), n: Number(d.n), custom: false, protocol: p?.protocol ?? -1, baud: p?.baud ?? 115, options: 0 } });
  },
  portPick: (d) => set({ modal: { stage: "portPick", title: t("ports-which", { device: state.serial.view?.setups.find((s) => s.id === d.setup)?.name ?? t("ports-device") }), setup: d.setup } }),
  portSetup: (d) => {
    const n = Number(d.n ?? document.getElementById("portn")?.value);
    const name = state.serial.view?.setups.find((s) => s.id === d.setup)?.name ?? d.setup;
    stageChanges(`serial:${n}:${d.setup}`, { title: name });
  },
  portCustom: () => set({ modal: { ...state.modal, custom: true } }),
  portWriteCustom: () => {
    const m = state.modal;
    stageChanges("edits", {
      group: `serial:${m.n}`,
      title: state.serial.view?.protocols.find(([x]) => x === Number(m.protocol))?.[1] ?? "",
      values: [[`SERIAL${m.n}_PROTOCOL`, Number(m.protocol)], [`SERIAL${m.n}_BAUD`, Number(m.baud)], [`SERIAL${m.n}_OPTIONS`, Number(m.options)]],
    });
  },
  goPorts: () => go("ports"),
  osdScreen: (d) => set({ osd: { ...state.osd, screen: Number(d.n), sel: null } }),
  osdSet: (d) => osdEdit({ [d.name]: Number(d.value) }),
  gpsAccept: async () => {
    try {
      await invoke("gps_accept_position");
      toast(t("toast-gps-position"), "info");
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
  mcpReadOnly: async (d) => {
    try {
      set({ mcp: { ...state.mcp, status: await invoke("mcp_set_read_only", { readOnly: d.on === "true" }) } });
    } catch (e) {
      toast(e);
    }
  },
  mcpNewToken: async () => {
    try {
      set({ mcp: { ...state.mcp, status: await invoke("mcp_new_token") } });
      toast(t("toast-new-token"), "info");
    } catch (e) {
      toast(e);
    }
  },
  mcpShowToken: () => set({ mcp: { ...state.mcp, showToken: !state.mcp.showToken } }),
  copyText: async (d) => {
    try {
      await navigator.clipboard.writeText(d.text);
      toast(t("toast-copied"), "info");
    } catch {
      toast(t("toast-copy-failed"));
    }
  },
  rcStickMode: (d) => {
    safeSet("ardutune.stickMode", d.mode);
    set({ rc: { ...state.rc, stickMode: Number(d.mode) } });
  },
  rcSplit: startSplit,
  writeSplit,
  writeKnob,
  stickCheck: () => {
    const start = state.rc.status.view.channels.map((c) => c.value ?? 0);
    set({ rc: { ...state.rc, check: { step: 0, phase: "move", start, found: {}, problem: null } } });
  },
  stickCheckStop: () => set({ rc: { ...state.rc, check: null } }),
  // The stick works on another channel: go on, and offer the order at the end.
  stickCheckOther: () => {
    const c = state.rc.check;
    set({ rc: { ...state.rc, check: nextStick({ ...c, found: { ...c.found, [STICK_CHECK[c.step][0]]: c.problem.moved }, order: true }, state.rc.status) } });
  },
  stickOrder: async () => {
    await stageChanges("edits", { group: "rcmap", title: t("stick-order"), values: foundOrder(state.rc.check) });
    set({ rc: { ...state.rc, check: null } });
  },
  rcCal: () => set({ modal: { stage: "rcCalStart", title: t("rc-calibrate") } }),
  rcCalMove: () => set({ modal: { ...state.modal, stage: "rcCalMove", captured: {} } }),
  rcCalCentre: () => set({ modal: { ...state.modal, stage: "rcCalCentre" } }),
  finishRcCalibration,
  askGpsSwitch: () => set({ modal: { stage: "switchLearn", title: t("gps-switch-title"), option: 65, error: null } }),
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
  goCompare: () => {
    // Against the earliest of them, unless another reference was chosen there.
    const c = state.compare;
    const number = (path) => historyFlights().get(path)?.number ?? Infinity;
    if (!c.result) state.compare = { ...c, reference: [...c.selected].sort((x, y) => number(x) - number(y))[0] };
    go("compare");
    if (!c.result) runCompare();
  },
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
  askLevel: () => set({ modal: { stage: "level", title: t("accel-level") } }),
  levelAccel: () => {
    if (state.modal?.stage === "level") set({ modal: null });
    levelAccel(false);
  },
  toggleSetupChecks: () => set({ setupChecks: !state.setupChecks }),
  simpleAccel: () => levelAccel(true),
  stopAccelCal: () => set({ accel: { ...state.accel, running: false, cal: null, done: [] } }),
  toggleWeightCalc: () => set({ build: { ...state.build, showCalc: !state.build.showCalc } }),
  useWeightTotal: () => {
    if (state.build.draft) state.build.draft.weight_g = String(Math.round(weightTotal()));
    set({ build: { ...state.build, showCalc: false } });
  },
  loadParams,
  loadFirmware,
  checkReleases,
  installRelease: (d) => prepareFirmware(d.channel),
  pickFirmware,
  flashFirmware,
  openParam: (d) => set({ popen: state.popen === d.name ? null : d.name }),
  stageParam: (d) => stageParam(d.name, editorValue()),
  defaultParam: (d) => stageParam(d.name, Number(d.value)),
  unstageParam: (d) => set(dropEdits(new Set([d.name]))),
  openFlightPids: (d) => openLog(d.path, "pids"),
  discardEdits: () => set(dropEdits()),
  stage: (d) => stageChanges(d.source, d.source === "initial_tune" ? { inputs: { tune: tuneInput() } } : {}),
  unstage: (d) => {
    const { [d.group]: _, ...proposed } = state.proposed;
    set({ proposed });
  },
  toggleChecks: () => set({ showChecks: !state.showChecks }),
  refreshLogs: () => {
    refreshHistory();
    if (state.vehicle) refreshVehicleLogs();
  },
  saveEdits,
  refreshPorts,
  connect,
  disconnect: askDisconnect,
  disconnectNow: disconnect,
  toggleNav: () => {
    safeSet("ardutune.nav", state.navWide ? "icons" : "wide");
    set({ navWide: !state.navWide });
  },
  toggleEscSteps: () => set({ escSteps: !state.escSteps }),
  toggleHelp: () => set({ help: !state.help }),
  refreshStatus,
  reboot,
  refreshVehicleLogs,
  downloadLog: (d) => downloadLog(d.id),
  askDelete: (d) => askDelete(d.id),
  askErase,
  askDeleteLogs: (d) => askDeleteLogs(d.path ? [d.path] : state.compare.selected),
  confirmDeleteLogs,
  confirmDelete,
  write: (d) => (WEB && !state.vehicle ? toast(t("toast-connect-first"), "info") : writeChanges(d.source, d.title)),
  confirmWrite: () => confirmWrite(false),
  backupAndWrite: () => confirmWrite(true),
  closeModal: () => {
    set({ modal: null });
    if (state.view === "config" && state.vehicle) loadConfig();
    if (state.view === "pids" && state.vehicle) loadPids();
    if (state.view === "osd" && state.vehicle) loadOsd();
    if (state.view === "autotune" && state.vehicle) loadAutotune();
  },
  closeToast: () => set({ toast: null }),
  closeLog: async () => {
    try {
      await autoOpening;
      await invoke("close_log");
    } catch (e) {
      toast(e);
    }
    const needsLog = LOG_VIEWS.includes(state.view);
    set({ log: null, analyses: {}, logsView: null });
    if (needsLog) go("history");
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
    const patch = { [tgt.dataset.mfield]: tgt.value, chosen: true };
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
    const before = pendingValue(name) ?? setting?.value ?? 0;
    const bits = tgt.dataset.bit !== undefined;
    const value = bits ? (tgt.checked ? before | (1 << Number(tgt.dataset.bit)) : before & ~(1 << Number(tgt.dataset.bit))) : Number(tgt.value);
    const rest = dropEdits(new Set([name]));
    const staged = rest[scope].staged;
    const same = setting?.value !== null && setting?.value !== undefined && (Math.abs(value - setting.value) <= Math.abs(setting.value) * 1e-6 || (tgt.dataset.step && value === shortGain(setting.value)));
    if (!same && (bits || tgt.value !== "")) staged[name] = value;
    // A gain: after Tab has moved on, so that the next field keeps the focus.
    if (tgt.dataset.step) setTimeout(() => set(rest));
    else set(rest);
  }
  if (tgt.dataset.osdon) osdToggle(tgt.dataset.osdon, tgt.checked);
  if (tgt.dataset.osdpos && tgt.value !== "") {
    const it = osdItem(state.osd.sel);
    const at = osdAt(it);
    osdMove(it, tgt.dataset.osdpos === "X" ? Number(tgt.value) : at.x, tgt.dataset.osdpos === "Y" ? Number(tgt.value) : at.y);
  }
  if (tgt.id === "osdsystem") {
    if (state.vehicle?.uid) safeSet(`ardutune.osd.${state.vehicle.uid}`, tgt.value);
    set({ osd: { ...state.osd, system: { uid: state.vehicle?.uid, id: tgt.value } } });
  }
  if (tgt.dataset.rcdir) reverseChannel(tgt.dataset.rcdir, tgt.value === "1");
  if (tgt.dataset.fltmode) {
    const modes = { ...state.rc.modes, [tgt.dataset.fltmode]: tgt.value };
    const now = state.rc.status?.view.modes.find((m) => `FLTMODE${m.position}` === tgt.dataset.fltmode)?.mode;
    if (Number(tgt.value) === now) delete modes[tgt.dataset.fltmode];
    set({ rc: { ...state.rc, modes } });
  }
  if (tgt.id === "portsel") {
    if (tgt.value === "other") {
      go("connection");
      document.getElementById("address")?.focus();
    } else set({ address: tgt.value });
  }
  if (tgt.id === "themesel") {
    safeSet("ardutune.theme", tgt.value);
    state.theme = tgt.value;
    applyTheme();
    render();
  }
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
  if (e.target.id === "lsearch") {
    live.filter = e.target.value;
    paintLive();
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
  if ((e.key === "ArrowUp" || e.key === "ArrowDown") && e.target.dataset.step) {
    e.preventDefault();
    const by = Number(e.target.dataset.step) * (e.key === "ArrowUp" ? 1 : -1);
    e.target.value = shortGain(Math.max(0, Number(e.target.value) + by));
    e.target.dispatchEvent(new Event("change", { bubbles: true }));
  }
  if (e.target.dataset.osd) {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const it = osdItem(e.target.dataset.osd);
    if (by) {
      e.preventDefault();
      const at = osdAt(it);
      osdMove(it, at.x + by[0], at.y + by[1]);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      osdToggle(it.id, false);
    }
  }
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
  set({ modal: { stage: "confirm", title: t("ai-proposed-title", { title: p.title }), source: "mcp", plan: p.plan, selected: new Set(p.plan.rows.map((r) => r.name)) } });
});
tauri.event.listen("vehicle-changed", ({ payload }) => {
  set({ vehicle: payload });
  refreshSummary();
});
tauri.event.listen("log-opened", ({ payload }) => {
  set({ log: payload, analyses: {}, loadingLog: null, showChecks: false });
  if (state.view === "overview") analyseAll();
});
tauri.event.listen("mcp-activity", ({ payload }) => {
  if (state.mcp.status) set({ mcp: { ...state.mcp, status: { ...state.mcp.status, activity: [payload, ...state.mcp.status.activity].slice(0, 40) } } });
});

/** The backends (desktop and web worker) name their progress tasks in English; shown in the chosen language. */
const PROGRESS_TASKS = {
  "Analysing the flights": "progress-analysing",
  "Reading flight logs": "progress-flight-logs",
  "Reading parameters": "progress-params",
  "Downloading log": "progress-log",
  "Reading the new calibration": "progress-calibration",
  "Writing parameters": "progress-writing",
  "Reading parameters after the reboot": "progress-after-reboot",
  "Downloading firmware": "progress-fw-download",
  "Rebooting into the bootloader": "progress-fw-bootloader",
  "Waiting for the bootloader": "progress-fw-waiting",
  "Reconnecting to the new firmware": "progress-fw-reconnect",
  "Erasing flash (keep USB connected)": "progress-fw-erasing",
  "Writing firmware (keep USB connected)": "progress-fw-writing",
  Verifying: "progress-fw-verifying",
  "Starting the new firmware": "progress-fw-starting",
};
const progressTask = (task) => (PROGRESS_TASKS[task] ? t(PROGRESS_TASKS[task]) : task);

function progressBox() {
  if (!progressEl) {
    progressEl = document.createElement("div");
    progressEl.className = "progress";
    progressEl.setAttribute("role", "status");
    document.body.append(progressEl);
  }
  return progressEl;
}

/** The progress box for a wait of unknown length, until progress arrives or the task ends. */
function showWaiting(text) {
  progressBox().innerHTML = `<div>${esc(text)}</div><div class="bar waiting"><div></div></div>`;
}

tauri.event.listen("progress", ({ payload: p }) => {
  const pct = p.total ? (100 * p.done) / p.total : 0;
  const big = p.total > 100000;
  const amount = big ? `${(p.done / 1e6).toFixed(1)} / ${(p.total / 1e6).toFixed(1)} MB` : `${p.done} / ${p.total}`;
  progressBox().innerHTML = `<div>${esc(progressTask(p.task))} — ${amount} (${pct.toFixed(0)}%)</div><div class="bar"><div style="width:${pct}%"></div></div>`;
});

function hideProgress() {
  progressEl?.remove();
  progressEl = null;
}

// ---------- views ----------

/** The connection, on every page: the port and Connect, or the drone and Disconnect. */
function header() {
  const v = state.vehicle;
  const drone = v
    ? `<button class="hdrone" data-action="go" data-view="connection" title="${esc(t("header-drone-title"))}">${state.rebooting ? `<span class="dot waiting"></span>` : ""}<span><b>${esc(v.label ?? `${v.kind} · sys ${v.system_id}`)}</b><small>${state.rebooting ? esc(t("rebooting")) : `<span class="${v.armed ? "armed" : ""}">${esc(t(v.armed ? "header-armed" : "header-disarmed"))}</span><span data-live="mode"></span>`}</small></span></button>`
    : "";
  const known = (state.ports ?? []).some((p) => p.address === state.address);
  const ports = [
    ["auto", t("conn-automatic")],
    ...(state.ports ?? []).map((p) => [p.address, p.description ? `${p.description} (${p.name})` : p.name]),
    ...(known || state.address === "auto" ? [] : [[state.address, state.address]]),
    ["other", t("header-other-address")],
  ];
  const port = v || WEB ? "" : `<select id="portsel" title="${esc(t("conn-port"))}" ${state.connecting ? "disabled" : ""}>${ports.map(([a, name]) => `<option value="${esc(a)}" ${a === state.address ? "selected" : ""}>${esc(name)}</option>`).join("")}</select>`;
  const unsupported = WEB && !("serial" in navigator);
  const link = v
    ? `<button class="hconnect" data-action="disconnect" ${state.rebooting ? "disabled" : ""}>${esc(t("conn-disconnect"))}</button>`
    : `<button class="hconnect go" data-action="connect" ${state.connecting || unsupported ? "disabled" : ""}>${esc(state.connecting ? t("conn-connecting") : t("conn-connect"))}</button>`;
  const themes = ["system", "light", "dark"].map((id) => `<option value="${id}" ${id === state.theme ? "selected" : ""}>${esc(t(`theme-${id}`))}</option>`).join("");
  return `
    <div class="brand">Ardu<span>Tune</span></div>
    ${drone}
    ${v ? liveBar() : ""}
    <div class="spacer"></div>
    <div class="htools"><select id="themesel" title="${esc(t("header-theme"))}">${themes}</select>
    <select id="langsel" title="${esc(t("header-language"))}">${LANGUAGES.map(([l, name]) => `<option value="${l}" ${l === LANG ? "selected" : ""}>${name}</option>`).join("")}</select>
    ${port}${link}</div>`;
}

function nav() {
  const wide = state.navWide;
  const edited = new Set(state.vehicle ? pendingEdits().map((e) => (inLogs(e.view) ? "logs" : e.view)) : []);
  const tab = (id) => {
    if (id === "-") return `<hr>`;
    const off = WEB && WEB_DESKTOP_ONLY.has(id);
    const active = id === "logs" ? inLogs(state.view) : id === state.view || (id === "connection" && state.view === "welcome");
    const label = tabLabel(id);
    const [kind, why] = edited.has(id) ? ["edit", t("nav-unsaved")] : tabMark(id);
    return `<button data-action="go" data-view="${id}" class="${active ? "active" : ""}" ${active ? `aria-current="page"` : ""} title="${esc([off ? `${navLabel(id)}: ${t("nav-needs-desktop")}` : navLabel(id), why].filter(Boolean).join(". "))}" ${off ? "disabled" : ""}>${svgIcon(TAB_ICONS[id])}<span class="navname">${esc(label)}</span>${kind ? `<span class="navmark ${kind}"></span>` : ""}</button>`;
  };
  return `<div class="tabs ${wide ? "" : "icons"}">${(state.vehicle ? TABS_CONNECTED : TABS_OFFLINE).map(tab).join("")}
    <button class="navfold" data-action="toggleNav" title="${esc(t(wide ? "nav-fold" : "nav-unfold"))}" aria-label="${esc(t(wide ? "nav-fold" : "nav-unfold"))}">${svgIcon(wide ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7", 16)}</button></div>`;
}

/** A tab's mark and why: something to do there, or ready. */
function tabMark(id) {
  if (id === "build" && state.profile?.missing.length) return ["warn", t("navdrone-to-fill", { n: state.profile.missing.length })];
  if (id === "autotune" && state.autotune.view?.readiness === "ready") return ["pass", t("badge-ready")];
  if (id === "logs" && state.analyses.diagnose?.data?.report?.incidents?.length) return ["fail", t("diag-title")];
  const s = live.data?.status;
  const [, kind, why] = (s && (id === "prearm" ? LIVE_ITEMS.ready(s) : id === "status" ? LIVE_ITEMS.ekf(s) : null)) || [];
  return kind === "warn" || kind === "fail" ? [kind, why] : [null, null];
}

/** Something to look at behind a flight's tab: [kind, why]. */
function flightMark(id) {
  const report = (kind) => state.analyses[kind]?.data?.report;
  const r = state.log.readiness;
  if (id === "overview" && !(r.filter_ready && r.pid_ready)) return ["warn", t("sum-recording-missing")];
  if (id === "filters" && report("filters")?.recommended) return ["warn", t("suggested-changes")];
  if (id === "pid" && (report("pid")?.suggestions.length || report("pid")?.autotune.length)) return ["warn", t("suggested-changes")];
  if (id === "diagnose" && report("diagnose")?.incidents.length) return ["fail", t("diag-title")];
  return null;
}

/** What the open log is: the flight's number and date when it's in the list, else the file. */
function flightTitle(l) {
  const f = historyFlights().get(l.path);
  const length = t("history-flight-time", { time: minutes(l.flight_s) });
  if (!f) return { title: l.file_name, info: [l.vehicle?.label, length] };
  return { title: t("logs-flight-n", { n: f.number }), info: [f.drone, f.when ? `${f.when} UTC` : t("no-gps-time"), length, f.autotune ? "AutoTune" : ""] };
}

/** Over an open flight or a comparison: back to the list, what is open, and its pages. */
function logTabs() {
  if (state.view === "history") return "";
  const back = `<button class="link logback" data-action="go" data-view="history">${svgIcon("M15 5l-7 7 7 7", 14)} ${esc(t("logs-all"))}</button>`;
  const l = state.log;
  if (state.view === "compare" || !l || state.loadingLog) return `<div class="logbar">${back}</div>`;
  const { title, info } = flightTitle(l);
  const tab = (id) => {
    const mark = flightMark(id);
    return `<button class="${state.view === id ? "active" : ""}" ${state.view === id ? `aria-current="page"` : ""} data-action="go" data-view="${id}" ${mark ? `title="${esc(mark[1])}"` : ""}>${esc(navLabel(id))}${mark ? `<span class="tabmark ${mark[0]}"></span>` : ""}</button>`;
  };
  const other = state.vehicle?.uid && l.vehicle?.uid && l.vehicle.uid !== state.vehicle.uid;
  return `<div class="logbar">${back}<h1 title="${esc(l.path)}">${esc(title)}</h1><span class="muted">${esc(info.filter(Boolean).join(" · "))}</span></div>
    <div class="logtabs">${LOG_VIEWS.map(tab).join("")}</div>
    ${other ? `<div class="banner warn">${esc(t("logs-other-drone", { flown: l.vehicle.label, connected: state.vehicle.label ?? "" }))}</div>` : ""}`;
}

/** Unsaved edits of every page, with Discard and Save: always in the same place. */
function saveBar() {
  const edits = state.vehicle ? pendingEdits() : [];
  if (!edits.length) return "";
  const n = new Set(edits.map((e) => e.name)).size;
  const pages = [...new Set(edits.map((e) => e.view))].map((v) => `<button class="link" data-action="go" data-view="${v}">${esc(LOG_VIEWS.includes(v) ? t("savebar-log-page", { page: navLabel(v) }) : navLabel(v))}</button>`).join(", ");
  return `<div class="savebar"><span><b>${esc(t("savebar-count", { n }))}</b> <span class="muted">${pages}${edits.some((e) => e.reboot) ? ` · ${esc(t("savebar-reboot"))}` : ""}</span></span>
    <span class="spacer"></span>
    <button class="btn" data-action="discardEdits">${esc(t("params-discard"))}</button>
    <button class="btn primary" data-action="saveEdits" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("savebar-save"))}</button></div>`;
}

function statusBar() {
  const v = state.vehicle;
  const text = (x, title = "") => (x ? `<span${title ? ` title="${esc(title)}"` : ""}>${esc(x)}</span>` : "");
  const items = v
    ? `<span data-live="traffic"></span><span data-live="load"></span>${text(v.loop_hz && t("status-loop", { v: num(v.loop_hz) }))}${text([v.firmware, v.board].filter(Boolean).join(", "), `${t("status-connected", { address: v.address })}. ${t("status-parameters", { n: v.params })}`)}${text(state.vehicleBusy)}`
    : text(t(state.connecting ? "conn-connecting" : "status-offline"));
  return `${items}<span class="spacer"></span>${state.version ? `<span>ArduTune ${esc(state.version)}</span>` : ""}`;
}

/** Where each kind of suggestion from a log shows. */
const LOG_EDIT_VIEWS = { readiness: "overview", filters: "filters", pid: "pid", pid_autotune: "pid" };
/** What a newer choice replaces: the other filter option, a port's or a switch's earlier setup. */
const editGroup = (source) => (source === "filters_quieter" ? "filters" : (/^(serial|switch|knob|osd:layout):\d+/.exec(source)?.[0].replace("knob", "switch") ?? source));

/**
 * Works out a suggested change and puts it into the save bar, compared with what the drone has now.
 * The other waiting edits count as written: a port freed there can take the receiver.
 */
async function stageChanges(source, { title = null, values = null, inputs = null, group = editGroup(source), view = LOG_EDIT_VIEWS[source] ?? state.view } = {}) {
  if (!state.vehicle) {
    if (WEB) return toast(t("toast-connect-first"), "info");
    return set({ modal: { stage: "connect", title: t("logs-use-connect-title") } });
  }
  set({ modal: null });
  const { [group]: _, ...others } = state.proposed;
  const before = state.proposed;
  state.proposed = others;
  const staged = pendingEdits().map((e) => [e.name, e.value]);
  state.proposed = before;
  try {
    const { rows, unchanged } = await invoke("prepare_changes", { source, values, inputs, staged });
    const { [group]: replaced, ...rest } = state.proposed;
    state.proposed = rest;
    // The same parameter edited elsewhere: the last choice counts, also when it is what the drone has.
    const names = new Set([...rows.map((x) => x.name), ...unchanged]);
    const undone = replaced || staged.some(([n]) => names.has(n));
    const kept = dropEdits(names);
    if (rows.length) {
      const by = (field) => Object.fromEntries(rows.map((x) => [x.name, x[field]]));
      kept.proposed[group] = { source, view, title, values: by("value"), reasons: by("reason"), reboot: rows.filter((x) => x.reboot).map((x) => x.name) };
    }
    set(kept);
    toast(rows.length ? t("logs-in-savebar", { n: rows.length }) : t(undone ? "stage-back" : "logs-already-set"), "info");
  } catch (e) {
    toast(e);
  }
}

/** Whether every one of these changes already waits in the save bar. */
const isWaiting = (changes) =>
  changes.length > 0 &&
  changes.every((c) => {
    const v = pendingValue(c.name);
    return v !== undefined && Math.abs(v - c.value) <= Math.abs(c.value) * 1e-6;
  });

/** Puts suggested changes into the save bar, or says they are there. */
function stageButton(source, { changes = null, label = t("logs-use"), primary = true } = {}) {
  const waiting = state.vehicle && (changes ? isWaiting(changes) : state.proposed[editGroup(source)]?.source === source);
  return waiting
    ? `<button class="btn" disabled>✓ ${esc(t("logs-waiting"))}</button>`
    : `<button class="btn ${primary ? "primary" : ""}" data-action="stage" data-source="${esc(source)}" ${state.vehicleBusy ? "disabled" : ""}>${esc(label)}</button>`;
}

/** What a port or a channel will do once saved, by its parameters, with a way back. */
function waitingNote(...names) {
  const [group, e] = Object.entries(state.proposed).find(([, x]) => names.some((n) => n in x.values)) ?? [];
  return e ? `<div class="waiting">${e.title ? `→ <b>${esc(e.title)}</b> ` : ""}${chip("warn", t("stage-unsaved"))} <button class="link" data-action="unstage" data-group="${esc(group)}">${esc(t("params-undo"))}</button></div>` : "";
}

/** Two columns of panels; one when there is nothing for the second. */
const panels = (left, right) => (right ? `<div class="configgrid wide"><div>${left}</div><div>${right}</div></div>` : left);

/** Pages whose line under the title says something about what's open, not what the page is for. */
const KEEP_LEAD = new Set(["welcome", "connection", "noise", "pid", "filters"]);

/** Moves a page's explanation behind a "?" next to its title. The guided setup shows it as before. */
function foldHelp(html) {
  if (KEEP_LEAD.has(state.view)) return html;
  return html.replace(/<h1>([\s\S]*?)<\/h1>\s*(<p class="lead">[\s\S]*?<\/p>)/, (_, title, lead) => {
    const label = esc(t("help-title"));
    return `<div class="pagetitle"><h1>${title}</h1><button class="help" data-action="toggleHelp" aria-expanded="${state.help}" title="${label}" aria-label="${label}">?</button></div>${state.help ? lead : ""}`;
  });
}

function badge(id) {
  if (id === "build" && state.vehicle && state.profile?.missing.length) return chip("warn", state.profile.missing.length);
  if (id === "autotune" && state.vehicle && state.autotune.view) {
    const r = state.autotune.view.readiness;
    return r === "ready" ? chip("pass", t("badge-ready")) : r === "check" ? chip("warn", t("badge-check")) : chip("fail", t("badge-not-ready"));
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

/** What each analysis says about the flight, in a line: [kind, main line, detail]. */
function summaryLine(id) {
  if (id === "recording") {
    const r = state.log.readiness;
    if (r.filter_ready && r.pid_ready) return ["pass", t("sum-recording-ok")];
    return ["warn", t(r.filter_ready ? "sum-recording-no-pid" : r.pid_ready ? "sum-recording-no-filters" : "sum-recording-none")];
  }
  const a = state.analyses[id];
  if (!a || a.loading) return ["busy", t("analysing")];
  if (a.error) return ["info", a.error];
  const r = a.data.report;
  switch (id) {
    case "diagnose":
      if (r.incidents.length) return ["fail", r.incidents[0].summary];
      return r.warnings.length ? ["warn", t("diag-none"), r.warnings.map((w) => w.title).join(" · ")] : ["pass", t("diag-none")];
    case "noise":
      return [
        "info",
        r.noise_rms_post === null
          ? t("sum-noise-raw", { before: num(r.noise_rms_pre, 1) })
          : t("sum-noise", { before: num(r.noise_rms_pre, 1), after: num(r.noise_rms_post, 1) }),
        r.findings[0],
      ];
    case "filters":
      return r.recommended
        ? ["warn", t("sum-filters-better"), t("sum-filters-delay", { now: num(r.current.delay_ms, 1), then: num(r.recommended.delay_ms, 1) })]
        : ["pass", t("filters-already-good")];
    case "pid": {
      const axes = r.axes.filter((x) => x.step).sort((x, y) => y.step.overshoot_pct - x.step.overshoot_pct);
      if (!axes.length) return ["info", t("pid-not-enough")];
      const name = (x) => (["roll", "pitch", "yaw"].includes(x.axis) ? t(`axis-${x.axis}-cap`) : x.axis);
      const over = axes[0].step.overshoot_pct;
      const shaking = r.axes.filter((x) => x.oscillation).map((x) => t("sum-step-oscillates", { axis: name(x) }));
      const main = over > 15 ? t("sum-step-over", { axis: name(axes[0]), v: num(over) }) : t("sum-step-good", { v: num(over) });
      return [over > 15 || shaking.length ? "warn" : "pass", [main, ...shaking].join(" "), axes[0].includes_autotune ? t("sum-step-autotune") : ""];
    }
  }
}

/** What to do after this flight, most important first: a crash before tuning, filters before PIDs. */
function nextSteps() {
  const report = (kind) => state.analyses[kind]?.data?.report;
  const page = (view) => `<button class="link" data-action="go" data-view="${view}">${esc(t("sum-look"))}</button>`;
  if (report("diagnose")?.incidents.length) return [`${esc(t("next-crash"))} ${page("diagnose")}`];
  const r = state.log.readiness;
  const steps = [];
  if (r.recommended_params.length) steps.push(`${esc(t("next-recording"))}<div class="actions">${stageButton("readiness")}</div>`);
  const [filters, pid] = [report("filters"), report("pid")];
  const gains = pid && (pid.suggestions.length || pid.autotune.length);
  if (filters?.recommended) steps.push(`${esc(t("next-filters"))} ${page("filters")}<div class="actions">${stageButton("filters")}</div>`);
  if (gains) steps.push(`${esc(t(filters?.recommended ? "next-pid-later" : "next-pid"))} ${page("pid")}`);
  if (steps.length) steps.push(esc(t("next-fly")));
  return steps;
}

function overview() {
  if (state.loadingLog) return busy(t("ov-reading", { file: state.loadingLog }));
  const l = state.log;
  const r = l.readiness;
  const row = (id, view, name) => {
    const [kind, main, detail] = summaryLine(id);
    const body = `<span class="summark ${kind}"></span><span><b>${esc(name)}</b><span class="summain">${esc(main)}</span>${detail ? `<span class="sumdetail">${esc(detail)}</span>` : ""}</span>`;
    return view ? `<button class="sumrow" data-action="go" data-view="${view}">${body}${svgIcon("M9 5l7 7-7 7", 16)}</button>` : `<div class="sumrow">${body}</div>`;
  };
  const pending = ["diagnose", "pid", "filters", "noise"].some((k) => !state.analyses[k] || state.analyses[k].loading);
  const steps = nextSteps();
  const checks = ["general", "vibration", "filters", "pid"]
    .map((area) => {
      const of = r.checks.filter((c) => c.area === area);
      if (!of.length) return "";
      return `<h2 style="margin-top:6px">${esc(t(`ov-area-${area}`))}</h2><ul class="checks">${of
        .map((c) => `<li><div>${chip(c.status)}</div><div><div class="title">${esc(c.title)}</div>${c.detail ? `<div class="detail">${esc(c.detail)}</div>` : ""}</div></li>`)
        .join("")}</ul>`;
    })
    .join("");
  const file = [
    r.firmware,
    t("ov-periods", { n: l.flight_periods, log: num(r.log_duration_s) }),
    t("unit-mb", { v: num(l.size_mb, 1) }),
    t("ov-messages", { n: l.messages.toLocaleString(LANG) }),
    l.file_name,
  ];
  return `
    ${
      l.truncated || l.corrupt_dropped
        ? `<div class="banner warn">${esc(l.truncated ? t("ov-truncated") : t("ov-corrupt"))}${l.corrupt_dropped ? " " + esc(t("ov-dropped", { n: l.corrupt_dropped })) : ""} ${esc(t("ov-incomplete"))}</div>`
        : ""
    }
    <div class="sumgrid">
      <div class="card"><h2>${esc(t("sum-title"))}</h2>
        ${row("diagnose", "diagnose", navLabel("diagnose"))}
        ${row("noise", "noise", navLabel("noise"))}
        ${row("filters", "filters", navLabel("filters"))}
        ${row("pid", "pid", navLabel("pid"))}
        ${row("recording", null, t("sum-recording"))}
      </div>
      <div class="card"><h2>${esc(t("sum-next"))}</h2>
        ${steps.length ? `<ol class="nextsteps">${steps.map((x) => `<li>${x}</li>`).join("")}</ol>` : pending ? "" : `<p>${esc(t("next-nothing"))}</p>`}
        ${pending ? busy(t("analysing")) : ""}
      </div>
    </div>
    ${recommendations(r)}
    ${r.flight_plan.length ? `<div class="card"><h2>${esc(t("ov-next-flight"))}</h2><ol>${r.flight_plan.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>` : ""}
    <p class="muted">${esc(file.filter(Boolean).join(" · "))} <button class="link" data-action="toggleChecks" aria-expanded="${state.showChecks}">${esc(t(state.showChecks ? "sum-hide-checks" : "sum-show-checks"))}</button></p>
    ${state.showChecks ? `<div class="card">${checks}</div>` : ""}`;
}

function recommendations(r) {
  if (!r.recommended_params.length) return "";
  return `<div class="card">
    <h2>${esc(t("ov-set-before"))}</h2>
    <table><tr><th>${esc(t("fw-parameter"))}</th><th class="num">${esc(t("ov-in-log"))}</th><th class="num">${esc(t("ov-set-to"))}</th><th>${esc(t("ov-why"))}</th></tr>
    ${r.recommended_params
      .map((p) => `<tr><td class="mono">${esc(p.name)}</td><td class="num">${p.current === null ? "–" : fmt(p.current)}</td><td class="num new">${fmt(p.value)}</td><td>${esc(p.reason)}</td></tr>`)
      .join("")}</table>
    <div class="actions">${stageButton("readiness")}
    <span class="hint">${esc(t("ov-checked-again"))}</span></div>
  </div>`;
}

/** Shared loading / error wrapper for the analysis views. */
function analysisView(kind, render) {
  const a = state.analyses[kind];
  if (!a || a.loading) return busy(t("analysing"));
  if (a.error) return `<div class="banner warn">${esc(a.error)}</div><button class="btn" data-action="retry" data-kind="${kind}">${esc(t("try-again"))}</button>`;
  return render(a.data.report, a.data.svg);
}

function findingBlock(f, n) {
  const level = ["high", "medium", "low"].includes(f.confidence) ? t(`confidence-${f.confidence}`) : f.confidence;
  return `<div class="finding ${esc(f.confidence)}">
    <div>${n ? `${n}. ` : ""}${chip(f.confidence === "high" ? "fail" : f.confidence === "medium" ? "warn" : "info", level)} <span class="title">${esc(f.title)}</span></div>
    ${list(f.evidence)}
    ${f.advice ? `<div class="advice"><b>${esc(t("what-to-do"))}</b> ${esc(f.advice)}</div>` : ""}
  </div>`;
}

function diagnoseView(d) {
  const incidents = d.incidents
    .map(
      (inc, i) => `<div class="card">
      <h2>${esc(t("diag-incident", { n: i + 1 }))}${inc.mode ? ` · ${esc(inc.mode)}` : ""}</h2>
      <p>${esc(inc.summary)}</p>
      ${inc.findings.length ? `<h2 style="margin-top:18px">${esc(t("diag-causes"))}</h2>${inc.findings.map((f, j) => findingBlock(f, j + 1)).join("")}` : ""}
      <h2 style="margin-top:18px">${esc(t("diag-timeline"))}</h2>
      <table>${inc.timeline.map((e) => `<tr><td class="num" style="width:90px">${esc(t("unit-s", { v: num(e.time_s, 2) }))}</td><td>${esc(e.text)}</td></tr>`).join("")}</table>
      ${inc.ruled_out.length ? `<h2 style="margin-top:18px">${esc(t("diag-ruled-out"))}</h2>${list(inc.ruled_out)}` : ""}
    </div>`,
    )
    .join("");
  return `
    <p class="lead">${esc(t("diag-lead"))}</p>
    ${d.incidents.length ? incidents : `<div class="banner pass">${esc(t("diag-none"))}</div>`}
    ${d.warnings.length ? `<div class="card"><h2>${esc(t("diag-other"))}</h2>${d.warnings.map((w) => findingBlock(w)).join("")}</div>` : ""}`;
}

function peakClass(c, blades = null) {
  switch (c.kind) {
    case "motor_harmonic":
      return `${t("peak-motor", { n: c.harmonic })}${c.harmonic === blades ? " · " + t("peak-blade-pass") : ""}${c.tracks_rpm === true ? " " + t("peak-tracks-rpm") : ""}`;
    case "fixed_frequency":
      return t("peak-fixed");
    case "control_band":
      return t("peak-control");
    default:
      return t("peak-unclassified");
  }
}

function noiseView(r, svg) {
  const yesNo = (v) => (v === true ? chip("pass", t("yes")) : v === false ? chip("warn", t("no")) : "–");
  const reduction = r.noise_rms_post ? 20 * Math.log10(r.noise_rms_pre / Math.max(r.noise_rms_post, 1e-9)) : null;
  const hz = (v) => t("unit-hz", { v: num(v) });
  const db = (v) => t("unit-db", { v: num(v) });
  const degs = (v) => `${num(v, 1)} ${t("unit-degs")}`;
  const axis = (a) => (["roll", "pitch", "yaw"].includes(a) ? t(`axis-${a}`) : a);
  return `
    <p class="lead">${esc(t(r.source === "raw_imu" ? "noise-lead-raw" : "noise-lead-batch", { rate: num(r.sample_rate_hz), selection: r.selection }))}</p>
    <div class="stats">
      ${stat(t("noise-before"), esc(degs(r.noise_rms_pre)), esc(t("noise-above-30")))}
      ${r.noise_rms_post !== null ? stat(t("noise-after"), esc(degs(r.noise_rms_post)), esc(t("noise-db-less", { v: num(reduction) }))) : ""}
      ${r.hover_motor_hz ? stat(t("noise-motor-hover"), esc(hz(r.hover_motor_hz)), r.hover_motor_hz_by_motor.map(([m, f]) => `M${m} ${num(f)}`).join(" · ")) : ""}
    </div>
    ${r.findings.length ? `<div class="card"><h2>${esc(t("noise-findings"))}</h2>${list(r.findings)}</div>` : ""}
    ${svg ? `<div class="plot">${svg}</div>` : ""}
    <div class="card"><h2>${esc(t("noise-peaks"))}</h2>
      ${
        r.peaks.length
          ? `<table><tr><th class="num">${esc(t("noise-freq"))}</th><th class="num">${esc(t("noise-above-floor"))}</th><th>${esc(t("noise-axis"))}</th><th>${esc(t("noise-what"))}</th><th class="num">${esc(t("noise-filters-remove"))}</th><th>${esc(t("noise-notched"))}</th></tr>
        ${r.peaks
          .map(
            (p) => `<tr><td class="num">${esc(hz(p.freq_hz))}</td><td class="num">${esc(db(p.prominence_db))}</td><td>${esc(axis(p.axis))}</td><td>${esc(peakClass(p.class, r.blades))}</td>
            <td class="num">${p.filter_reduction_db === null ? "–" : esc(db(p.filter_reduction_db))}</td><td>${yesNo(p.notch_covered)}</td></tr>`,
          )
          .join("")}</table>`
          : `<div class="muted">${esc(t("noise-no-peaks"))}</div>`
      }
    </div>
    <div class="card"><h2>${esc(t("noise-notch"))}</h2>
      ${
        r.notches.length
          ? r.notches
              .map(
                (n) =>
                  `<div><code>${esc(n.name)}</code> ${esc(n.mode)} · ${esc(t("noise-notch-detail", { centre: n.hover_center_hz ? hz(n.hover_center_hz) : "?", bandwidth: n.bandwidth_hz ? hz(n.bandwidth_hz) : "?", harmonics: n.harmonics.join(", ") }))}</div>`,
              )
              .join("")
          : `<div class="muted">${esc(t("noise-notch-none"))}</div>`
      }
    </div>
    ${r.notes.length ? `<div class="card"><h2>${esc(t("notes"))}</h2>${list(r.notes)}</div>` : ""}`;
}

function changesTable(changes, reasons = false) {
  return `<table class="changes"><tr><th>${esc(t("col-parameter"))}</th><th class="num">${esc(t("col-current"))}</th><th></th><th class="num">${esc(t("col-proposed"))}</th></tr>
    ${changes
      .map(
        (c) =>
          `<tr><td><span class="mono">${esc(c.name)}</span>${reasons && c.reason ? `<div class="muted">${esc(c.reason)}</div>` : ""}</td><td class="num">${c.current === null ? esc(t("unset")) : fmt(c.current)}</td><td class="arrow">→</td><td class="num new">${fmt(c.value)}</td></tr>`,
      )
      .join("")}</table>`;
}

function filtersView(r, svg) {
  const cells = (e) => `<td class="num">${num(e.noise_rms, 2)} ${esc(t("unit-degs"))}</td><td class="num">${num(e.lag_deg)}°</td><td class="num">${esc(ms(e.delay_ms))}</td><td>${esc(e.description)}</td>`;
  const row = (label, e, tag = "") => (e ? `<tr><td><b>${esc(label)}</b> ${tag}</td>${cells(e)}</tr>` : "");
  const n = r.frontier.length;
  const picks = [...new Set([0, 1, 2, 3, 4, 5].map((i) => Math.round((i * (n - 1)) / 5)))].filter((i) => n > 2 && i < n);
  const use = (source, primary) => `<div class="actions">${stageButton(source, { primary: primary })}</div>`;
  return `
    <p class="lead">${esc(t("filters-lead", { hz: num(r.lag_ref_hz) }))}</p>
    ${
      r.validation
        ? `<div class="banner ${r.validation.rms_error_db < 4 ? "pass" : "warn"}">${esc(t("filters-validation", { db: num(r.validation.rms_error_db, 1), lo: num(r.validation.band_hz[0]), hi: num(r.validation.band_hz[1]) }))}</div>`
        : `<div class="banner info">${esc(t("filters-no-validation"))}</div>`
    }
    <div class="card">
      <table><tr><th></th><th class="num">${esc(t("filters-noise-45"))}</th><th class="num">${esc(t("filters-phase-lag"))}</th><th class="num">${esc(t("filters-delay"))}</th><th>${esc(t("filters-settings"))}</th></tr>
        ${row(t("plot-current-ui"), r.current)}
        ${row(t("plot-recommended-ui"), r.recommended, chip("pass", t("filters-same-noise")))}
        ${row(t("plot-quieter-ui"), r.quieter, chip("info", t("filters-less-noise")))}
      </table>
    </div>
    ${
      r.recommended
        ? `<div class="card"><h2>${esc(t("filters-recommended-changes"))}</h2>${changesTable(r.changes)}${use("filters", true)}</div>`
        : `<div class="banner pass">${esc(t("filters-already-good"))}</div>`
    }
    ${r.quieter_changes.length ? `<div class="card"><h2>${esc(t("filters-quieter-option"))}</h2>${changesTable(r.quieter_changes)}${use("filters_quieter", false)}</div>` : ""}
    ${svg ? `<div class="plot">${svg}</div>` : ""}
    ${
      picks.length
        ? `<div class="card"><h2>${esc(t("filters-other"))}</h2><p class="muted" style="margin-top:0">${esc(t("filters-other-sub"))}</p>
        <table><tr><th class="num">${esc(t("filters-noise"))}</th><th class="num">${esc(t("filters-lag"))}</th><th class="num">${esc(t("filters-delay"))}</th><th>${esc(t("filters-settings"))}</th></tr>
        ${picks.map((i) => `<tr>${cells(r.frontier[i])}</tr>`).join("")}
        </table></div>`
        : ""
    }
    ${r.notes.length ? `<div class="card"><h2>${esc(t("notes"))}</h2>${list(r.notes)}</div>` : ""}
    <div class="banner info">${esc(t("filters-caution"))}</div>`;
}

function axisCard(a) {
  const g = a.gains;
  const s = a.step;
  const fltd = g.fltd === null ? "–" : g.fltd === 0 ? t("at-off") : t("unit-hz", { v: fmt(g.fltd) });
  const over = s ? (s.overshoot_pct > 25 ? "fail" : s.overshoot_pct > 15 ? "warn" : "pass") : null;
  const name = ["roll", "pitch", "yaw"].includes(a.axis) ? t(`axis-${a.axis}-cap`) : a.axis;
  return `<div class="card">
    <h2>${esc(name)} ${s ? chip(over, t("pid-overshoot-chip", { v: num(s.overshoot_pct) })) : ""} ${a.includes_autotune ? chip("warn", t("pid-includes-autotune")) : ""}</h2>
    <div class="muted" style="margin-bottom:10px">P ${fmt(g.p)} · I ${fmt(g.i)} · D ${fmt(g.d)} · FF ${fmt(g.ff)} · ${esc(t("pid-d-filter"))} ${esc(fltd)} · SMAX ${fmt(g.smax)} · ${esc(t("pid-angle-p"))} ${fmt(g.angle_p)}</div>
    ${
      s
        ? `<dl class="kv">
        <dt>${esc(t("pid-rise"))}</dt><dd>${esc(ms(s.rise_ms))}</dd>
        <dt>${esc(t("pid-delay"))}</dt><dd>${esc(ms(s.delay_ms))}</dd>
        <dt>${esc(t("pid-settles"))}</dt><dd>${esc(ms(s.settling_ms))}</dd>
        <dt>${esc(t("pid-reaches"))}</dt><dd>${esc(t("pid-of-target", { v: num(s.steady_state * 100) }))}</dd>
        <dt>${esc(t("pid-d-noise"))}</dt><dd>${num(a.terms.d_noise_share * 100)}%</dd>
        <dt>${esc(t("pid-windows"))}</dt><dd>${s.windows}</dd>
      </dl>`
        : `<div class="muted">${esc(t("pid-not-enough"))}</div>`
    }
    ${a.findings.length ? `<div style="margin-top:10px">${list(a.findings)}</div>` : ""}
  </div>`;
}

function pidView(r) {
  const chart = stepChart(r.axes, r.response_s);
  const card = (title, body) => `<div class="card"><h2>${esc(title)}</h2>${body}</div>`;
  const suggested = r.suggestions.length
    ? card(
        t("suggested-changes"),
        `${changesTable(r.suggestions, true)}<div class="actions">${stageButton("pid")}
        ${state.vehicle ? `<button class="btn" data-action="go" data-view="pids">${esc(t("pids-edit"))}</button>` : ""}</div><p class="note">${esc(t("pid-small-steps"))}</p>`,
      )
    : "";
  const autotune = r.autotune.length ? card(t("pid-autotune-unsaved"), `${changesTable(r.autotune, true)}<div class="actions">${stageButton("pid_autotune", { primary: false })}</div>`) : "";
  return `
    <p class="lead">${esc(t("pid-lead", { rate: num(r.sample_rate_hz) }))}</p>
    ${panels(card(t("pids-step"), `${chart}${stepKey(r)}`) + (suggested ? autotune : ""), suggested || autotune)}
    <div class="grid">${r.axes.map(axisCard).join("")}</div>
    ${r.notes.length ? card(t("notes"), list(r.notes)) : ""}
    <div class="banner info">${esc(t("pid-caution"))}</div>`;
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

/** Places the drone's logs among its flights here, newest first. The drone numbers its logs from the
 * oldest, so one not downloaded belongs before the first flight here with a lower number or an earlier date. */
function mergeDroneLogs(flights, logs) {
  const kept = new Map(logs.filter((x) => x.downloaded).map((x) => [x.downloaded, x]));
  const paths = new Set(flights.map((f) => f.path));
  const known = flights.filter((f) => kept.has(f.path));
  const before = new Map();
  const left = [];
  for (const x of [...logs].reverse()) {
    if (paths.has(x.downloaded)) continue;
    const next = flights.find((f) => kept.get(f.path)?.id < x.id || (x.date && f.when && f.when < x.date)) ?? (known.length ? null : flights[0]);
    if (next) before.set(next.path, [...(before.get(next.path) ?? []), x]);
    else left.push(x);
  }
  return { before, left, kept };
}

/** What can be done with the list, under the first table. */
function flightActions(flights, onDrone) {
  const busyNow = state.historyBusy || state.vehicleBusy;
  const n = state.compare.selected.length;
  const left = onDrone.filter((x) => !x.downloaded).length;
  const note =
    n === 1 ? t("logs-tick-more") : n ? "" : left ? t("logs-left-on-drone", { n: left }) : !state.vehicle && !WEB ? t("logs-connect-to-see") : flights > 1 ? t("logs-tick-two") : "";
  const l = state.log;
  const what = l ? flightTitle(l) : null;
  return `<div class="actions">
      ${n >= 2 ? `<button class="btn primary" data-action="goCompare">${esc(t("logs-compare-n", { n }))}</button>` : ""}
      <button class="btn" data-action="pickLog">${esc(t("header-open-log"))}</button>
      ${WEB ? "" : `<button class="btn" data-action="importLog" title="${esc(t("history-add-hint"))}">${esc(t("history-add-log"))}</button>`}
      <button class="btn" data-action="refreshLogs" ${busyNow || (WEB && !state.vehicle) ? "disabled" : ""}>${esc(t("history-refresh"))}</button>
      ${n ? `<button class="btn danger" data-action="askDeleteLogs">${esc(t("logs-delete-ticked", { n }))}</button>` : ""}
      ${note ? `<span class="muted">${esc(note)}</span>` : ""}
      ${n ? `<button class="link" data-action="compareClear">${esc(t("clear"))}</button>` : ""}
    </div>
    <p class="note">${
      l
        ? `${esc(t("logs-open-now", { what: [what.title, ...what.info].filter(Boolean).join(" · ") }))} <button class="link" data-action="go" data-view="overview">${esc(t("logs-back-to-it"))}</button> · <button class="link" data-action="closeLog">${esc(t("navlog-close"))}</button>`
        : `<button class="link" data-action="openSample">${esc(t("welcome-sample"))}</button>`
    }</p>`;
}

/** One drone's flights, newest first, with the logs still on it. */
function flightsCard(g, onDrone, after) {
  const connected = g.connected && !!state.vehicle;
  const here = connected ? mergeDroneLogs(g.flights, onDrone) : { before: new Map(), left: [], kept: new Map() };
  const off = state.vehicleBusy ? "disabled" : "";
  const when = (x) => esc(x ? `${x} UTC` : t("no-gps-time"));
  const openIt = (path) => `<button class="btn" data-action="openHistoryLog" data-path="${esc(path)}">${esc(t("vlogs-open"))}</button>`;
  const droneRow = (x) => `<tr class="ondrone"><td><input type="checkbox" disabled aria-label="${esc(t("history-compare-title"))}"></td><td class="muted">–</td><td>${when(x.date)}</td><td class="muted">${esc(t("unit-mb", { v: num(x.size_mb, 1) }))}</td>
      <td>${chip("info", t("logs-on-drone"))} <span class="muted">${esc(t("vlogs-log-n", { id: x.id }))}</span></td>
      <td class="num nowrap">${x.downloaded ? openIt(x.downloaded) : `<button class="btn" data-action="downloadLog" data-id="${x.id}" ${off}>${esc(t("vlogs-download-open"))}</button>`} <button class="btn danger" data-action="askDelete" data-id="${x.id}" title="${esc(t("logs-delete-from-drone"))}" ${off}>${esc(t("delete"))}</button></td></tr>`;
  const rows =
    g.flights
      .map((f, i) => {
        const copy = here.kept.get(f.path);
        const changed = f.changes.length + (f.build_changes?.length ?? 0);
        const was = [f.summary.autotune ? "AutoTune" : "", t(!g.flights[i + 1] ? "logs-was-first" : changed ? "logs-was-changes" : "logs-was-same", { n: changed })].filter(Boolean).join(", ");
        const boot = f.summary.boot_count ? `${t("history-boot", { n: f.summary.boot_count, after: minutes(f.summary.after_boot_s) })} · ` : "";
        return `${(here.before.get(f.path) ?? []).map(droneRow).join("")}<tr class="${state.log?.path === f.path ? "current" : ""}" title="${esc(boot + f.file_name)}">
          <td><input type="checkbox" data-cmp="${esc(f.path)}" aria-label="${esc(`${t("history-compare-title")}: ${t("logs-flight-n", { n: f.number })}`)}" ${state.compare.selected.includes(f.path) ? "checked" : ""}></td>
          <td><b>${f.number}</b></td><td>${when(f.when)}</td><td>${minutes(f.summary.flight_s)}</td>
          <td>${esc(was[0].toUpperCase() + was.slice(1))}${copy ? `<div class="muted">${esc(t("logs-also-on-drone"))}</div>` : ""}</td>
          <td class="num nowrap">${openIt(f.path)} <button class="btn danger" data-action="askDeleteLogs" data-path="${esc(f.path)}">${esc(t("delete"))}</button></td></tr>`;
      })
      .join("") + here.left.map(droneRow).join("");
  const name = g.id
    ? ` <button class="link" data-action="askNameDrone" data-uid="${esc(g.id)}" data-from-log="${g.from_log}" data-board="${esc(g.board ?? "")}" data-name="${esc(g.named ? g.label : "")}">${esc(t(g.named ? "history-rename" : "history-name"))}</button>`
    : "";
  return `<div class="card"><h2 title="${esc(g.board ?? "")}">${esc(t("logs-flights-of", { drone: g.label }))} ${connected ? chip("pass", t("history-connected")) : ""}${name}</h2>
    ${g.id || g.fresh ? "" : `<p class="note">${esc(t("history-no-id"))}</p>`}
    ${
      rows
        ? `<div class="scroll-x"><table class="flights"><thead><tr><th scope="col">${esc(t("logs-col-compare"))}</th><th scope="col">${esc(t("history-flight"))}</th><th scope="col">${esc(t("logs-col-when"))}</th><th scope="col">${esc(t("logs-col-length"))}</th><th scope="col">${esc(t("logs-col-what"))}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
        : `<p class="muted">${esc(t(state.vehicleLogs ? "vlogs-none" : "vlogs-no-list"))}</p>`
    }
    ${connected && onDrone.length ? `<p class="note">${esc(t("logs-drone-total", { n: onDrone.length, size: num(onDrone.reduce((a, x) => a + x.size_mb, 0)) }))} <button class="link quiet" data-action="askErase" ${off}>${esc(t("vlogs-erase-all"))}</button></p>` : ""}
    ${after}</div>`;
}

/** How a drone's numbers went from flight to flight, and what was changed in between. */
function trendsCard(g) {
  const flights = g.flights;
  if (flights.length < 2) return "";
  const oldest = [...flights].reverse();
  const metric = (label, unit, get, digits = 0) => {
    const vals = oldest.map(get);
    const latest = vals[vals.length - 1];
    return `<div class="metric"><div class="label">${esc(label)}</div><div class="value">${latest === null || latest === undefined ? "–" : `${num(latest, digits)}<span class="unit"> ${esc(unit)}</span>`}</div>${sparkline(vals)}</div>`;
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
      const osc = s.axes.filter((a) => a.oscillation_hz).map((a) => `${t(`axis-${a.axis}`)} ${t("unit-hz", { v: num(a.oscillation_hz) })}`);
      const changes = f.changes.length
        ? `<button class="link" data-action="toggleChanges" data-path="${esc(f.path)}" aria-expanded="${state.historyOpen.has(f.path)}">${esc(t("history-n-changes", { n: f.changes.length }))}</button>`
        : `<span class="muted">${esc(t(prev ? "history-none" : "history-first"))}</span>`;
      return `<tr><td><b>${f.number}</b></td>
        <td class="num">${cell(s.vibration, prev?.summary.vibration)}</td>
        <td class="num">${cell(s.noise_pre, prev?.summary.noise_pre, 1)} → ${cell(s.noise_post, prev?.summary.noise_post, 1)}</td>
        <td class="num">${axes}${osc.length ? `<div class="warn-text">${esc(t("history-oscillation", { list: osc.join(", ") }))}</div>` : ""}</td>
        <td>${changes}${f.build_changes?.length ? `<div class="build-change">${esc(t("history-build", { list: f.build_changes.join("; ") }))}</div>` : ""}</td></tr>
        ${
          state.historyOpen.has(f.path)
            ? `<tr class="note"><td colspan="5"><table class="changes"><tr><th>${esc(t("fw-parameter"))}</th><th class="num">${esc(t("fw-before-col"))}</th><th></th><th class="num">${esc(t("history-this-flight"))}</th></tr>${f.changes
                .map(([n, b, a]) => `<tr><td class="mono">${esc(n)}</td><td class="num">${fmt(b)}</td><td class="arrow">→</td><td class="num new">${fmt(a)}</td></tr>`)
                .join("")}</table></td></tr>`
            : ""
        }`;
    })
    .join("");
  return `<div class="card"><h2>${esc(t("logs-trends-of", { drone: g.label }))}</h2>
    <div class="metrics">
      ${metric(t("history-vibration"), t("unit-ms2"), (f) => f.summary.vibration)}
      ${metric(t("history-noise-after"), t("unit-degs"), (f) => f.summary.noise_post, 1)}
      ${metric(t("history-worst-overshoot"), "%", worstOvershoot)}
    </div>
    <div class="scroll-x"><table>
      <tr><th>${esc(t("history-flight"))}</th><th class="num">${esc(t("history-vibration"))}<div class="muted">${esc(t("unit-ms2"))}</div></th><th class="num">${esc(t("history-noise"))}<div class="muted">${esc(t("history-noise-sub"))}</div></th><th class="num">${esc(t("history-overshoot"))}<div class="muted">${esc(t("history-overshoot-sub"))}</div></th><th>${esc(t("history-tuning-changes"))}</th></tr>
      ${rows}
    </table></div></div>`;
}

/** The plain list of flights first; the logging switch and the trends after it. */
function historyView() {
  const head = `<h1>${esc(navLabel("logs"))}</h1><p class="lead">${esc(t(WEB ? "logs-lead-web" : "logs-lead"))}</p>`;
  const onDrone = state.vehicle ? (state.vehicleLogs ?? []) : [];
  const read = state.history ?? [];
  // The connected drone comes first and always has its card, also before its first download.
  const mine = state.vehicle ? read.find((g) => g.connected) : null;
  const own = state.vehicle ? (mine ?? { id: null, label: state.vehicle.label ?? state.vehicle.kind, board: state.vehicle.board, connected: true, flights: [], fresh: true }) : null;
  const groups = [...(own ? [own] : []), ...read.filter((g) => g !== mine)];
  const top = head + (state.vehicleBusy ? busy(state.vehicleBusy) : "") + (state.history && state.historyBusy ? busy(t("history-reading-new")) : "");
  const actions = flightActions(read.reduce((a, g) => a + g.flights.length, 0), onDrone);
  if (!groups.length) {
    if (!state.history && !WEB) return top + busy(t("history-reading"));
    return top + `<div class="card"><p>${esc(t(WEB ? "logs-none-web" : "logs-none"))}</p><button class="btn primary" data-action="go" data-view="connection">${esc(t("connect-ellipsis"))}</button>${actions}</div>`;
  }
  return top + groups.map((g, i) => flightsCard(g, onDrone, i ? "" : actions) + (g === own ? loggingCard() : "") + trendsCard(g)).join("");
}

/** Asks for a name for a new vehicle; offers renaming a named one. */
function nameCard(v) {
  if (!v.uid) return `<div class="banner info">${esc(t("name-no-uid", { id: v.system_id }))}</div>`;
  if (v.name)
    return `<div class="actions" style="margin-top:-6px"><button class="link" data-action="askNameDrone" data-uid="${esc(v.uid)}" data-name="${esc(v.name)}">${esc(t("name-rename"))}</button></div>`;
  return `<div class="card"><h2>${esc(t("name-title"))}</h2>
      <p class="muted">${esc(t("name-why"))}</p>
      <div class="actions" style="margin-top:0">
        <input type="text" id="droneNameInline" spellcheck="false" maxlength="40" placeholder="${esc(t("name-placeholder"))}">
        <button class="btn primary" data-action="saveDroneName" data-uid="${esc(v.uid)}">${esc(t("save"))}</button>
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
        <button class="btn" data-action="go" data-view="history">${esc(navLabel("logs"))}</button>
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

/** Whether the drone records what tuning needs, and the switch for it. */
function loggingCard() {
  const l = state.logging;
  if (!l) return "";
  const off = state.vehicleBusy ? "disabled" : "";
  const option = (mode, label, title) =>
    `<button class="${l.mode === mode ? "on" : ""}" ${l.mode === mode ? "disabled" : `data-action="write" data-source="logging:${mode}" data-title="${esc(title)}" ${off}`}>${esc(label)}</button>`;
  return `<div class="card loggingcard"><b>${esc(t("logging-title"))}</b> <span class="seg">${option("tuning", t("logging-tuning"), t("logging-tuning-title"))}${option("normal", t("logging-normal"), t("logging-normal-title"))}</span>
    ${l.mode === "partial" ? chip("warn", t("badge-mixed")) : ""} <span class="muted">${esc(l.summary)}</span>
    ${state.help ? `<p class="muted">${esc(t(l.mode === "tuning" ? "logging-switch-back" : "logging-why-tuning"))} ${esc(t("logging-review"))}</p>` : ""}</div>`;
}

function paramValueText(row, v) {
  const named = row.doc?.values?.find(([x]) => x === v);
  const units = row.doc?.units ? ` ${row.doc.units}` : "";
  return named && !row.doc?.bits?.length ? `${fmt(v)} <span class="muted">${esc(named[1])}</span>` : `${fmt(v)}${esc(units)}`;
}

function paramEditor(row) {
  const d = row.doc;
  const staged = pendingValue(row.name);
  const v = staged ?? row.value;
  let input;
  if (d?.bits?.length) {
    input = `<div class="bits">${d.bits
      .map(([b, n]) => `<label><input type="checkbox" data-pbit="${b}" ${Math.floor(v / 2 ** b) % 2 ? "checked" : ""}> ${b}: ${esc(n)}</label>`)
      .join("")}</div>`;
  } else if (d?.values?.length) {
    const known = d.values.some(([x]) => x === v);
    input = `<select id="pval">${known ? "" : `<option value="${v}" selected>${esc(t("params-not-documented", { v: fmt(v) }))}</option>`}${d.values
      .map(([x, n]) => `<option value="${x}" ${x === v ? "selected" : ""}>${fmt(x)}: ${esc(n)}</option>`)
      .join("")}</select>`;
  } else {
    input = `<input type="text" id="pval" value="${fmt(v)}" spellcheck="false" inputmode="decimal">${d?.units ? ` <span class="muted">${esc(d.units)}</span>` : ""}`;
  }
  const facts = [
    d?.range ? esc(t("params-range", { lo: fmt(d.range[0]), hi: fmt(d.range[1]) })) : null,
    d?.step ? esc(t("params-step", { v: fmt(d.step) })) : null,
    row.default !== null ? esc(t("params-default-value", { v: fmt(row.default) })) : null,
    row.integer ? esc(t("params-whole")) : null,
    d?.reboot ? `<b>${esc(t("params-reboot"))}</b>` : null,
    d?.readonly ? `<b>${esc(t("params-readonly"))}</b>` : null,
  ].filter(Boolean);
  return `<tr class="editor"><td colspan="4">
    ${d ? `<div><b>${esc(d.name)}</b></div><p style="margin:4px 0 8px">${esc(d.desc)}</p>` : `<p class="muted">${esc(t("params-no-doc"))}</p>`}
    ${facts.length ? `<div class="muted" style="margin-bottom:8px">${facts.join(" · ")}</div>` : ""}
    ${input}
    <div class="actions">
      <button class="btn primary" data-action="stageParam" data-name="${esc(row.name)}" ${d?.readonly ? "disabled" : ""}>${esc(t("params-stage"))}</button>
      ${row.default !== null && row.default !== row.value ? `<button class="btn" data-action="defaultParam" data-name="${esc(row.name)}" data-value="${row.default}">${esc(t("params-stage-default", { v: fmt(row.default) }))}</button>` : ""}
      ${staged !== undefined ? `<button class="btn" data-action="unstageParam" data-name="${esc(row.name)}">${esc(t("params-undo"))}</button>` : ""}
    </div>
  </td></tr>`;
}

function allParamsView() {
  const head = `<h1>${esc(navLabel("allparams"))}</h1><p class="lead">${esc(t("params-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-params"));
  const pt = state.ptable;
  if (!pt) return head + (state.vehicleBusy ? busy(state.vehicleBusy) : `<button class="btn primary" data-action="loadParams">${esc(t("params-read"))}</button>`);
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
  const rows = shown
    .map((r) => {
      const changed = r.default !== null && r.default !== r.value;
      const s = pendingValue(r.name);
      return `<tr class="prow ${state.popen === r.name ? "open" : ""}" data-action="openParam" data-name="${esc(r.name)}">
        <td class="mono">${esc(r.name)}${changed ? ` <span class="dot on" title="${esc(t("params-changed-title"))}"></span>` : ""}</td>
        <td class="num">${s !== undefined ? `<s class="muted">${fmt(r.value)}</s> <b class="new">${fmt(s)}</b>` : paramValueText(r, r.value)}</td>
        <td class="num muted">${r.default === null ? "–" : fmt(r.default)}</td>
        <td>${esc(r.doc?.name ?? "")}</td></tr>${state.popen === r.name ? paramEditor(r) : ""}`;
    })
    .join("");
  return `${head}
    <div class="card ptools">
      <input type="text" id="psearch" value="${esc(f.text)}" placeholder="${esc(t("params-search"))}" spellcheck="false" autocomplete="off">
      <select data-pfilter="group"><option value="">${esc(t("params-all-groups"))}</option>${groups.map((g) => `<option ${g === f.group ? "selected" : ""}>${esc(g)}</option>`).join("")}</select>
      <label><input type="checkbox" data-pfilter="changed" ${f.changed ? "checked" : ""}> ${esc(t("params-changed"))}</label>
      <label><input type="checkbox" data-pfilter="standard" ${f.standard ? "checked" : ""}> ${esc(t("params-hide-advanced"))}</label>
      <button class="btn" data-action="loadParams" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("params-reload"))}</button>
    </div>
    ${state.vehicleBusy ? busy(state.vehicleBusy) : ""}
    ${pt.has_defaults ? "" : `<div class="banner info">${esc(t("params-no-defaults"))}</div>`}
    <div class="card" style="padding:6px 10px">
      <table class="ptable"><tr><th>${esc(t("params-name"))}</th><th class="num">${esc(t("params-value"))}</th><th class="num">${esc(t("params-default"))}</th><th>${esc(t("params-what"))}</th></tr>${rows}</table>
      <div class="muted" style="padding:8px">${esc(matches.length > shown.length ? t("params-showing", { shown: shown.length, n: matches.length }) : t("params-count", { n: matches.length, all: pt.rows.length }))}
        ${esc(t("params-docs", { date: pt.docs_fetched }))}</div>
    </div>`;
}

function firmwareView() {
  const head = `<h1>${esc(navLabel("firmware"))}</h1><p class="lead">${esc(t("fw-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-firmware"));
  const fw = state.fw;
  if (!fw) return head + (state.vehicleBusy ? busy(state.vehicleBusy) : `<button class="btn primary" data-action="loadFirmware">${esc(t("fw-read"))}</button>`);
  const r = state.releases;
  const releases =
    r === "loading"
      ? busy(t("fw-checking-site"))
      : Array.isArray(r)
        ? `<table><tr><th>${esc(t("fw-channel"))}</th><th>${esc(t("fw-version"))}</th><th></th><th></th></tr>${r
            .map((x) => {
              const what = ["stable", "beta", "latest"].includes(x.channel) ? t(`fw-channel-${x.channel}`) : x.channel;
              const ver = x.error ? `<span class="muted">${esc(t("fw-couldnt-check", { error: x.error }))}</span>` : x.version ? esc(x.version) : `<span class="muted">${esc(t("fw-no-build"))}</span>`;
              return `<tr><td>${esc(what)}</td><td>${ver}</td><td>${x.newer ? chip("pass", t("fw-newer")) : x.version && x.version === fw.version ? chip("info", t("fw-installed")) : ""}</td>
                <td class="num">${x.version ? `<button class="btn ${x.channel === "stable" && x.newer ? "primary" : ""}" data-action="installRelease" data-channel="${x.channel}" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("fw-install"))}</button>` : ""}</td></tr>`;
            })
            .join("")}</table>`
        : `<p class="muted" style="margin:0">${esc(t("fw-offline"))}</p>`;
  const build = fw.version?.includes("dev") ? t("fw-build-dev") : fw.version?.includes("beta") ? "beta" : t("fw-build-release");
  return `${head}
    <div class="stats">
      ${stat(t("fw-firmware"), esc(fw.version ?? t("unknown")), esc(fw.description ?? ""))}
      ${stat(t("fw-board"), esc(fw.board ?? t("unknown")), fw.board_id ? esc(t("fw-board-id", { id: fw.board_id })) : "")}
      ${stat(t("fw-build"), esc(fw.git_hash ?? "–"), esc(build))}
    </div>
    <div class="card"><h2>${esc(fw.board ? t("fw-releases-for", { board: fw.board }) : t("fw-releases-this"))}</h2>${releases}
      <div class="actions">
        ${Array.isArray(r) ? "" : `<button class="btn primary" data-action="checkReleases" ${!fw.board ? "disabled" : ""}>${esc(t("fw-check-updates"))}</button>`}
        <button class="btn" data-action="pickFirmware" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("fw-from-file"))}</button>
        <span class="hint">${esc(t("fw-file-hint"))}</span>
      </div>
    </div>
    ${fw.banner?.length ? `<div class="card"><h2>${esc(t("fw-banner"))}</h2>${list(fw.banner)}</div>` : ""}`;
}

// ---------- live status ----------

/** What the drone reports now. Kept out of `state`: it changes many times a second and is painted
 *  into the page in place, so buttons and text fields aren't replaced under the pointer. */
const live = { data: null, texts: [], since: 0, uid: null, polling: false, filter: "" };
const LIVE_TEXTS = 300;

const liveLevel = () => (state.wizard.open ? "bar" : state.view === "status" ? "full" : state.view === "setup" ? "attitude" : "bar");

async function pollLive() {
  if (live.polling) return;
  live.polling = true;
  while (state.vehicle) {
    const level = liveLevel();
    // The browser's worker does one thing at a time: a long task there can't be asked meanwhile.
    const skip = document.hidden || state.rebooting || state.modal?.stage.startsWith("fw-") || (WEB && state.vehicleBusy);
    if (!skip) {
      try {
        if (live.uid !== (state.vehicle.uid ?? null)) Object.assign(live, { data: null, texts: [], uid: state.vehicle.uid ?? null });
        const data = await invoke("live_status", { level, since: live.since, cells: Number(state.profile?.profile?.cells) || null });
        for (const x of data.texts) live.texts.push({ ...x, at: new Date(Date.now() - x.age_s * 1000) });
        if (live.texts.length > LIVE_TEXTS) live.texts.splice(0, live.texts.length - LIVE_TEXTS);
        live.since = data.texts.at(-1)?.n ?? live.since;
        live.data = data;
        if (state.vehicle && data.status.mode && state.vehicle.armed !== data.status.armed) set({ vehicle: { ...state.vehicle, armed: data.status.armed } });
        else paintLive();
      } catch (e) {
        live.data = null;
        if (String(e).includes(LOST)) toast(e);
        else paintLive();
      }
    }
    // Quick again for a moving picture; a new view needn't wait for the slow round.
    const until = Date.now() + (skip || !live.data || level === "bar" ? 1000 : 20);
    while (Date.now() < until && liveLevel() === level) await new Promise((r) => setTimeout(r, Math.min(100, until - Date.now())));
  }
  live.data = null;
  live.polling = false;
}

/** What each live item in the header, the bottom bar and the setup page says: [text, kind, tooltip]; null hides it. */
const LIVE_ITEMS = {
  mode: (s) => s.mode && [`, ${s.mode}`],
  battery: (s) => {
    if (s.volts === null || s.volts < 1) return null;
    const pct = s.remaining_pct;
    return [`${num(s.volts, 1)} ${t("unit-v")}`, pct === null ? "" : pct < 20 ? "fail" : pct < 35 ? "warn" : "", pct === null ? "" : t("live-battery-title", { pct })];
  },
  gps: (s) => (s.gps_fix ? [`${s.gps_label}${s.satellites === null ? "" : ` · ${s.satellites}`}`, s.gps_fix < 3 ? "warn" : "", t("live-gps-title")] : null),
  radio: (s) => (s.rssi_pct ? [`${s.rssi_pct} %`, s.rssi_pct < 40 ? "warn" : ""] : null),
  ekf: (s) => (s.ekf_worst === null ? null : [t(s.ekf_worst > 1 ? "live-ekf-bad" : s.ekf_worst > 0.8 ? "live-ekf-poor" : "live-ekf-good"), s.ekf_worst > 1 ? "fail" : s.ekf_worst > 0.8 ? "warn" : "", t("live-ekf-title", { v: num(s.ekf_worst, 2) })]),
  ready: (s) => {
    const why = s.unhealthy.length ? t("live-unhealthy", { what: s.unhealthy.join(", ") }) : "";
    if (s.armed || (s.ready === null && !why)) return null;
    return s.ready && !why ? [t("live-ready-yes"), "pass"] : [t(s.ready === false ? "live-not-ready" : "live-problem"), "warn", why || t("live-not-ready-title")];
  },
  load: (s) => (s.load_pct === null ? null : [t("live-load", { v: num(s.load_pct) }), s.load_pct > 90 ? "warn" : ""]),
  traffic: (s) => s.traffic !== null && [t("live-traffic", { v: num(s.traffic / 1000, 1), lost: s.lost }), "", t("live-traffic-title")],
  message: () => {
    const last = messages().at(-1);
    return last && [last.text, textKind(last.severity)];
  },
  msgtime: () => {
    const last = messages().at(-1);
    return last && [clock(last.at)];
  },
  pack: (s) => LIVE_ITEMS.battery(s) && [[LIVE_ITEMS.battery(s)[0], state.profile?.profile?.cells ? `${state.profile.profile.cells}S` : "", s.remaining_pct === null ? "" : `${s.remaining_pct} %`].filter(Boolean).join(", "), LIVE_ITEMS.battery(s)[1]],
  current: (s) => s.amps !== null && [`${num(s.amps, 1)} ${t("live-unit-a")}`],
  fix: (s) => s.gps_fix !== null && [[s.gps_label, s.satellites === null ? "" : t("sensor-satellites", { n: s.satellites })].filter(Boolean).join(", "), s.gps_fix < 3 ? "warn" : ""],
  rssi: (s) => LIVE_ITEMS.radio(s) && [`RSSI ${LIVE_ITEMS.radio(s)[0]}`, LIVE_ITEMS.radio(s)[1]],
  flightmode: (s) => s.mode && [s.mode],
  arming: (s) => [s.armed ? t("prearm-armed") : s.ready === null ? t("live-waiting") : t(s.ready ? "arming-yes" : "arming-no"), s.armed ? "fail" : s.ready ? "pass" : ""],
  armwhy: (s) => {
    if (s.armed) return null;
    // The drone repeats what stops it about twice a minute.
    const said = live.texts.filter((x) => /^PreArm: /i.test(x.text) && Date.now() - x.at < 65000).map((x) => x.text.slice(8));
    const why = s.ready === false ? [...new Set(said)].slice(-3).join("; ") : "";
    return [why || (s.unhealthy.length ? t("live-unhealthy", { what: s.unhealthy.join(", ") }) : s.ready === false ? t("live-not-ready-title") : "")];
  },
  roll: (s) => s.roll !== null && [`${num(s.roll, 1)}°`],
  pitch: (s) => s.pitch !== null && [`${num(s.pitch, 1)}°`],
  yaw: (s) => s.yaw !== null && [`${num(s.yaw)}°`],
};

const textKind = (severity) => (severity <= 3 ? "fail" : severity === 4 ? "warn" : "");

const clock = (at) => at.toTimeString().slice(0, 8);

/** What the drone sent and what the app did, oldest first. */
const messages = () => [...live.texts, ...appLog].sort((a, b) => a.at - b.at);

/** The header's sensors: id, page and icon. */
const SENSORS = [
  ["gyro", "status", "M12 3v18M3 12h18M7 7l10 10"],
  ["accel", "accel", "M4 12h4l2-6 4 12 2-6h4"],
  ["mag", "compass", TAB_ICONS.compass],
  ["baro", "status", "M4 16a8 8 0 1 1 16 0M12 16l4-5"],
  ["gps", "compass", "M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12zM12 7a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"],
  ["rx", "rc", "M6 9h12v11H6zM9 9L6 3M9 14h.01M15 14h.01"],
  ["sd", "logs", "M7 3h7l4 4v14H7zM10 7v3M13 7v3"],
];

/** A sensor's state now ("ok", "warn", "bad" or "off") and what the tooltip says. */
function sensorState(s, id) {
  let now = s?.sensors.find((x) => x.id === id)?.state ?? "off";
  let what = t(`sensor-${now}`);
  if (id === "gps" && now !== "off" && s.gps_fix !== null) {
    what = [s.gps_label, s.satellites === null ? "" : t("sensor-satellites", { n: s.satellites })].filter(Boolean).join(", ");
    if (now === "ok" && s.gps_fix < 3) now = "warn";
  }
  if (id === "rx" && now === "ok" && s.rssi_pct) {
    what = `${t("live-radio")} ${s.rssi_pct} %`;
    if (s.rssi_pct < 40) now = "warn";
  }
  if (id === "sd" && now !== "ok") what = t("sensor-sd-off");
  return [now, `${t(`sensor-${id}-name`)}: ${what}`];
}

/** Battery and sensors, always visible; each opens the page that deals with it. */
function liveBar() {
  return `<button class="hbattery" data-action="go" data-view="battery" data-livebox="battery" hidden><svg width="32" height="18" viewBox="0 0 32 18" aria-hidden="true"><rect x="1" y="2" width="26" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="28.5" y="6" width="2.5" height="6" rx="1" fill="currentColor"/><rect id="hbattfill" x="3.5" y="4.5" width="21" height="9" rx="1"/></svg><b data-live="battery"></b></button>
    <div class="sensors">${SENSORS.map(([id, view, icon]) => `<button data-action="go" data-view="${view}" data-sensor="${id}" data-state="off">${svgIcon(icon)}<span>${esc(t(`sensor-${id}`))}</span></button>`).join("")}</div>`;
}

/** The latest message, on every page; a click opens them all. */
function messageStrip() {
  if (!messages().length) return "";
  const open = Boolean(state.msgsOpen);
  return `<button class="strip" data-action="toggleMsgs" aria-expanded="${open}"><time data-live="msgtime"></time><span class="striptext" data-live="message"></span><span class="stripmore">${esc(t(open ? "msgs-hide" : "msgs-all"))}</span></button>
    ${open ? `<div class="striplist livetexts" id="striplist"></div>` : ""}`;
}

/** Newest first, with the time and a way to the explanation of an arming problem. */
const messageRows = (list) =>
  [...list]
    .reverse()
    .map((x) => `<div class="${textKind(x.severity)}"><time>${clock(x.at)}</time><span>${esc(x.text)}</span>${/^PreArm|^Arm:/i.test(x.text) ? `<button class="link" data-action="go" data-view="prearm">${esc(t("live-explain"))}</button>` : ""}</div>`)
    .join("");

function droneSvg(attrs) {
  const prop = (x, y, front) => `<circle cx="${x}" cy="${y}" r="27" class="${front ? "front" : ""}"/>`;
  return `<svg class="drone3d" ${attrs} viewBox="0 0 200 200" aria-hidden="true">
      <path d="M45 45L155 155M155 45L45 155" class="arm"/>${prop(45, 45, true)}${prop(155, 45, true)}${prop(45, 155)}${prop(155, 155)}
      <rect x="78" y="66" width="44" height="68" rx="12" class="body"/><path d="M100 52l11 16H89z" class="nose"/></svg>`;
}

/** The drone from behind, tilting as it does, and the horizon a pilot would see. */
function attitudeCard() {
  const drone = `<div class="dronebox">${droneSvg('id="drone3d"')}</div>`;
  const marks = [-30, -20, -10, 10, 20, 30].map((d) => `<path d="M${Math.abs(d) % 20 ? 85 : 78} ${100 - d * 2}H${Math.abs(d) % 20 ? 115 : 122}"/>`).join("");
  const horizon = `<svg class="horizon" viewBox="0 0 200 200" aria-hidden="true"><defs><clipPath id="hzclip"><circle cx="100" cy="100" r="92"/></clipPath></defs>
      <g clip-path="url(#hzclip)"><g id="horizon"><rect x="-200" y="-300" width="600" height="400" class="sky"/><rect x="-200" y="100" width="600" height="400" class="ground"/><path d="M-200 100H400"/>${marks}</g></g>
      <path d="M55 100h28l8 9M145 100h-28l-8 9" class="wings"/><circle cx="100" cy="100" r="2.5" class="dot"/></svg>`;
  const reading = (id) => `<div><div class="label">${esc(t(`live-${id}`))}</div><div class="value" data-live="${id}">–</div></div>`;
  return `<div class="card"><h2>${esc(t("live-attitude"))}</h2>
    <div class="attitude">${drone}${horizon}
      <div class="readings">${["roll", "pitch", "yaw"].map(reading).join("")}</div>
    </div></div>`;
}

const LIVE_GROUPS = ["battery", "attitude", "position", "gps", "ekf", "vibration", "esc", "outputs", "rc", "system"];
const liveKey = (x) => (x.index ? `${x.id}:${x.index}` : x.id);
const liveName = (x) => t(`live-${x.id}`) + (x.index ? ` ${x.index}` : "");
const quickKey = () => `ardutune.quick.${state.vehicle?.uid ?? "any"}`;

function livePins() {
  try {
    const pins = JSON.parse(safeGet(quickKey()));
    if (Array.isArray(pins)) return pins;
  } catch {
    // Not saved in a way we can read: the usual ones.
  }
  return ["voltage", "current", "altitude", "vibe-z"];
}

function liveValue(x) {
  if (x.unit === "fix") return t(`live-fix-${Math.min(x.value, 7)}`);
  if (x.id === "uptime") return `${Math.floor(x.value / 60)}:${String(Math.floor(x.value % 60)).padStart(2, "0")}`;
  const v = num(x.value, x.decimals);
  return x.unit ? `${v}${x.unit === "deg" ? "" : " "}${t(`live-unit-${x.unit}`)}` : v;
}

function statusView() {
  const head = `<h1>${esc(navLabel("status"))}</h1><p class="lead">${esc(t("live-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-status"));
  return `${head}
    <div class="stats" id="livequick"></div>
    <div class="configgrid wide"><div>${attitudeCard()}</div>
      <div><div class="card"><h2>${esc(t("live-messages"))}</h2><div class="livetexts" id="livetexts"></div></div></div></div>
    <div class="card"><h2>${esc(t("live-values"))} <input id="lsearch" type="text" placeholder="${esc(t("live-search"))}" value="${esc(live.filter)}"></h2>
      <div class="livegroups" id="livegroups"></div></div>
    <details class="card" id="liverawbox"><summary>${esc(t("live-raw"))}</summary><p class="muted">${esc(t("live-raw-note"))}</p><div class="livegroups" id="liveraw"></div></details>`;
}

/** Fills `el` only when what it is made of changes; the values inside are updated by themselves. */
function fill(id, signature, html) {
  const el = document.getElementById(id);
  if (!el || el.dataset.sig === signature) return;
  el.dataset.sig = signature;
  el.innerHTML = html();
}

const setText = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};

function paintLive() {
  const s = live.data?.status;
  for (const el of document.querySelectorAll("[data-live]")) {
    const [text, kind = "", title = ""] = ((s || !LIVE_ITEMS[el.dataset.live].length) && LIVE_ITEMS[el.dataset.live](s)) || [];
    setText(el, text ?? (el.classList.contains("value") ? "–" : ""));
    if ((el.dataset.kind ?? "") !== kind) el.dataset.kind = kind;
    if (title && el.title !== title) el.title = title;
    const box = el.closest("[data-livebox]");
    if (box) {
      box.hidden = !text;
      box.title = title;
    }
  }
  for (const el of document.querySelectorAll("[data-sensor]")) {
    const [now, title] = sensorState(s, el.dataset.sensor);
    if (el.dataset.state !== now) el.dataset.state = now;
    if (el.title !== title) Object.assign(el, { title, ariaLabel: title });
  }
  document.getElementById("hbattfill")?.setAttribute("width", String((21 * (s?.remaining_pct ?? 100)) / 100));
  const all = messages();
  fill("striplist", `${LANG}${all.length} ${Number(all.at(-1)?.at)}`, () => messageRows(all));
  // The strip appears with the first message; tabs' marks follow what is reported.
  const marks = `${all.length > 0}${tabMark("prearm")}${tabMark("status")}`;
  if (live.marks !== marks) {
    live.marks = marks;
    put("nav", nav());
    put("#strip", messageStrip());
    return paintLive();
  }
  const drone = document.getElementById("drone3d");
  if (drone) {
    const [roll, pitch] = [s?.roll ?? 0, s?.pitch ?? 0];
    drone.style.transform = `rotateX(${(Number(drone.dataset.lean ?? 52) - pitch).toFixed(1)}deg) rotateY(${roll.toFixed(1)}deg)`;
    document.getElementById("horizon")?.setAttribute("transform", `rotate(${(-roll).toFixed(1)} 100 100) translate(0 ${(Math.max(-60, Math.min(60, pitch)) * 2).toFixed(1)})`);
  }
  if (state.view !== "status" || !state.vehicle) return;

  const values = live.data?.values ?? [];
  const pins = livePins();
  const by = new Map(values.map((x) => [liveKey(x), x]));
  const pinned = pins.map((k) => by.get(k)).filter(Boolean);
  fill("livequick", LANG + pinned.map(liveKey), () => pinned.map((x) => stat(liveName(x), `<span data-lv="${liveKey(x)}"></span>`)).join(""));

  const words = live.filter.toLowerCase().trim();
  const wanted = (...texts) => !words || texts.some((x) => x.toLowerCase().includes(words));
  const shown = values.filter((x) => wanted(liveName(x), x.field, t(`live-group-${x.group}`)));
  const row = (x) => {
    const k = liveKey(x);
    const on = pins.includes(k);
    return `<tr title="${esc(x.field)}"><td><button class="pin ${on ? "on" : ""}" data-action="pinLive" data-key="${k}" title="${esc(t(on ? "live-unpin" : "live-pin"))}" aria-pressed="${on}">${on ? "★" : "☆"}</button> ${esc(liveName(x))}</td><td class="num" data-lv="${k}"></td></tr>`;
  };
  fill("livegroups", LANG + words + pins + shown.map(liveKey), () =>
    LIVE_GROUPS.map((g) => [g, shown.filter((x) => x.group === g)])
      .filter(([, rows]) => rows.length)
      .map(([g, rows]) => `<div><h3>${esc(t(`live-group-${g}`))}</h3><table>${rows.map(row).join("")}</table></div>`)
      .join("") || `<p class="muted">${esc(t(values.length ? "live-none-found" : "live-waiting"))}</p>`,
  );
  for (const el of document.querySelectorAll("[data-lv]")) {
    const x = by.get(el.dataset.lv);
    if (x) setText(el, liveValue(x));
  }

  fill("livetexts", `${LANG}${live.texts.at(-1)?.n ?? 0}`, () => messageRows(live.texts) || `<p class="muted">${esc(t("live-no-messages"))}</p>`);

  if (!document.getElementById("liverawbox")?.open) return;
  const raw = (live.data?.raw ?? []).map((m) => [m, m.fields.filter(([f]) => wanted(m.name, f))]).filter(([, f]) => f.length);
  fill("liveraw", words + raw.map(([m, f]) => m.name + f.length), () => raw.map(([m, f]) => `<div><h3 class="mono">${esc(m.name)}</h3><table>${f.map(([n]) => `<tr><td class="mono">${esc(n)}</td><td class="num mono"></td></tr>`).join("")}</table></div>`).join(""));
  const cells = document.querySelectorAll("#liveraw td.num");
  raw.flatMap(([, f]) => f).forEach(([, v], i) => cells[i] && setText(cells[i], v));
}

/** The drone from above with its motors' numbers and directions. */
function quadSvg(positions, attrs) {
  const at = positions.map((p) => [110 + 78 * Math.sin((p.angle * Math.PI) / 180), 110 - 78 * Math.cos((p.angle * Math.PI) / 180)]);
  return `<svg ${attrs} viewBox="-6 -6 232 232" role="img" aria-label="${esc(t("motors-diagram-label"))}">
      ${at.map(([x, y]) => `<path d="M110 110L${x} ${y}" class="arm"/>`).join("")}
      <rect x="88" y="83" width="44" height="54" rx="8" class="hull"/><path d="M110 91l9 14h-18z" class="nose"/>
      ${positions.map((p, i) => `<circle cx="${at[i][0]}" cy="${at[i][1]}" r="33"/><text x="${at[i][0]}" y="${at[i][1] + 5}">${p.motor} ${p.spin === "cw" ? "↻" : "↺"}</text>`).join("")}</svg>`;
}

/** The same, tilting with the real one. */
function numberedDrone(l) {
  const attrs = 'id="drone3d" data-lean="35"';
  return l?.known ? quadSvg(l.positions, `class="drone3d numbered" ${attrs}`) : droneSvg(attrs);
}

function setupView() {
  const head = `<h1>${esc(navLabel("setup"))}</h1><p class="lead">${esc(t("setup-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-setup"));
  const card = (title, body) => `<div class="card"><h2>${esc(t(title))}</h2>${body}</div>`;
  const angle = (id) => `<span>${esc(t(`live-${id}`))} <b class="value" data-live="${id}">–</b></span>`;
  const attitude = `<div class="dronestage">${numberedDrone(state.motors.layout)}</div><div class="angles">${["roll", "pitch", "yaw"].map(angle).join("")}</div>`;
  const page = (view, label) => `<button class="btn" data-action="go" data-view="${view}">${esc(label)}</button>`;
  const calibrate = `<div class="calgrid">${page("accel", navLabel("accel"))}
      <button class="btn" data-action="askLevel" ${state.vehicleBusy || state.vehicle.armed ? "disabled" : ""}>${esc(t("accel-level"))}</button>
      ${page("compass", t("sensor-mag-name"))}${page("rc", navLabel("rc"))}</div>`;
  const now = [["live-battery", "pack"], ["live-current", "current"], ["live-gps", "fix"], ["setup-radio-link", "rssi"], ["rc-flight-mode", "flightmode"]];
  const arming = `<p class="armline"><b data-live="arming">${esc(t("live-waiting"))}</b> <span data-live="armwhy"></span></p>${page("prearm", t("setup-open-prearm"))}`;
  return `${head}
    <div class="cols3">
      <div>${card("live-attitude", attitude)}</div>
      <div>${card("setup-calibrate", calibrate)}${card("setup-now", `<dl class="now">${now.map(([label, id]) => `<dt>${esc(t(label))}</dt><dd class="value" data-live="${id}">–</dd>`).join("")}</dl>`)}</div>
      <div>${card("setup-progress", setupProgress())}${card("live-ready", arming)}</div>
    </div>
    ${state.setup && state.setupChecks ? setupChecks(state.setup) : ""}`;
}

/** The page that deals with a step of the setup check. */
const STEP_VIEWS = { frame: "config", esc: "config", radio: "rc", failsafes: "battery", battery: "battery", sensors: "accel", logging: "logs" };
const SETUP_TODO = 5;

/** How many steps are in order, and what is left. */
function setupProgress() {
  const g = state.setup;
  const guided = wizardLink(true);
  const check = `<button class="btn" data-action="setupGuide" ${state.vehicleBusy ? "disabled" : ""}>${esc(t(g ? "setup-check-again" : "setup-check"))}</button>`;
  if (!g) return `${state.vehicleBusy ? busy(state.vehicleBusy) : ""}<div class="actions">${guided}${state.vehicleBusy ? "" : check}</div>`;
  const done = g.steps.filter((x) => x.status === "pass").length;
  const left = ["fail", "warn", "info"].flatMap((st) =>
    g.steps.filter((x) => x.status === st).flatMap((x) => (st === "info" ? [[x, `${x.title}: ${t("setup-status-info")}`]] : x.items.filter((it) => it.status === st).map((it) => [x, it.title]))),
  );
  const more = left.length - SETUP_TODO;
  return `<div class="donecount"><b>${done}</b><span>${esc(t("setup-of-done", { n: g.steps.length }))}</span></div>
    <div class="donebar"><div style="width:${(100 * done) / g.steps.length}%"></div></div>
    ${left.length ? `<ul class="todo">${left.slice(0, SETUP_TODO).map(([x, title]) => `<li><button class="link" data-action="go" data-view="${STEP_VIEWS[x.id] ?? "allparams"}">${esc(title)}</button></li>`).join("")}${more > 0 ? `<li class="muted">${esc(t("setup-more", { n: more }))}</li>` : ""}</ul>` : ""}
    <div class="actions">${guided}</div>
    <div class="actions"><button class="btn" data-action="toggleSetupChecks" aria-expanded="${Boolean(state.setupChecks)}">${esc(t(state.setupChecks ? "setup-hide-checks" : "setup-all-checks"))}</button>${check}</div>`;
}

/** Whether the stick directions were checked for the channels as they are. */
function stickItem(signature) {
  const done = safeGet(sticksKey()) === signature;
  return `<li><div>${chip(done ? "pass" : "info")}</div><div><div class="title">${esc(t(done ? "stick-checked" : "stick-not-checked"))}</div>${done ? "" : `<div class="detail">${esc(t("stick-check-why"))} <button class="link" data-action="go" data-view="rc">${esc(navLabel("rc"))}</button></div>`}</div></li>`;
}

/** Every check of every step, with what to change. */
function setupChecks(g) {
  const label = { pass: t("setup-status-pass"), warn: t("setup-status-warn"), fail: t("setup-status-fail"), info: t("setup-status-info") };
  return `<h2 class="pagesection">${esc(t("setup-all-checks"))}</h2>
    <div class="cardcols">${g.steps
      .map(
        (st, i) => `<div class="card">
        <h2>${i + 1}. ${esc(st.title)} ${chip(st.status, label[st.status])}</h2>
        <p class="muted" style="margin-top:-4px">${esc(st.why)}</p>
        <ul class="checks">${st.items
          .map((it) => `<li><div>${chip(it.status)}</div><div><div class="title">${esc(it.title)}</div>${it.detail ? `<div class="detail">${esc(it.detail)}</div>` : ""}</div></li>`)
          .join("")}${st.id === "radio" ? stickItem(g.sticks) : ""}</ul>
        ${
          st.changes.length
            ? `<h2 style="margin-top:14px">${esc(t("suggested-changes"))}</h2>${changesTable(st.changes, true)}
              <div class="actions">${stageButton(`setup:${st.id}`, { changes: st.changes })}</div>`
            : ""
        }
      </div>`,
      )
      .join("")}</div>`;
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
  return c.kind !== "free" || s.hi - s.lo >= 100 || pendingValue(`RC${c.ch}_OPTION`) !== undefined;
}

/** A knob or slider: it rests at many values, not just a switch's two or three. */
function rcIsKnob(c) {
  if (c.option !== null && (state.rc.choices?.knob_options ?? []).includes(c.option)) return true;
  const s = rcSeen(c.ch);
  return s.vals.size >= 6 && s.hi - s.lo >= 200;
}

/** One gimbal: x right, y up, both -1..1. */
function gimbal(id, name, x, y, xs, ys) {
  const left = 50 + x * 40;
  const top = 50 - y * 40;
  const label = (c) => (c ? `${esc(stickRole(c.role))} <span class="mono">${c.value ? `${c.value} µs` : "–"}</span>` : "");
  return `<div class="gimbalbox">
    <div class="gimbal"><div class="gx"></div><div class="gy"></div><div class="dot" data-anim="${id}" style="left:${left.toFixed(1)}%;top:${top.toFixed(1)}%"></div></div>
    <div class="glabel"><b>${esc(name)}</b><br>${label(ys)}<br>${label(xs)}</div>
  </div>`;
}

/** A stick's role (the core names them in English: Roll, Pitch, Throttle, Yaw) in the chosen language. */
const stickRole = (role) => (["Roll", "Pitch", "Throttle", "Yaw"].includes(role) ? t(`rc-role-${role.toLowerCase()}`) : role);

/** What the check asks for, in order: the movement (core::sticks), its channel's parameter. */
const STICK_CHECK = [["roll_right", "RCMAP_ROLL"], ["pitch_forward", "RCMAP_PITCH"], ["yaw_right", "RCMAP_YAW"], ["throttle_up", "RCMAP_THROTTLE"]];
const sticksKey = () => `ardutune.sticks.${state.vehicle?.uid ?? "any"}`;

/** [RCMAP parameter, channel] for each stick, as the pilot moved them. */
const foundOrder = (c) => STICK_CHECK.map(([id, param]) => [param, c.found[id]]);

/** On to the next movement once the sticks are back, or done. */
function nextStick(c, status) {
  if (c.step < STICK_CHECK.length - 1) return { ...c, phase: "release", problem: null };
  // Remembered for this drone until its channels, ranges or directions change.
  if (!c.order) safeSet(sticksKey(), status.signature);
  return { ...c, phase: "done", problem: null };
}

function followCheck(c, { check: r, ...status }) {
  if (!r || c.phase === "done") return c;
  if (c.phase === "release") return r.rest ? { ...c, step: c.step + 1, phase: "move" } : c;
  if (r.result === "ok") return nextStick({ ...c, found: { ...c.found, [STICK_CHECK[c.step][0]]: r.expected } }, status);
  return r.result === "waiting" ? c : { ...c, problem: r };
}

/** In words, what the drone would do. */
function reactionText(r) {
  const say = [];
  const v = (x, digits = 0) => num(Math.abs(x), digits);
  const lean = r.acro ? "stick-rate" : "stick-lean";
  if (Math.abs(r.pitch) > 0.05) say.push(t(`${lean}-${r.pitch < 0 ? "forward" : "back"}`, { v: v(r.pitch_to) }));
  if (Math.abs(r.roll) > 0.05) say.push(t(`${lean}-${r.roll > 0 ? "right" : "left"}`, { v: v(r.roll_to) }));
  if (Math.abs(r.yaw) > 0.05) say.push(t(`stick-turn-${r.yaw > 0 ? "right" : "left"}`, { v: v(r.yaw_rate) }));
  if (!say.length) say.push(t(r.acro ? "stick-still" : "stick-level"));
  say.push(
    r.climb === null
      ? t("stick-thrust", { v: v(r.throttle * 100) })
      : Math.abs(r.climb) < 0.05
        ? t("stick-hold")
        : t(r.climb > 0 ? "stick-climb" : "stick-descend", { v: v(r.climb, 1) }),
  );
  const text = say.join(", ");
  return text[0].toUpperCase() + text.slice(1);
}

/** Its front is marked: seen from behind, it is the far side. */
function stickDrone(pose) {
  const props = [[50, 45], [210, 45], [50, 175], [210, 175]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="36"/>`).join("");
  return `<svg class="stickdrone" id="stickdrone" data-pose="${pose}" style="transform:${pose}" viewBox="0 0 260 220" aria-hidden="true">
      <path d="M50 45L210 175M210 45L50 175" class="arm"/><path d="M112 62h36l10 30v52l-10 14h-36l-10-14V92z" class="hull"/><path d="M118 66h24l4 14h-32z" class="nose"/>
      ${props}<text x="130" y="42">${esc(t("stick-front"))}</text></svg>`;
}

/** The drone from behind, doing what the sticks ask for. */
function reactionCard(status) {
  const r = status.reaction;
  const [pitch, roll] = r.acro ? [r.pitch * 40, r.roll * 40] : [r.pitch_to, r.roll_to];
  const pose = `rotateX(${(52 - pitch).toFixed(0)}deg) rotateY(${roll.toFixed(0)}deg) rotateZ(${(r.yaw * 40).toFixed(0)}deg)`;
  const mode = status.view.modes.find((m) => m.active)?.name;
  const waiting = pendingEdits().some((e) => /^RC(MAP_|\d+_(REVERSED|MIN|MAX|TRIM|DZ)$)/.test(e.name));
  return `<div class="card"><h2>${esc(t("stick-reaction"))}${mode ? ` <span class="muted">· ${esc(mode)}</span>` : ""}</h2>
    <div class="reaction">
      ${stickDrone(pose)}
      ${waiting ? `<div class="unsaved">${chip("warn", t("stick-with-unsaved"))}</div>` : ""}
      <div class="thrbar"><div style="height:${(r.throttle * 100).toFixed(0)}%"></div></div>
      <span class="behind">${esc(t("stick-behind"))}</span><span class="thrname">${esc(stickRole("Throttle"))}</span>
    </div>
    <p class="reactiontext">${esc(reactionText(r))}</p></div>`;
}

/** Asks for one movement at a time and compares it with the channel that moved. */
function stickCheckCard(status) {
  const c = state.rc.check;
  const stop = `<button class="btn" data-action="stickCheckStop">${esc(t("cancel"))}</button>`;
  const card = (body) => `<div class="card"><h2>${esc(t("stick-check"))}</h2>${body}</div>`;
  if (state.vehicle.armed) return card(`<div class="banner warn">${esc(t("stick-armed"))}</div>`);
  if (!c) {
    const done = safeGet(sticksKey()) === status.signature;
    return card(`${done ? `<p>${chip("pass")} ${esc(t("stick-checked"))}</p>` : ""}<p>${esc(t("stick-check-why"))}</p><p><b>${esc(t("stick-check-start"))}</b></p>
      <div class="actions"><button class="btn ${done ? "" : "primary"}" data-action="stickCheck" ${status.view.signal ? "" : "disabled"}>${esc(t(done ? "stick-check-again" : "stick-check-go"))}</button></div>`);
  }
  if (c.phase === "done") {
    if (!c.order) {
      const unsaved = pendingEdits().some((e) => /^RC(MAP_|\d+_REVERSED$)/.test(e.name));
      return card(`<p>${chip("pass")} <b>${esc(t("stick-all-right"))}</b></p><p>${esc(t(unsaved ? "stick-save-to-keep" : "stick-next"))}</p>
        <div class="actions"><button class="btn" data-action="go" data-view="motors">${esc(navLabel("motors"))}</button><button class="btn" data-action="go" data-view="setup">${esc(t("live-attitude"))}</button><button class="btn" data-action="stickCheck">${esc(t("stick-check-again"))}</button></div>`);
    }
    const order = foundOrder(c);
    const usable = new Set(order.map(([, ch]) => ch)).size === order.length;
    return card(`<p>${chip("fail")} <b>${esc(t("stick-wrong-order"))}</b></p>
      <ul class="plain">${order.map(([param, ch]) => `<li>${esc(stickRole(param[6] + param.slice(7).toLowerCase()))}: ${esc(t("rc-channel-n", { ch }))}</li>`).join("")}</ul>
      <p>${esc(t(usable ? "stick-order-fix" : "stick-order-unclear"))}</p>
      <div class="actions">${usable ? `<button class="btn primary" data-action="stickOrder">${esc(t("stick-order-use"))}</button>` : ""}<button class="btn" data-action="stickCheck">${esc(t("stick-check-again"))}</button></div>`);
  }
  const [id] = STICK_CHECK[c.step];
  const key = id.replace("_", "-");
  const p = c.problem;
  const side = (roll) => t((state.rc.stickMode === 1) === roll ? "stick-left-one" : "stick-right-one");
  // Mode 2 has roll and pitch on the right; mode 1 has pitch on the left and throttle on the right.
  const stick = id === "roll_right" ? t("stick-right-one") : id === "yaw_right" ? t("stick-left-one") : side(id === "pitch_forward");
  const trouble = !p
    ? ""
    : p.result === "reversed"
      ? `<div class="banner fail"><b>${esc(t("stick-reversed"))}</b> ${esc(t("stick-reversed-fix"))}
          <div class="actions"><button class="btn primary" data-action="rcReverse" data-ch="${p.expected}" data-rev="${isReversed(p.expected)}">${esc(t(isReversed(p.expected) ? "rc-unreverse" : "rc-reverse"))} CH ${p.expected}</button></div></div>`
      : `<div class="banner fail"><b>${esc(t("stick-other", { moved: p.moved, expected: p.expected }))}</b> ${esc(t("stick-other-why"))}
          <div class="actions"><button class="btn" data-action="stickCheckOther">${esc(t("stick-other-go"))}</button></div></div>`;
  return card(`<p class="muted">${esc(t("stick-step", { n: c.step + 1, of: STICK_CHECK.length }))}</p>
    ${
      c.phase === "release"
        ? `<p class="ask">${chip("pass")} ${esc(t("stick-release"))}</p>`
        : `<p class="ask">${esc(t(`stick-ask-${key}`, { stick }))}</p><p>${esc(t(`stick-expect-${key}`))}</p>${trouble}`
    }
    <div class="actions">${stop}</div>`);
}

const reverseChannel = (ch, on) => stageChanges("edits", { group: `reverse:${ch}`, title: t(on ? "rc-reversed" : "rc-not-reversed"), values: [[`RC${ch}_REVERSED`, on ? 1 : 0]] });

/** A channel's direction, with what waits in the save bar. */
const isReversed = (ch) => (pendingValue(`RC${ch}_REVERSED`) ?? Number(state.rc.status.view.channels[ch - 1].reversed)) === 1;

/** Where the sticks are, as on the transmitter. */
function sticksCard(v) {
  const r = state.rc.status.reaction;
  const by = (role) => v.channels.find((c) => c.kind === "stick" && c.role === role);
  const [roll, pitch, thr, yaw] = ["Roll", "Pitch", "Throttle", "Yaw"].map(by);
  // Pitch forward is low PWM in ArduPilot; throttle runs bottom to top.
  const pitchUp = -r.pitch;
  const thrUp = r.throttle * 2 - 1;
  const mode1 = state.rc.stickMode === 1;
  const [left, right] = [t("stick-left"), t("stick-right")];
  return `<div class="card"><h2>${esc(t("rc-sticks"))} <span class="seg">${[2, 1].map((n) => `<button class="${(state.rc.stickMode ?? 2) === n ? "on" : ""}" data-action="rcStickMode" data-mode="${n}">${esc(t("rc-mode-n", { n }))}</button>`).join("")}</span></h2>
    <div class="gimbals">${
      mode1
        ? gimbal("gl", left, r.yaw, pitchUp, yaw, pitch) + gimbal("gr", right, r.roll, thrUp, roll, thr)
        : gimbal("gl", left, r.yaw, thrUp, yaw, thr) + gimbal("gr", right, r.roll, pitchUp, roll, pitch)
    }</div>
    <div class="actions"><button class="btn" data-action="rcCal" ${v.signal ? "" : "disabled"}>${esc(t("rc-calibrate"))}…</button></div></div>`;
}

/** Normal or reversed, for each stick's channel. */
function directionsCard(v) {
  const rows = ["Roll", "Pitch", "Throttle", "Yaw"]
    .map((role) => v.channels.find((c) => c.kind === "stick" && c.role === role))
    .filter(Boolean)
    .map((c) => {
      const rev = isReversed(c.ch);
      const option = (value, key) => `<option value="${value}" ${rev === (value === 1) ? "selected" : ""}>${esc(t(key))}</option>`;
      return `<div class="frow"><label class="fname" for="rcdir${c.ch}">${esc(stickRole(c.role))} <span class="muted">CH ${c.ch}</span></label>
        <span class="fctl"><select id="rcdir${c.ch}" data-rcdir="${c.ch}" class="${pendingValue(`RC${c.ch}_REVERSED`) !== undefined ? "edited" : ""}">${option(0, "rc-dir-normal")}${option(1, "rc-dir-reversed")}</select></span></div>`;
    })
    .join("");
  return `<div class="card"><h2>${esc(t("rc-directions"))}</h2>${rows}<p class="note">${esc(t("rc-directions-note"))}</p></div>`;
}

/** A switch's position as three segments, the active one lit. */
/** A switch's position as three segments, the active one lit. */
function switchSegs(c) {
  const at = c.value ? (c.value < 1200 ? 0 : c.value > 1800 ? 2 : 1) : -1;
  return `<div class="segs">${["low", "mid", "high"].map((n, i) => `<span class="${i === at ? "on" : ""}">${esc(t(`rc-seg-${n}`))}</span>`).join("")}</div>`;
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
    role = `${chip("info", t("rc-chip-modes"))} ${esc(t("rc-flight-mode"))} <span class="muted">· ${esc(active?.name ?? "–")}</span>`;
  } else if (c.kind === "switch") {
    indicator = knob ? rcBar(c) : switchSegs(c);
    const at = c.position === "low" ? 0 : c.position === "middle" ? 1 : c.position === "high" ? 2 : -1;
    const meaning = c.positions
      ? `<div class="posmeaning">${["low", "middle", "high"]
          .map((n, i) => (c.positions[i] ? `<span class="${i === at ? "now" : ""}">${esc(t(`rc-pos-${n}`))}: ${esc(c.positions[i])}</span>` : ""))
          .filter(Boolean)
          .join("")}</div>`
      : "";
    role = `${chip(knob ? "info" : "pass", t(knob ? "rc-chip-knob" : "rc-chip-switch"))} ${esc(c.role)}${meaning}`;
    actions = `<button class="btn small" data-action="ctlOpen" data-ch="${c.ch}">${esc(t("change"))}</button>`;
  } else {
    indicator = knob ? rcBar(c) : switchSegs(c);
    role = `<span class="muted">${esc(t(c.value ? (knob ? "rc-knob-no-function" : "rc-no-function") : "rc-not-received"))}</span>`;
    actions = c.value ? `<button class="btn small" data-action="ctlOpen" data-ch="${c.ch}">${esc(t("rc-set-function"))}</button>` : "";
  }
  return `<div class="swrow ${c.value ? "" : "nosignal"}">
    <div class="rcch">CH ${c.ch}</div>
    ${indicator}
    <div class="rcval">${c.value ? `${c.value} µs` : "–"}</div>
    <div class="rcrole">${role}${waitingNote(`RC${c.ch}_OPTION`)}</div>
    <div class="rcact">${actions}</div>
  </div>`;
}

/** "or pick channel 9", for a control that can't be moved now. */
function channelPick(action, off = false) {
  const free = (state.rc.status?.view.channels ?? []).filter((c) => c.kind === "free" && c.ch > 4);
  if (!free.length) return "";
  return `<span class="muted">${esc(t("rc-or-pick"))}</span> <select id="rcch">${free.map((c) => `<option value="${c.ch}">${esc(t(c.value ? "rc-channel-n" : "rc-channel-n-no-signal", { ch: c.ch }))}</option>`).join("")}</select> <button class="btn" data-action="${action}" ${off ? "disabled" : ""}>${esc(t("rc-use-it"))}</button>`;
}

const COMMON_FUNCTIONS = [153, 65, 31, 4, 17, 41];

/** Every switch function: a click puts it into the save bar. */
function switchForm(m, now) {
  const { options = [], knob_options = [] } = state.rc.choices ?? {};
  const q = m.query.toLowerCase();
  const list = options
    .filter(([v, n]) => !knob_options.includes(v) && (q ? n.toLowerCase().includes(q) || String(v) === q : COMMON_FUNCTIONS.includes(v) || v === now))
    .slice(0, 30);
  // The same function on two switches stops the drone from arming.
  const other = (v) => state.rc.status.view.channels.find((c) => c.ch !== m.ch && (pendingValue(`RC${c.ch}_OPTION`) ?? c.option) === v)?.ch;
  const row = ([v, name]) => {
    const on = other(v);
    const mark = v === now ? chip("pass", t("rc-now")) : on ? `<span class="muted">${esc(t("ctl-on-channel", { ch: on }))}</span>` : "";
    return `<button class="opt" data-action="ctlPick" data-value="${v}" data-name="${esc(name)}" ${v === now || on ? "disabled" : ""}>${esc(name)} ${mark}</button>`;
  };
  return `<input type="text" id="rcq" value="${esc(m.query)}" placeholder="${esc(t("rc-search-placeholder"))}" aria-label="${esc(t("rc-which-function"))}" spellcheck="false" autocomplete="off" autofocus style="width:100%">
    <p class="muted">${esc(q ? t("rc-matches", { n: list.length }) : t("rc-common-functions"))}</p>
    <div class="optlist">${list.map(row).join("")}</div>
    ${m.kind === "3" ? `<p><button class="link" data-action="rcSplit">${esc(t("ctl-split"))}</button></p>` : ""}
    <p class="muted">${esc(t("rc-functions-note"))}</p>`;
}

function knobForm(m) {
  const choices = state.rc.choices;
  const name = (v) => choices?.options.find(([o]) => o === v)?.[1] ?? `option ${v}`;
  const funcs = (choices?.knob_options ?? [219]).map((v) => [v, v === 219 ? t("rc-knob-tune") : t("rc-knob-camera", { name: name(v) })]);
  const r = knobRange(m.tune);
  const tunes = m.func === "219";
  return `<div class="form">
      <label>${esc(t("rc-knob-does"))}</label><div><select data-mfield="func">${funcs.map(([v, n]) => `<option value="${v}" ${String(v) === m.func ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
      ${
        tunes
          ? `<label>${esc(t("rc-knob-tunes"))}</label><div><select data-mfield="tune">${(choices?.tune ?? []).map(([v, n]) => `<option value="${v}" ${String(v) === m.tune ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>${r.target ? ` <span class="muted mono">${esc(r.target)} = ${fmt(r.now)}</span>` : ""}</div>
            <label>${esc(t("rc-knob-down"))}</label><div><input type="number" step="any" data-mfield="min" value="${esc(m.min)}" style="width:110px"></div>
            <label>${esc(t("rc-knob-up"))}</label><div><input type="number" step="any" data-mfield="max" value="${esc(m.max)}" style="width:110px"></div>`
          : ""
      }
    </div>
    <p class="muted">${esc(t(tunes ? "rc-knob-tune-note" : "rc-knob-camera-note"))}</p>`;
}

/** An axis named by the core ("Roll", "Pitch", "Yaw") in the chosen language. */
const axisName = (a) => (["Roll", "Pitch", "Yaw"].includes(a) ? t(`axis-${a.toLowerCase()}-cap`) : a);

function autotuneView() {
  const head = `<h1>AutoTune</h1><p class="lead">${esc(t("at-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-autotune"));
  const a = state.autotune;
  const v = a.view;
  const bp = buildProp();
  const buildLink = (label) => `<button class="link" data-action="go" data-view="build">${esc(label)}</button>`;
  const prop = bp
    ? ""
    : `<div class="banner info">${t("at-enter-prop-html", { link: buildLink(navLabel("build")) })}</div>`;
  if (!v) return head + prop + busy(t("at-reading"));
  const busyOff = state.vehicleBusy ? "disabled" : "";
  const pr = v.prop_in ?? "";
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  const stateChip = { done: chip("pass", t("at-done")), todo: chip("warn", t("at-todo")), optional: chip("info", t("at-optional")), unknown: chip("info", "?") };
  const steps = `<ol class="steps">${v.steps
    .map((s) => `<li class="${s.state}"><div class="stepname">${esc(s.title)} ${stateChip[s.state] ?? ""}</div><div class="muted">${esc(s.detail)}</div>${s.view !== "autotune" ? `<button class="link" data-action="go" data-view="${s.view}">${esc(t("vlogs-open"))}</button>` : ""}</li>`)
    .join("")}</ol>`;
  const optionName = { 17: "AUTOTUNE Mode", 180: "Test autotuned gains", 300: "Scripting1 (QuikTune)" };
  const switchBtn = (opt, label) => `<button class="btn" data-action="rcAssign" data-option="${opt}" data-oname="${esc(optionName[opt] ?? `option ${opt}`)}" ${busyOff}>${esc(label)}</button>`;
  const checks = v.checks
    .map((c) => {
      const btns = [
        c.changes.length ? stageButton(`autotune:${c.id}:${pr}`, { changes: c.changes, label: t("fix-it") }) : "",
        c.switch ? switchBtn(c.switch, t("at-put-on-switch")) : "",
        c.view ? `<button class="btn" data-action="go" data-view="${c.view}">${esc(t("open-page", { page: navLabel(c.view) }))}</button>` : "",
      ].join("");
      return `<div class="banner ${kind(c.status)}"><b>${esc(c.title)}</b> ${esc(c.detail)}${btns ? `<div class="actions">${btns}</div>` : ""}</div>`;
    })
    .join("");
  const sw = v.switches;
  const start = sw.autotune ? t("at-start-channel", { ch: sw.autotune }) : sw.autotune_mode.length ? t("at-start-mode", { pos: sw.autotune_mode[0] }) : t("at-start-none");
  const stop = sw.autotune ? t("at-stop-channel", { ch: sw.autotune }) : t("at-stop-mode");
  const althold = sw.althold.length ? t("at-mode-position", { mode: "AltHold", pos: sw.althold.join(t("at-or")) }) : "AltHold";
  const loiter = sw.position_hold.length ? t("at-mode-position", { mode: "Loiter", pos: sw.position_hold.join(t("at-or")) }) : "Loiter";
  const b = (x) => `<b>${esc(x)}</b>`;
  const field = `<div class="card"><h2>${esc(t("at-field"))}</h2>
    <ol class="fieldlist">
      <li>${esc(t("at-field-1"))}</li>
      <li>${t("at-field-2-html", { loiter: b(loiter), althold: b(althold) })}</li>
      <li>${t("at-field-3-html", { start: b(start) })}</li>
      <li>${esc(t("at-field-4"))}</li>
      <li>${t("at-field-5-html", { stop: b(stop) })}</li>
      <li>${esc(sw.autotune ? t("at-field-6-channel", { ch: sw.autotune }) : t("at-field-6"))}</li>
      <li><b>${esc(sw.autotune ? t("at-field-7-channel", { ch: sw.autotune }) : t("at-field-7"))}</b> ${esc(t("at-field-7-why"))}</li>
    </ol>
    <p class="muted">${esc(sw.test_gains ? t("at-test-gains-on", { ch: sw.test_gains }) : t("at-test-gains-off"))}</p>
    ${sw.test_gains ? "" : `<div class="actions">${switchBtn(180, t("at-add-test-gains"))}</div>`}
  </div>`;
  const rec = `<div class="card"><h2>${esc(v.prop_in ? t("at-settings-for", { prop: v.prop_in }) : t("at-settings"))}</h2>
    ${
      v.recommended.length
        ? `${changesTable(v.recommended, true)}<div class="actions">${stageButton(`autotune:recommended:${pr}`, { changes: v.recommended })}</div>`
        : v.prop_in
          ? `<p>${chip("pass", t("at-set"))} ${esc(t("at-already"))}</p>`
          : ""
    }
    <p class="note">${esc(v.recommended_note)}</p>
    ${bp ? `<p class="note">${esc(t("at-prop-from-build", { prop: fmt(bp) }))} ${buildLink(t("at-edit-build"))}</p>` : ""}
  </div>`;
  const q = v.quiktune;
  const quikFly = `<ol class="fieldlist">
      <li>${esc(t("at-quik-1"))}</li>
      <li>${esc(t("at-quik-2"))}</li>
      <li>${esc(t("at-quik-3"))}</li>
    </ol>`;
  const repo = { script: "<code>VTOL-quicktune.lua</code>", dir: "<code>libraries/AP_Scripting/applets</code>", sd: "<code>APM/scripts</code>" };
  const quikBody = {
    builtin: `<p>${q.enabled ? chip("pass", t("at-on")) : chip("info", t("at-off"))} ${esc(t("at-quik-builtin"))}${q.channel ? " " + esc(t("at-quik-channel", { ch: q.channel })) : ""}</p>
      ${q.changes.length ? `${changesTable(q.changes, true)}` : ""}
      <div class="actions">${q.changes.length ? stageButton(`autotune:quiktune:${pr}`, { changes: q.changes, label: t("at-quik-turn-on") }) : ""}${q.channel ? "" : switchBtn(q.function, t("at-quik-switch"))}</div>
      ${quikFly}`,
    script: `<p>${t("at-quik-script-html", repo)}</p>`,
    scripting_off: `<p>${t("at-quik-scripting-off-html", repo)}</p>
      ${changesTable(q.changes, true)}<div class="actions">${stageButton(`autotune:quiktune:${pr}`, { changes: q.changes, label: t("at-scripting-on"), primary: false })}</div>`,
    unsupported: `<p class="muted">${esc(t("at-quik-unsupported"))}</p>`,
  }[q.availability];
  const quik = `<div class="card"><h2>QuikTune ${chip("info", t("at-optional"))}</h2>
    <p class="muted">${esc(t("at-quik-lead"))}</p>${quikBody}</div>`;
  const lr = v.log;
  const after = `<div class="card"><h2>${esc(t("at-after"))}</h2>
    ${
      lr
        ? lr.ran
          ? `<p>${lr.saved.length ? `${chip("pass", t("at-saved"))} ${t("at-saved-for-html", { axes: `<b>${esc(lr.saved.map(axisName).join(", "))}</b>` })}` : `${chip("warn", t("at-not-saved"))} ${esc(t("at-not-saved-why"))}`}${lr.completed.length ? " " + esc(t("at-finished", { axes: lr.completed.map(axisName).join(", ") })) : ""}</p>
            ${lr.messages.length ? `<ul class="plain">${lr.messages.map((m) => `<li><code>${esc(m)}</code></li>`).join("")}</ul>` : ""}
            <div class="actions"><button class="btn" data-action="go" data-view="pid">${esc(t("at-step-response"))}</button></div>`
          : `<p class="muted">${esc(t("at-log-no-autotune"))}</p>`
        : `<p class="muted">${esc(t("at-open-log"))}</p>`
    }
    <div class="actions"><button class="btn" data-action="go" data-view="history">${esc(navLabel("logs"))}</button></div>
    ${
      v.after.length
        ? `<h3>${esc(t("at-optional-after"))}</h3><p class="muted">${esc(t("at-optional-after-why"))}</p>${changesTable(v.after, true)}
          <div class="actions">${stageButton(`autotune:after:${pr}`, { changes: v.after, primary: false })}</div>`
        : ""
    }
  </div>`;
  return `${head}${prop}${steps}
    ${checks || `<div class="banner pass"><b>${esc(t("at-ready"))}</b> ${esc(t("at-ready-why"))}</div>`}
    <div class="cols3">
      <div>${rec}${quik}</div>
      <div>${field}</div>
      <div>${after}</div>
    </div>`;
}

function assistantView() {
  const head = `<h1>${esc(navLabel("assistant"))}</h1><p class="lead">${esc(t("ai-lead"))}</p>`;
  const s = state.mcp.status;
  if (!s) return head + busy(t("ai-reading"));
  const token = state.mcp.showToken ? s.token : "•".repeat(32);
  const url = s.url ?? "http://127.0.0.1:47653/mcp";
  const claude = `claude mcp add --transport http ardutune ${url} --header "Authorization: Bearer ${s.token}"`;
  const json = JSON.stringify({ mcpServers: { ardutune: { type: "http", url, headers: { Authorization: `Bearer ${s.token}` } } } }, null, 2);
  const copy = (text) => `<button class="btn small" data-action="copyText" data-text="${esc(text)}">${esc(t("ai-copy"))}</button>`;
  const plugin = "/plugin install ardutune --marketplace evidolob/ardutune";
  return `${head}
    <div class="card">
      <h2>${esc(t("ai-server"))} ${s.running ? chip("pass", t("at-on")) : chip("info", t("at-off"))}</h2>
      <p class="muted">${s.running ? t("ai-listening-html", { url: `<code>${esc(url)}</code>` }) : esc(t("ai-off"))}</p>
      <div class="actions">
        <button class="btn ${s.running ? "" : "primary"}" data-action="mcpToggle" data-on="${!s.running}">${esc(t(s.running ? "ai-turn-off" : "ai-turn-on"))}</button>
      </div>
      <label class="check" style="margin-top:12px"><input type="checkbox" data-action="mcpReadOnly" data-on="${!s.read_only}" ${s.read_only ? "checked" : ""}> <b>${esc(t("ai-read-only"))}</b></label>
      <p class="muted" style="margin:4px 0 0">${esc(t(s.read_only ? "ai-read-only-on" : "ai-read-only-off"))}</p>
    </div>
    <div class="card">
      <h2>${esc(t("ai-connect"))}</h2>
      <div class="form gpsform">
        <label>${esc(t("ai-token"))}</label><div><code>${esc(token)}</code> <button class="link" data-action="mcpShowToken">${esc(t(state.mcp.showToken ? "hide" : "show"))}</button> ${copy(s.token)} <button class="link" data-action="mcpNewToken">${esc(t("ai-new-token"))}</button></div>
      </div>
      <h3>Claude Code</h3>
      <p class="muted">${esc(t("ai-plugin"))}</p>
      <pre class="snippet">${esc(plugin)}</pre>
      <div class="actions">${copy(plugin)}</div>
      <p class="muted">${esc(t("ai-claude-code"))}</p>
      <pre class="snippet">${esc(claude.replace(s.token, state.mcp.showToken ? s.token : "<token>"))}</pre>
      <div class="actions">${copy(claude)}</div>
      <h3>Claude Desktop</h3>
      <p class="muted">${t("ai-desktop-html", { file: "<code>ArduTune.mcpb</code>", link: `<code>github.com/evidolob/ardutune/releases</code>` })}</p>
      <h3>${esc(t("ai-other"))}</h3>
      <p class="muted">${esc(t("ai-other-how"))}</p>
      <pre class="snippet">${esc(state.mcp.showToken ? json : json.replace(s.token, "<token>"))}</pre>
      <div class="actions">${copy(json)}</div>
      <p class="muted">${t("ai-stdio-html", { cmd: "<code>ardutune mcp</code>", env: "<code>ARDUTUNE_MCP_TOKEN</code>" })}</p>
      <p class="muted">${esc(t("ai-token-note"))}</p>
    </div>
    <div class="card">
      <h2>${esc(t("ai-can-do"))}</h2>
      <ul class="plain">
        <li>${esc(t("ai-can-1"))}</li>
        <li>${esc(t("ai-can-2"))}</li>
        <li>${esc(t(s.read_only ? "ai-can-3-read-only" : "ai-can-3"))}</li>
      </ul>
    </div>
    <div class="card">
      <h2>${esc(t("ai-activity"))}</h2>
      ${
        s.activity.length
          ? `<table class="ports"><tr><th>${esc(t("ai-time"))}</th><th>${esc(t("ai-tool"))}</th><th></th></tr>${s.activity
              .map((a) => `<tr><td class="muted">${esc(a.time)}</td><td class="mono">${esc(a.tool)}</td><td>${a.ok ? chip("pass", "ok") : chip("warn", t("ai-error"))}</td></tr>`)
              .join("")}</table>`
          : `<p class="muted">${esc(t("ai-nothing"))}</p>`
      }
    </div>`;
}

/** What the PIDs page shows of flights: the log opened by hand when this drone flew it, else its newest flight. */
function pidsFlight() {
  const l = state.log;
  // Within a sentence: "flight 4".
  const named = (n) => (n ? t("logs-flight-n", { n }).replace(/^./, (c) => c.toLowerCase()) : null);
  const f = (state.history ?? []).find((g) => g.connected)?.flights[0];
  if (l && (!l.auto || !f || f.path === l.path) && (!l.vehicle?.uid || !state.vehicle.uid || l.vehicle.uid === state.vehicle.uid)) return { open: true, path: l.path, title: named(historyFlights().get(l.path)?.number) ?? l.file_name };
  return f ? { open: false, path: f.path, title: named(f.number), when: f.when } : null;
}

/** Whether the drone's rate gains are no longer those a flight was flown with. */
function gainsChanged(report) {
  const differ = (a, b) => a !== null && b !== null && b !== undefined && Math.abs(a - b) > Math.max(Math.abs(a), Math.abs(b)) * 1e-4;
  return report.axes.some((a) => {
    const now = state.pids.view.axes.find((x) => x.axis === a.axis);
    return now && ["p", "i", "d", "ff", "fltd"].some((k, i) => differ(a.gains[k], now.rate[i]?.value));
  });
}

/** The step response of each axis against its target, 1. Yaw is dashed. */
function stepChart(axes, seconds) {
  const drawn = axes.filter((a) => a.curve?.length);
  if (!drawn.length) return "";
  const top = Math.min(2.5, Math.max(1.3, ...drawn.flatMap((a) => a.curve.map(([, v]) => v))) + 0.05);
  const x = (at) => (34 + (at / (seconds * 1000)) * 396).toFixed(1);
  const y = (v) => (165 - (Math.max(0, Math.min(top, v)) / top) * 157).toFixed(1);
  const lines = drawn.map((a) => `<polyline class="axis-${esc(a.axis)}" points="${a.curve.map(([at, v]) => `${x(at)},${y(v)}`).join(" ")}"/>`).join("");
  return `<svg class="stepchart" viewBox="0 0 440 190" role="img" aria-label="${esc(t("pids-step"))}">
      <path class="gridline" d="M34 ${y(0)}H430M34 ${y(0.5)}H430"/><path class="target" d="M34 ${y(1)}H430"/>${lines}
      <text x="4" y="${Number(y(1)) + 4}">${num(1, 1)}</text><text x="4" y="${Number(y(0.5)) + 4}">${num(0.5, 1)}</text><text x="4" y="169">0</text>
      <text x="34" y="184">0</text><text x="430" y="184" text-anchor="end">${esc(ms(seconds * 1000))}</text></svg>`;
}

/** How far each axis overshoots, in its line's colour. */
function stepKey(r) {
  const allAutotune = r.axes.every((x) => x.includes_autotune);
  return `<div class="axiskey">${r.axes
    .map((x) => {
      const name = ["roll", "pitch", "yaw"].includes(x.axis) ? t(`axis-${x.axis}-cap`) : x.axis;
      const over = x.step?.overshoot_pct;
      const how = x.step ? `<span class="${over > 25 ? "failtext" : over > 15 ? "warntext" : ""}">${esc(t("pids-over", { v: num(Math.max(0, over)) }))}</span>` : `<span class="muted">${esc(t("pid-not-enough"))}</span>`;
      return `<span><b class="axis-${esc(x.axis)}">${esc(name)}</b> ${how}${x.axis === "yaw" && x.step ? ` ${esc(t("pids-dashed"))}` : ""} ${x.includes_autotune && !allAutotune ? chip("warn", t("pid-includes-autotune")) : ""}</span>`;
    })
    .join("") + (allAutotune ? chip("warn", t("pid-includes-autotune")) : "")}</div>`;
}

function pidsStepCards() {
  const f = pidsFlight();
  const card = (title, body) => `<div class="card"><h2>${esc(title)}</h2>${body}</div>`;
  if (state.loadingLog) return card(t("pids-step"), busy(t("ov-reading", { file: state.loadingLog })));
  if (!f) return card(t("pids-step"), `<p class="muted">${esc(t(state.historyBusy ? "history-reading" : "pids-no-flight"))}</p><div class="actions"><button class="btn" data-action="go" data-view="history">${esc(navLabel("logs"))}</button></div>`);
  const title = t("pids-step-flight", { flight: f.title });
  if (state.pids.opening) return card(title, busy(t("pids-opening", { flight: f.title })));
  if (!f.open) {
    const failed = state.pids.failed?.path === f.path ? `<div class="banner fail">${esc(state.pids.failed.error)}</div>` : "";
    return card(title, failed + `<p class="muted">${esc(t("pids-open-lead", { when: f.when ? `${f.when} UTC` : t("no-gps-time") }))}</p>
      <div class="actions"><button class="btn" data-action="openFlightPids" data-path="${esc(f.path)}">${esc(t("pids-show-flight", { flight: f.title }))}</button></div>`);
  }
  const a = state.analyses.pid;
  if (!a || a.loading) return card(title, busy(t("analysing")));
  const link = `<div class="actions"><button class="btn" data-action="go" data-view="pid">${esc(t("pids-open-in-logs", { flight: f.title }))}</button></div>`;
  if (a.error) return card(title, `<p class="muted">${esc(a.error)}</p>${link}`);
  const r = a.data.report;
  const suggested = (rows, source, primary) => (rows.length ? `<ul class="plain axislist">${rows.map((x) => `<li><span class="mono">${esc(x.name)}</span> ${fmt(x.current)} → <b>${fmt(x.value)}</b><div class="muted">${esc(x.reason)}</div></li>`).join("")}</ul><div class="actions">${stageButton(source, { primary: primary })}</div>` : "");
  const changed = gainsChanged(r);
  return (
    card(title, `${changed ? `<div class="banner info">${esc(t("pids-changed-since"))}</div>` : ""}
      ${stepChart(r.axes, r.response_s)}${stepKey(r)}${link}`) +
    (r.suggestions.length ? card(t("pids-suggested"), suggested(r.suggestions, "pid", false)) : "") +
    (r.autotune.length ? card(t("pid-autotune-unsaved"), suggested(r.autotune, "pid_autotune", false)) : "")
  );
}

/** A gain as shown: four digits. AutoTune saves long ones, such as 0.05429947. */
const shortGain = (v) => Number(v.toPrecision(4));

/** A gain in a table: a number the Up and Down keys change in small steps, about 5% of it. */
function gainCell(c, label) {
  if (!c) return `<td class="muted">–</td>`;
  const staged = pendingValue(c.name);
  const value = staged ?? c.value;
  // What was typed here shows as typed.
  const shown = c.name in state.pids.staged ? Number(value.toPrecision(6)) : shortGain(value);
  const size = Math.abs(c.value) || (c.range ? c.range[1] / 20 : 1);
  const step = Number((size / 20).toPrecision(1));
  // Only an edit: ArduPilot's own values can be outside (AutoTune sets a yaw error filter of 2 Hz).
  const outside = staged !== undefined && c.range && value !== 0 && (value < c.range[0] || value > c.range[1]);
  const hint = [`${c.name} = ${fmt(value)}`, staged !== undefined ? t("pids-now", { v: fmt(c.value) }) : "", c.range ? t("params-range", { lo: fmt(c.range[0]), hi: fmt(c.range[1]) }) : ""].filter(Boolean).join(" · ");
  return `<td><input type="number" class="gain ${staged !== undefined ? "edited" : ""} ${outside ? "outside" : ""}" step="any" id="gain-${esc(c.name)}" data-step="${step}" data-scope="pids" data-sname="${esc(c.name)}" value="${shown}" title="${esc(hint)}" aria-label="${esc(`${label}, ${c.name}`)}"></td>`;
}

function pidsView() {
  const head = `<h1>${esc(navLabel("pids"))}</h1><p class="lead">${esc(t("pids-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-config"));
  const v = state.pids.view;
  if (!v) return head + busy(t("pids-reading"));
  const table = (title, key, columns, note) => `<div class="card"><h2>${esc(title)}</h2><div class="scroll-x"><table class="gains">
      <thead><tr><th scope="col">${esc(t("pids-axis"))}</th>${columns.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead>
      <tbody>${v.axes.map((a) => `<tr><th scope="row">${esc(t(`axis-${a.axis}-cap`))}</th>${a[key].map((c, i) => gainCell(c, `${t(`axis-${a.axis}-cap`)} ${columns[i]}`)).join("")}</tr>`).join("")}</tbody>
    </table></div>${note ? `<p class="muted">${esc(note)}</p>` : ""}</div>`;
  const [filters, ...groups] = v.groups.map((g) => `<div class="card"><h2>${esc(g.title)}</h2>${g.settings.map((x) => formRow(x, "pids")).join("")}</div>`);
  const edited = v.axes.flatMap((a) => [...a.rate, ...a.limits]).filter((c) => c?.range && pendingValue(c.name));
  const outside = edited.filter((c) => pendingValue(c.name) < c.range[0] || pendingValue(c.name) > c.range[1]);
  return `${head}
    ${v.checks.map((c) => `<div class="banner ${c.status === "warn" || c.status === "fail" ? c.status : "info"}"><b>${esc(c.title)}</b> ${esc(c.detail)}</div>`).join("")}
    ${outside.map((c) => `<div class="banner warn">${esc(t("pids-outside", { name: c.name, v: fmt(pendingValue(c.name)), lo: fmt(c.range[0]), hi: fmt(c.range[1]) }))}</div>`).join("")}
    <div class="configgrid wide pids">
      <div>
        ${table(t("pids-rate"), "rate", ["P", "I", "D", "FF", t("pids-col-dfilter")])}
        ${filters ?? ""}
        ${table(t("pids-angle"), "limits", [t("pids-col-angle"), t("pids-col-target"), t("pids-col-error"), t("pids-col-slew")], t("pids-angle-note"))}
        ${groups.join("")}
      </div>
      <div>${pidsStepCards()}</div>
    </div>`;
}

function configView() {
  const head = `<h1>${esc(navLabel("config"))}</h1><p class="lead">${esc(t("cfg-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-config"));
  const v = state.config.view;
  if (!v) return head + busy(t("cfg-reading"));
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  const value = (name) => pendingValue(name) ?? formSettings("config").find((s) => s.name === name)?.value;
  const cls = value("FRAME_CLASS");
  const type = value("FRAME_TYPE");
  const preview = cls === 1 ? v.previews.find(([ft]) => ft === type)?.[1] : null;
  const frameChanged = pendingValue("FRAME_CLASS") !== undefined || pendingValue("FRAME_TYPE") !== undefined;
  const labels = { AHRS_ORIENTATION: t("cfg-orientation"), BATT_MONITOR: t("cfg-type") };
  const placed = new Set();
  /** The panel with the settings of the group that has `name`, and what goes under them. */
  const card = (name, title, after = "") => {
    const g = v.groups.find((x) => x.settings.some((y) => y.name === name));
    placed.add(g);
    return g || after ? `<div class="card"><h2>${esc(title ?? g?.title)}</h2>${(g?.settings ?? []).map((x) => formRow(x, "config", labels[x.name])).join("")}${after}</div>` : "";
  };
  const diagram = preview
    ? `${quadSvg(preview, 'class="numbered topview"')}<p class="note">${esc(t("cfg-diagram-note"))}${frameChanged ? " " + esc(t("cfg-diagram-test")) : ""}</p>`
    : cls && cls !== 1
      ? `<p class="note">${esc(t("cfg-quads-only"))}</p>`
      : "";
  const steps = `<p class="muted">${esc(t("cfg-esc-lead"))}</p>
      <ol class="fieldlist">
        <li>${esc(t("cfg-esc-1"))}</li>
        <li>${esc(t("cfg-esc-2"))}</li>
        <li>${esc(t("cfg-esc-3"))}</li>
        <li>${esc(t("cfg-esc-4"))}
          <ul class="plain"><li><b>AM32:</b> AM32 Configurator (am32.ca)</li><li><b>Bluejay, BLHeli_S:</b> ${esc(t("cfg-tool-bluejay"))}</li><li><b>BLHeli_32:</b> ${esc(t("cfg-tool-blheli32"))}</li></ul></li>
        <li>${esc(t("cfg-esc-5"))}</li>
      </ol>
      <p class="muted">${esc(t("cfg-esc-safety"))}</p>
      <div class="actions"><button class="btn" data-action="disconnect">${esc(t("cfg-disconnect"))}</button></div>`;
  const open = Boolean(state.escSteps);
  const tool = `${escToolHint()}<button class="link" data-action="toggleEscSteps" aria-expanded="${open}">${esc(t(open ? "cfg-esc-hide" : "cfg-esc-show"))}</button>${open ? steps : ""}`;
  const columns = [
    card("FRAME_CLASS", null, diagram),
    card("MOT_SPIN_ARM") + card("SERVO_BLH_AUTO", t("cfg-esc-title"), tool),
    card("AHRS_ORIENTATION", null, `<p class="note">${esc(t("cfg-board-note"))}</p>`) +
      card("BATT_MONITOR", t("cfg-battery"), `<p class="note">${t("cfg-battery-note-html", { link: `<button class="link" data-action="go" data-view="battery">${esc(navLabel("battery"))}</button>` })}</p>`),
  ];
  const rest = v.groups.filter((g) => !placed.has(g)).map((g) => card(g.settings[0].name)).join("");
  return `${head}
    ${v.checks.map((c) => `<div class="banner ${kind(c.status)}"><b>${esc(c.title)}</b> ${esc(c.detail)}</div>`).join("")}
    <div class="cols3">${columns.map((c, n) => `<div>${c}${n === 2 ? rest : ""}</div>`).join("")}</div>`;
}

/** The configurator for the ESC firmware in the drone build. */
function escToolHint() {
  const esc_ = state.profile?.profile?.esc;
  const tool = {
    blheli_s: ["Bluejay / BLHeli_S", t("cfg-tool-bluejay")],
    am32: ["AM32", "AM32 Configurator (am32.ca)"],
    blheli32: ["BLHeli_32", t("cfg-tool-blheli32")],
  }[esc_];
  return tool
    ? `<p>${t("cfg-your-esc-html", { esc: esc(tool[0]), tool: esc(tool[1]) })}</p>`
    : `<p>${t("cfg-set-esc-html", { link: `<button class="link" data-action="go" data-view="build">${esc(navLabel("build"))}</button>` })}</p>`;
}

function portsView() {
  const head = `<h1>${esc(navLabel("ports"))}</h1><p class="lead">${esc(t("ports-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-ports"));
  const v = state.serial.view;
  if (!v) return head + busy(t("ports-reading"));
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  const checks = v.checks
    .map((c) => {
      const btn =
        c.setup && c.port === null
          ? `<div class="actions"><button class="btn primary" data-action="portPick" data-setup="${c.setup}">${esc(t("ports-choose"))}</button></div>`
          : c.port !== null
            ? `<div class="actions"><button class="btn" data-action="portEdit" data-n="${c.port}">${esc(t("ports-change-n", { port: `SERIAL${c.port}` }))}</button></div>`
            : "";
      return `<div class="banner ${kind(c.status)}"><b>${esc(c.title)}</b> ${esc(c.detail)}${btn}</div>`;
    })
    .join("");
  const setupName = (id) => v.setups.find((s) => s.id === id)?.name;
  const rows = v.ports
    .map((p) => {
      const what = p.usb
        ? `USB <span class="muted">· ${esc(p.protocol_name)}</span>`
        : p.protocol === -1
          ? `<span class="muted">${esc(t("ports-nothing"))}</span>`
          : `${esc(setupName(p.setup) && p.setup !== "off" ? setupName(p.setup) : p.protocol_name)}${p.setup && setupName(p.setup) !== p.protocol_name && p.setup !== "off" ? ` <span class="muted">· ${esc(p.protocol_name)}</span>` : ""}`;
      const opts = p.options.length ? ` <span class="muted">· ${esc(p.options.join(", "))}</span>` : "";
      const live = p.live ? esc(p.live) : p.rx_bps === null ? "" : `<span class="muted">${esc(t("ports-quiet"))}</span>`;
      const waiting = waitingNote(...["PROTOCOL", "BAUD", "OPTIONS"].map((x) => `SERIAL${p.n}_${x}`));
      return `<tr class="${p.protocol === -1 && !waiting ? "dim" : ""}">
        <td><b>SERIAL${p.n}</b>${p.hw ? ` <span class="muted">${esc(p.usb ? "USB" : p.hw)}</span>` : ""}</td>
        <td>${what}${opts}${waiting}</td>
        <td class="muted">${p.usb || p.protocol === -1 ? "" : esc(p.baud_name ?? "")}</td>
        <td>${live}</td>
        <td class="num">${p.usb ? "" : `<button class="btn small" data-action="portEdit" data-n="${p.n}">${esc(t("change"))}</button>`}</td>
      </tr>`;
    })
    .join("");
  return `${head}
    ${checks}
    <div class="card"><h2>${esc(t("ports-list"))}</h2>
      <table class="ports"><tr><th>${esc(t("ports-port"))}</th><th>${esc(t("ports-does"))}</th><th>${esc(t("ports-baud"))}</th><th>${esc(t("ports-live"))}</th><th></th></tr>${rows}</table>
      ${v.traffic ? "" : `<p class="note">${esc(t("ports-no-traffic"))}</p>`}
      <p class="note">${esc(t(v.traffic ? "ports-wiring-uart" : "ports-wiring"))}</p>
    </div>`;
}

/** The settings of a page ("gps", "config", "pids") with their staged edits. */
const formSettings = (scope) => {
  if (scope === "pids") {
    const v = state.pids.view;
    return v ? [...v.axes.flatMap((a) => [...a.rate, ...a.limits]).filter(Boolean), ...v.groups.flatMap((g) => g.settings)] : [];
  }
  if (scope === "osd") {
    const v = state.osd.view;
    return v ? [...v.groups, ...v.screens].flatMap((g) => g.settings) : [];
  }
  return (scope === "gps" ? state.gps.page?.settings : state.config.view?.groups)?.flatMap((g) => g.settings) ?? [];
};

/** Video systems and the grid their goggles draw: [id, columns, rows]. */
const OSD_SYSTEMS = [
  ["dji", 53, 20],
  ["walksnail", 53, 20],
  ["hdzero", 50, 18],
  ["wtfos", 60, 22],
  ["sd", 30, 16],
];
/** OSDn_TXT_RES: the grid ArduPilot tells the goggles. */
const OSD_GRIDS = [[30, 16], [50, 18], [60, 22], [53, 20]];

const osdName = (id, field, n = state.osd.screen) => `OSD${n}_${id}_${field}`;
const osdItem = (id) => state.osd.view?.items.find((x) => x.id === id);
/** An item parameter as it will be once saved. */
const osdValue = (name) => pendingValue(name) ?? state.osd.view.values[name];
const osdAt = (it) => ({ x: osdValue(osdName(it.id, "X")) ?? 0, y: osdValue(osdName(it.id, "Y")) ?? 0 });
const osdOn = (it) => !!osdValue(osdName(it.id, "EN"));
/** A sample's cells: "{km/h}" is one symbol. */
const osdCells = (row) => row.match(/\{[^}]+\}|./gu) ?? [];
const osdWidth = (it) => Math.max(...it.rows.map((r) => osdCells(r).length));

/** The grid to draw: the pilot's video system, kept per drone; before they choose, what fits the drone's settings. */
function osdSystem() {
  const v = state.osd.view;
  const uid = state.vehicle?.uid;
  const find = (id) => OSD_SYSTEMS.find((x) => x[0] === id);
  if (v.kind !== "displayport") return find("sd");
  const chosen = find(state.osd.system?.uid === uid ? state.osd.system.id : safeGet(`ardutune.osd.${uid}`));
  if (chosen) return chosen;
  const res = formSettings("osd").find((s) => s.name === "OSD1_TXT_RES")?.value ?? 0;
  if (res) return find(["sd", "hdzero", "wtfos", "dji"][res] ?? "dji");
  const beyond = Object.entries(v.values).some(([name, x]) => (name.endsWith("_X") ? x >= 30 : name.endsWith("_Y") && x >= 16) && v.values[name.replace(/_[XY]$/, "_EN")]);
  return find(beyond ? "dji" : "sd");
}

/** The cells an item covers, as "x,y"; the thin lines of the horizon cover none. */
function osdCovers(it, at = osdAt(it)) {
  if (it.see_through) return [];
  return it.rows.flatMap((r, dy) => osdCells(r).flatMap((c, dx) => (c === " " ? [] : [`${at.x - it.left + dx},${at.y + dy}`])));
}

const osdFits = (it, at, cols, rows) => at.x - it.left >= 0 && at.x - it.left + osdWidth(it) <= cols && at.y >= 0 && at.y + it.rows.length <= rows;

/** Items shown on the chosen screen, those that leave the grid, and pairs drawn over each other. */
function osdLayout() {
  const [, cols, rows] = osdSystem();
  const items = state.osd.view.items.filter((it) => it.drawn && osdOn(it));
  const outside = items.filter((it) => !osdFits(it, osdAt(it), cols, rows));
  const at = new Map();
  const pairs = new Map();
  for (const it of items) {
    for (const cell of osdCovers(it)) {
      const other = at.get(cell);
      if (other) pairs.set(`${other.id} ${it.id}`, [other, it]);
      else at.set(cell, it);
    }
  }
  return { cols, rows, items, outside, pairs: [...pairs.values()], taken: at };
}

/** Puts OSD values into the save bar; one the drone has already leaves it. */
function osdEdit(values, patch = {}) {
  const rest = dropEdits(new Set(Object.keys(values)));
  for (const [name, value] of Object.entries(values)) {
    const now = state.osd.view.values[name] ?? formSettings("osd").find((s) => s.name === name)?.value;
    if (value !== now) rest.osd.staged[name] = value;
  }
  rest.osd = { ...rest.osd, ...patch };
  set(rest);
}

/** Moves an item, as far as the grid goes. */
function osdMove(it, x, y) {
  const at = osdClamp(it, x, y);
  osdEdit({ [osdName(it.id, "X")]: at.x, [osdName(it.id, "Y")]: at.y }, { sel: it.id });
}

function osdClamp(it, x, y) {
  const [, cols, rows] = osdSystem();
  const within = (v, lo, hi) => Math.max(lo, Math.min(Math.max(lo, hi), Math.round(v)));
  return { x: within(x, it.left, cols - osdWidth(it) + it.left), y: within(y, 0, rows - it.rows.length) };
}

/** Shows or hides an item; one that would leave the grid or cover another goes to the nearest free place. */
function osdToggle(id, on) {
  const it = osdItem(id);
  const values = { [osdName(id, "EN")]: on ? 1 : 0 };
  if (on && it.drawn) {
    const { cols, rows, taken } = osdLayout();
    const free = (at) => osdFits(it, at, cols, rows) && !osdCovers(it, at).some((c) => taken.has(c));
    const from = osdAt(it);
    if (!free(from)) {
      let best = null;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const far = Math.hypot(x - from.x, (y - from.y) * 2);
          if ((!best || far < best.far) && free({ x, y })) best = { x, y, far };
        }
      }
      const at = best ?? osdClamp(it, from.x, from.y);
      values[osdName(id, "X")] = at.x;
      values[osdName(id, "Y")] = at.y;
    }
  }
  osdEdit(values, { sel: on && it.drawn ? id : state.osd.sel === id ? null : state.osd.sel });
}

/** The item being dragged in the preview: moved on the page only, until let go. */
let osdDrag = null;
const osdPlace = (id, at, left) => {
  const el = document.getElementById(`osd-${id}`);
  el?.style.setProperty("--x", at.x - left);
  el?.style.setProperty("--y", at.y);
};
document.addEventListener("pointerdown", (e) => {
  const el = e.button === 0 && e.target.closest?.("[data-osd]");
  if (!el) return;
  e.preventDefault();
  el.focus({ preventScroll: true });
  const it = osdItem(el.dataset.osd);
  const from = osdAt(it);
  osdDrag = { it, from, at: from, px: e.clientX, py: e.clientY };
});
document.addEventListener("pointermove", (e) => {
  const screen = osdDrag && document.getElementById("osdscreen");
  if (!screen) return;
  const { it, from, px, py } = osdDrag;
  const [, cols, rows] = osdSystem();
  const box = screen.getBoundingClientRect();
  // A click with a shaky hand isn't a move, also for an item outside the grid.
  if (from === osdDrag.at && Math.hypot(e.clientX - px, e.clientY - py) < 4) return;
  osdDrag.at = osdClamp(it, from.x + ((e.clientX - px) * cols) / box.width, from.y + ((e.clientY - py) * rows) / box.height);
  osdPlace(it.id, osdDrag.at, it.left);
});
document.addEventListener("pointerup", () => {
  if (!osdDrag) return;
  const { it, from, at } = osdDrag;
  osdDrag = null;
  if (at === from) set({ osd: { ...state.osd, sel: it.id } });
  else osdMove(it, at.x, at.y);
});
document.addEventListener("pointercancel", () => {
  if (osdDrag) osdPlace(osdDrag.it.id, osdDrag.from, osdDrag.it.left);
  osdDrag = null;
});

/** What the pilot sees in the goggles, on their grid. */
function osdPreview({ cols, rows, items, outside, pairs }) {
  const bad = new Set([...outside, ...pairs.flat()].map((x) => x.id));
  const drawn = items
    .map((it) => {
      const at = osdAt(it);
      const cls = `osditem${it.id === state.osd.sel ? " sel" : ""}${bad.has(it.id) ? " bad" : ""}`;
      const text = it.rows
        .map((r) => `<div>${osdCells(r).map((c) => (c === " " ? "<i></i>" : c.length > 2 ? `<i class="u n${c.length - 2}">${esc(c.slice(1, -1))}</i>` : `<i class="u">${esc(c)}</i>`)).join("")}</div>`)
        .join("");
      return `<div class="${cls}" id="osd-${it.id}" data-osd="${it.id}" tabindex="0" role="button" title="${esc(it.label)}" aria-label="${esc(t("osd-item-at", { item: it.label, x: at.x, y: at.y }))}" style="--x:${at.x - it.left};--y:${at.y}">${text}</div>`;
    })
    .join("");
  return `<div class="osdframe"><div class="osdscreen" id="osdscreen" style="--cols:${cols};--rows:${rows}">${drawn}</div></div>`;
}

function osdView() {
  const head = `<h1>${esc(navLabel("osd"))}</h1><p class="lead">${esc(t("osd-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-osd"));
  const v = state.osd.view;
  if (!v) return head + busy(t("osd-reading"));
  if (!v.screens.length) return head + `<div class="banner info">${esc(t("osd-none"))}</div>`;
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  const cells = state.profile?.profile?.cells ?? 0;
  const checks = v.checks
    .map((c) => {
      const buttons = [
        c.changes.length ? stageButton(c.source, { changes: c.changes, label: t("fix-it"), primary: c.status === "fail" }) : "",
        c.ports_link ? `<button class="btn ${c.status === "fail" ? "primary" : ""}" data-action="goPorts">${esc(navLabel("ports"))}…</button>` : "",
        c.cells && pendingValue("OSD_CELL_COUNT") === undefined
          ? `<button class="btn" data-action="osdSet" data-name="OSD_CELL_COUNT" data-value="${cells}">${esc(cells ? t("osd-set-cells-n", { n: cells }) : t("osd-set-cells-auto"))}</button>`
          : "",
      ].join("");
      return `<div class="banner ${kind(c.status)}"><b>${esc(c.title)}</b> ${esc(c.detail)}${buttons ? `<div class="actions">${buttons}</div>` : ""}</div>`;
    })
    .join("");

  const screen = v.screens.find((x) => x.number === state.osd.screen) ?? v.screens[0];
  const n = screen.number;
  const willShow = !!(pendingValue(`OSD${n}_ENABLE`) ?? (screen.enabled ? 1 : 0));
  const tabs = `<span class="seg right">${v.screens
    .map((x) => `<button class="${x.number === n ? "on" : ""}${x.enabled ? "" : " dim"}" data-action="osdScreen" data-n="${x.number}" title="${esc(t(x.enabled ? "osd-screen-on" : "osd-screen-off", { n: x.number }))}">${x.number}</button>`)
    .join("")}</span>`;
  const title = `<h2>${esc(t("osd-screen-title", { n }))} ${tabs}</h2>`;
  const groups = v.groups.map((g) => `<div class="card"><h2>${esc(g.title)}</h2>${g.settings.map((s) => formRow(s, "osd")).join("")}</div>`);
  // The switch between screens under the screen's own settings.
  const settings = (first) => `<div class="cols3"><div>${first}${groups.slice(2).join("")}</div>${groups.slice(0, 2).map((c) => `<div>${c}</div>`).join("")}</div>`;
  const own = `<div class="card"><h2>${esc(t("osd-screen-settings", { n }))}</h2>${screen.settings.map((s) => formRow(s, "osd")).join("")}</div>`;
  if (!screen.items) {
    const what = !willShow
      ? `<p>${esc(t("osd-screen-is-off", { n }))}</p><div class="actions first"><button class="btn primary" data-action="osdSet" data-name="OSD${n}_ENABLE" data-value="1">${esc(t("osd-turn-on", { n }))}</button></div>`
      : `<p>${esc(t(screen.enabled ? "osd-restart-for-items" : "osd-save-for-items", { n }))}</p>${screen.enabled ? `<div class="actions first"><button class="btn primary" data-action="reboot" ${state.vehicleBusy || state.vehicle.armed ? "disabled" : ""}>${esc(t("modal-reboot-now"))}</button></div>` : ""}`;
    return head + checks + `<div class="card">${title}${what}</div>` + settings("");
  }

  const [system] = osdSystem();
  const lay = osdLayout();
  const names = (list) => list.map((x) => x.label).join(", ");
  const problems = [
    lay.outside.length ? `<div class="banner warn">${esc(t("osd-outside", { items: names(lay.outside), cols: lay.cols, rows: lay.rows }))}</div>` : "",
    lay.pairs.length ? `<div class="banner warn">${esc(t("osd-overlap", { items: lay.pairs.map((p) => p.map((x) => x.label).join(" + ")).join(", ") }))}</div>` : "",
  ].join("");
  const res = `OSD${n}_TXT_RES`;
  const sent = pendingValue(res) ?? screen.settings.find((s) => s.name === res)?.value;
  const match = OSD_GRIDS.findIndex(([c, r]) => c === lay.cols && r === lay.rows);
  const mismatch =
    v.kind === "displayport" && sent !== undefined && sent !== match && OSD_GRIDS[sent]
      ? `<p class="note">${esc(t("osd-grid-differs", { sent: OSD_GRIDS[sent].join("×"), cols: lay.cols, rows: lay.rows }))} <button class="link" data-action="osdSet" data-name="${res}" data-value="${match}">${esc(t("osd-grid-send", { cols: lay.cols, rows: lay.rows }))}</button></p>`
      : "";
  const picker =
    v.kind === "displayport"
      ? `<label>${esc(t("osd-system"))} <select id="osdsystem">${OSD_SYSTEMS.map(([id, c, r]) => `<option value="${id}" ${id === system ? "selected" : ""}>${esc(t(`osd-system-${id}`))} · ${c}×${r}</option>`).join("")}</select></label>`
      : "";
  const starts = v.layouts
    .map(([id, label, detail]) => `<span title="${esc(detail)}">${stageButton(`osd:layout:${n}:${id}:${lay.cols}:${lay.rows}`, { label, primary: false })}</span>`)
    .join("");
  const sel = lay.items.find((x) => x.id === state.osd.sel);
  const pos = (axis, value) => `<label>${axis} <input type="number" class="short" id="osdpos${axis}" data-osdpos="${axis}" min="0" value="${value}"></label>`;
  const chosen = sel
    ? `<b>${esc(sel.label)}</b> ${pos("X", osdAt(sel).x)} ${pos("Y", osdAt(sel).y)}`
    : `<span class="muted">${esc(t("osd-pick"))}</span>`;
  const row = (it) => {
    const changed = ["EN", "X", "Y"].some((f) => pendingValue(osdName(it.id, f)) !== undefined);
    return `<label class="osdrow${it.id === state.osd.sel ? " sel" : ""}${changed ? " changed" : ""}"><input type="checkbox" id="osdon-${it.id}" data-osdon="${it.id}" ${osdOn(it) ? "checked" : ""}> ${esc(it.label)}</label>`;
  };
  const here = v.items.filter((it) => osdName(it.id, "EN", n) in v.values);
  const lists = v.item_groups
    .map(([id, label]) => [label, here.filter((it) => it.group === id && it.drawn)])
    .concat([[t("osd-not-drawn"), here.filter((it) => !it.drawn && osdOn(it))]])
    .filter(([, items]) => items.length)
    .map(([label, items]) => `<div class="osdgroup"><h3>${esc(label)}</h3>${items.map(row).join("")}</div>`)
    .join("");
  return `${head}${checks}
    <div class="osdgrid">
      <div class="card osditems"><h2>${esc(t("osd-items"))} <span class="muted">${lay.items.length}</span></h2><div class="osdlist" data-keepscroll>${lists}</div></div>
      <div class="card">${title}
        <div class="osdbar">${picker}<span class="osdstarts"><span class="muted">${esc(t("osd-start-from"))}</span> ${starts}</span></div>
        ${osdPreview(lay)}
        <div class="osdchosen">${chosen}</div>
        ${problems}${mismatch}
        ${v.kind === "msp" ? `<p class="note">${esc(t("osd-msp-note"))}</p>` : ""}
        <p class="note">${esc(t("osd-preview-note"))}</p>
      </div>
    </div>
    ${settings(own)}`;
}

/** A setting as a form control: a list, ticks for a bitmask, or a number; edits are staged on state[scope]. */
function formSetting(s, scope) {
  const { control, unit, hint, reboot, help } = formControl(s, scope);
  if (s.kind === "bits") return `${control}${scope === "gps" ? `<div class="muted fhelp">${esc(t("form-none-ticked"))}</div>` : ""}${help}`;
  return s.kind === "select" ? `${control}${reboot}${help}` : `${control} <span class="muted">${unit}</span> ${hint}${reboot}${help}`;
}

/** A setting on one line: its name, a narrow field, a short unit. What it's for shows with the page's "?", and on pointing at it. */
function formRow(s, scope, label = s.label) {
  const { control, unit, hint, help } = formControl(s, scope);
  const short = /^[a-zA-Z%°]{1,3}$/.test(s.unit) ? unit : "";
  // Several ticks have a label each.
  const tag = s.kind === "bits" ? "div" : "label";
  const many = s.kind === "bits" && s.options.length > 4 ? " many" : "";
  return `<${tag} class="frow${many}" title="${esc(s.help)}"><span class="fname">${esc(label)}</span><span class="fctl">${control}</span><span class="funit">${short}</span></${tag}>
    ${state.help || state.wizard.open ? `<div class="frowhelp">${help}${hint}</div>` : ""}`;
}

function formControl(s, scope) {
  const staged = pendingValue(s.name);
  const value = staged !== undefined ? staged : s.value;
  const attrs = `${staged !== undefined ? 'class="edited" ' : ""}data-scope="${scope}" data-sname="${esc(s.name)}"`;
  const help = s.help ? `<div class="muted fhelp">${esc(s.help)}</div>` : "";
  const reboot = s.reboot && staged !== undefined ? ` <span class="chip info">${esc(t("form-reboot"))}</span>` : "";
  if (s.kind === "bits") {
    const ticks = s.options
      .map(([bit, name]) => `<label class="tick"><input type="checkbox" ${attrs} data-bit="${bit}" ${(value & (1 << bit)) !== 0 ? "checked" : ""}> ${esc(name)}</label>`)
      .join("");
    return { control: `<div class="ticksrow">${ticks}</div>`, unit: "", hint: "", reboot, help };
  }
  if (s.kind === "select") {
    const known = s.options.some(([v]) => v === value);
    const opts = (known ? s.options : [[value, `${value}`], ...s.options]).map(([v, n]) => `<option value="${v}" ${v === value ? "selected" : ""}>${esc(n)}</option>`).join("");
    return { control: `<select ${attrs} title="${esc(s.options.find(([v]) => v === value)?.[1] ?? value)}">${opts}</select>`, unit: "", hint: "", reboot, help };
  }
  const hint = s.options.length ? `<span class="muted">${s.options.map(([v, n]) => `${esc(n)} = ${v}`).join(", ")}</span>` : "";
  // Parameters are 32-bit floats: 0.1 arrives as 0.10000000149.
  const shown = value === null || value === undefined ? "" : String(Number(Number(value).toPrecision(6)));
  return { control: `<input type="number" step="any" ${attrs} value="${esc(shown)}">`, unit: esc(s.unit), hint, reboot, help };
}

function gpsUnit(u) {
  const row = (label, value) => `<tr><td class="muted">${esc(label)}</td><td>${value}</td></tr>`;
  const fixKind = u.fix_type >= 3 ? "pass" : u.fix_type >= 1 ? "warn" : "fail";
  const pos = u.position ? `<span class="mono">${u.position[0].toFixed(6)}, ${u.position[1].toFixed(6)}</span> · ${esc(t("unit-m", { v: num(u.position[2], 0) }))}` : "–";
  const acc = u.h_acc !== null ? esc(t(u.v_acc !== null ? "gps-accuracy-hv" : "gps-accuracy-h", { h: num(u.h_acc, 1), v: u.v_acc !== null ? num(u.v_acc, 1) : "" })) : "–";
  const speed = u.speed !== null ? esc(t(u.course !== null && u.speed > 0.5 ? "gps-speed-course" : "gps-speed", { v: num(u.speed, 1), course: u.course !== null ? num(u.course, 0) : "" })) : "–";
  return `<div class="card">
    <h2>GPS ${u.number} ${chip(fixKind, u.fix)}</h2>
    <table class="kv">
      ${row(t("gps-receiver"), `${esc(u.kind ?? t("gps-off-short"))}${u.port ? ` <span class="muted">${esc(t("gps-on-port", { port: u.port }))}</span>` : ""}`)}
      ${row(t("gps-satellites"), u.satellites ?? "–")}
      ${row(t("gps-accuracy"), acc)}
      ${row("HDOP", u.hdop !== null ? num(u.hdop, 2) : "–")}
      ${row(t("gps-position"), pos)}
      ${row(t("gps-speed-label"), speed)}
      ${row(t("gps-systems"), esc(u.constellations.join(", ")))}
      ${row(t("gps-rate"), u.rate_hz ? esc(t("unit-hz", { v: u.rate_hz })) : "–")}
      ${u.first_fix_s !== null ? row(t("gps-first-fix"), esc(t("gps-first-fix-value", { s: num(u.first_fix_s, 0) }))) : ""}
    </table>
  </div>`;
}

/** The GPS part of the page: what needs attention, and its columns. */
function gpsParts() {
  const pg = state.gps.page;
  if (!pg) return { checks: "", columns: [`<div class="card"><h2>GPS</h2>${busy(t("gps-listening"))}</div>`] };
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  const checks = pg.checks
    .map((c, i) => {
      const off = c.changes.some((x) => /GPS\d?_TYPE2?$/.test(x.name) && x.value === 0);
      const buttons = [
        c.changes.length
          ? stageButton(`gps:${i}`, { changes: c.changes, label: t(off ? "gps-turn-off" : "fix-it"), primary: c.status === "fail" })
          : "",
        c.gps_switch ? `<button class="btn" data-action="askGpsSwitch" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("gps-put-on-switch"))}</button>` : "",
        c.accept_position ? `<button class="btn" data-action="gpsAccept">${esc(t("gps-really-here"))}</button>` : "",
        c.ports_link ? `<button class="btn primary" data-action="goPorts">${esc(navLabel("ports"))}…</button>` : "",
      ].join("");
      return `<div class="banner ${kind(c.status)}"><b>${esc(c.title)}</b> ${esc(c.detail)}${buttons ? `<div class="actions">${buttons}</div>` : ""}</div>`;
    })
    .join("");
  const e = pg.ekf;
  const ratio = ([name, r]) => {
    const pct = Math.min(100, (r / 1.2) * 100);
    const cls = r >= 1 ? "fail" : r >= 0.5 ? "warn" : "pass";
    return `<div class="ratio"><span>${esc(name)}</span><div class="ratiobar"><div class="${cls}" style="width:${pct}%"></div><div class="limit"></div></div><span class="mono">${num(r, 2)}</span></div>`;
  };
  const groups = pg.settings.map((g) => `<h3>${esc(g.title)}</h3>${g.settings.map((x) => formRow(x, "gps")).join("")}`).join("");
  const settings = `<div class="card"><h2>${esc(t("gps-settings"))}</h2>${groups}<p class="note">${esc(t("gps-settings-reboot"))}</p></div>`;
  const units = pg.units.map(gpsUnit).join("") || `<div class="card"><h2>GPS ${chip("info", t("gps-off"))}</h2></div>`;
  const ekf = e
    ? `<div class="card"><h2>${esc(t("gps-ekf-view"))} ${e.using_gps ? chip("pass", t("gps-ekf-uses")) : chip("warn", t("gps-ekf-no-position"))}</h2>
        ${e.glitching ? `<div class="banner warn">${esc(t("gps-glitch"))}</div>` : ""}
        ${e.ratios.map(ratio).join("")}
        <p class="note">${esc(t("gps-ekf-note"))}</p>
        ${pg.messages.length ? `<h3>${esc(t("vehicle-says"))}</h3><ul class="plain">${pg.messages.slice(-6).map((m) => `<li><code>${esc(m)}</code></li>`).join("")}</ul>` : ""}
      </div>`
    : "";
  return { checks, columns: [units + ekf, settings] };
}

function rcView() {
  const head = `<h1>${esc(navLabel("rc"))}</h1><p class="lead">${esc(t("rc-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-rc"));
  const st = state.rc.status;
  if (!st) return head + busy(t("rc-reading"));
  const v = st.view;
  const choices = state.rc.choices;
  const others = v.channels.filter((c) => c.kind !== "stick");
  const used = others.filter(rcUsed);
  const unused = others.filter((c) => !rcUsed(c));
  const shown = state.rc.showAll ? others : used;
  // ArduPilot's defaults: never calibrated.
  const uncalibrated = v.channels.slice(0, 4).every((c) => c.min === 1100 && c.max === 1900);
  const modeRows = v.modes
    .map((m) => {
      const name = `FLTMODE${m.position}`;
      const staged = state.rc.modes[name];
      const value = staged !== undefined ? Number(staged) : m.mode;
      const options = (choices?.modes ?? [[m.mode, m.name]]).map(([val, label]) => `<option value="${val}" ${val === value ? "selected" : ""}>${esc(label)}</option>`).join("");
      const band = m.band[0] === 0 ? t("rc-band-up-to", { v: m.band[1] }) : m.band[1] >= 2200 ? t("rc-band-and-up", { v: m.band[0] }) : `${m.band[0]}–${m.band[1]}`;
      return `<tr class="${m.active ? "activerow" : ""}"><td>${m.position}</td><td class="muted">${esc(band)} µs</td><td><select data-fltmode="${name}">${options}</select></td><td>${m.active ? chip("pass", t("rc-now")) : ""}</td></tr>`;
    })
    .join("");
  const hidden = unused.length
    ? `<p class="muted">${state.rc.showAll ? "" : esc(t("rc-more-channels", { n: unused.length })) + " "}<button class="link" data-action="rcShowAll">${esc(state.rc.showAll ? t("rc-hide-unmoved") : t("rc-show-unmoved", { n: unused.length }))}</button></p>`
    : "";
  return `${head}
    ${v.signal ? "" : `<div class="banner warn">${esc(t("rc-no-input"))}</div>`}
    ${v.notes.map((n) => `<div class="banner ${n.status === "fail" ? "fail" : "warn"}"><b>${esc(n.title)}</b> ${esc(n.detail)}</div>`).join("")}
    ${v.signal && uncalibrated ? `<div class="actions"><button class="btn primary" data-action="rcCal">${esc(t("rc-calibrate"))}…</button></div>` : ""}
    <div class="cols3">
      ${v.signal ? `<div>${reactionCard(st)}</div>` : ""}
      <div>${sticksCard(v)}</div>
      <div>${v.signal ? stickCheckCard(st) : ""}${directionsCard(v)}</div>
    </div>
    <div class="card">
      <h2>${esc(t("rc-switches-knobs"))}</h2>
      <div class="rcrows">${shown.map(otherRow).join("") || `<p class="muted">${esc(t("rc-none-yet"))}</p>`}</div>
      ${hidden}
      <div class="actions"><button class="btn primary" data-action="ctlFind" ${v.signal ? "" : "disabled"}>${esc(t("ctl-title"))}…</button></div>
    </div>
    ${
      v.mode_channel
        ? `<div class="card"><h2>${esc(t("rc-modes-on-channel", { ch: v.mode_channel }))}</h2>
            <p class="muted" style="margin-top:-4px">${esc(t("rc-modes-note"))}</p>
            <table class="modes"><tr><th>${esc(t("rc-position"))}</th><th>${esc(t("rc-channel"))}</th><th>${esc(t("rc-mode"))}</th><th></th></tr>${modeRows}</table></div>`
        : `<div class="card"><h2>${esc(t("rc-flight-mode"))}</h2><p>${esc(t("rc-no-mode-switch"))}</p></div>`
    }`;
}

/** A compass calibration status as [chip kind, label]. */
const calStatus = (s) => {
  const kind = { waiting: "info", running: "info", success: "pass" }[s] ?? "fail";
  const known = ["waiting", "running", "success", "failed", "bad_orientation", "bad_radius", "bad_offsets", "bad_scaling", "bad_fit"];
  return known.includes(s) ? [kind, t(`cal-${s.replace("_", "-")}`)] : ["info", s];
};

/** The 80 directions the calibration wants to see, filled as they are covered. */
function coverage(mask) {
  const cells = Array.from({ length: 80 }, (_, i) => (mask[i >> 3] >> (i & 7)) & 1);
  return `<div class="coverage" title="${esc(t("compass-coverage"))}">${cells.map((on) => `<span class="${on ? "on" : ""}"></span>`).join("")}</div>`;
}

/** Compass calibration, then the GPS: one setup step, compass first. */
/** Compass calibration, then the GPS: one setup step, compass first. */
function compassGpsView() {
  const head = `<h1>${esc(navLabel("compass"))}</h1><p class="lead">${esc(t("compass-gps-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-compass-gps"));
  const gps = gpsParts();
  return `${head}${gps.checks}<div class="cols3">${[compassPanels(), ...gps.columns].map((c) => `<div>${c}</div>`).join("")}</div>`;
}

/** Calibrating the compasses: what to do, then how each one is getting on. */
function compassPanels() {
  const { cal, running, accepted } = state.compass;
  const panel = (body) => `<div class="card"><h2>${esc(t("compass-title"))}</h2>${state.help ? `<p class="muted">${esc(t("compass-why"))}</p>` : ""}${body}</div>`;
  const how = `<ul class="plain">
      <li>${esc(t("compass-how-1"))}</li>
      <li>${esc(t("compass-how-2"))}</li>
      <li>${esc(t("compass-how-3"))}</li>
    </ul>`;
  if (!cal) return panel(`${how}<div class="actions"><button class="btn primary" data-action="startCompassCal" ${state.vehicleBusy || state.vehicle.armed ? "disabled" : ""}>${esc(t("compass-start"))}</button></div>`);
  const all = cal.compasses;
  const finished = all.length > 0 && all.every((c) => c.done);
  const ok = finished && all.every((c) => c.ok);
  const saved = ok && (all.every((c) => c.autosaved) || accepted);
  const cards = all
    .map((c) => {
      const [kind, text] = calStatus(c.status);
      const ofs = c.offsets ? c.offsets.map((v) => num(v)).join(", ") : null;
      const details = [
        `${c.percent}%`,
        c.attempt > 1 ? t("compass-attempt", { n: c.attempt }) : "",
        c.fitness !== null ? t("compass-fitness", { v: num(c.fitness, 1) }) : "",
        ofs ? t("compass-offsets", { v: ofs }) : "",
      ].filter(Boolean);
      return `<div class="card">
        <h2>${esc(t("compass-n", { n: c.id + 1 }))} ${chip(kind, text)}</h2>
        <div class="bar big"><div style="width:${c.percent}%"></div></div>
        <div class="muted" style="margin:6px 0">${esc(details.join(" · "))}</div>
        ${c.done ? "" : coverage(c.coverage)}
        ${c.advice ? `<div class="advice"><b>${esc(t("what-it-means"))}</b> ${esc(c.advice)}</div>` : ""}
      </div>`;
    })
    .join("");
  const banner = !finished
    ? running
      ? `<div class="banner info">${esc(t("compass-keep-turning"))}${all.length ? "" : " " + esc(t("compass-waiting"))}</div>`
      : `<div class="banner warn">${esc(t("compass-stopped"))}</div>`
    : saved
      ? `<div class="banner pass"><b>${esc(t("compass-saved"))}</b> ${esc(t("compass-saved-next"))}</div>`
      : ok
        ? `<div class="banner warn">${esc(t("compass-not-autosaved"))}</div>`
        : `<div class="banner fail">${esc(t("compass-failed"))}</div>`;
  const buttons = running
    ? `<button class="btn" data-action="cancelCompassCal">${esc(t("cancel"))}</button>`
    : saved
      ? `<button class="btn primary" data-action="reboot" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("modal-reboot-now"))}</button>`
      : ok
        ? `<button class="btn primary" data-action="acceptCompassCal">${esc(t("compass-save"))}</button>`
        : `<button class="btn primary" data-action="startCompassCal" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("try-again"))}</button>`;
  return `${panel(`${banner}${finished ? "" : how}<div class="actions">${buttons}</div>`)}${cards}
    ${cal.messages.length ? `<div class="card"><h2>${esc(t("vehicle-said"))}</h2>${list(cal.messages)}</div>` : ""}`;
}

const SPIN = ["cw", "ccw"];
const spinName = (d) => t(`spin-${d}`);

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
  return `<svg viewBox="0 0 240 250" class="quad" role="img" aria-label="${esc(t("motors-diagram-label"))}">
    <text x="${c}" y="12" class="sub">${esc(t("motors-front"))}</text>
    ${arms.join("")}
    <rect x="${c - 18}" y="${c - 8}" width="36" height="36" rx="7" class="body"/>
    <path d="M${c - 8} ${c + 4} L${c} ${c - 6} L${c + 8} ${c + 4} Z" class="nose"/>
    ${motors.join("")}
  </svg>`;
}

function motorsView() {
  const head = `<h1>${esc(navLabel("motors"))}</h1><p class="lead">${esc(t("motors-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-motors"));
  const m = state.motors;
  const l = m.layout;
  if (!l) return head + busy(t("motors-reading"));
  if (l.error) return head + `<div class="banner warn">${esc(l.error)}</div>`;
  const off = !m.propsOff || state.vehicleBusy || m.spinning !== null || state.vehicle.armed;
  const safety = `<div class="banner fail"><b>${esc(t("motors-remove-props"))}</b> ${esc(t("motors-remove-props-why"))}
      <label class="check"><input type="checkbox" id="propsOff" ${m.propsOff ? "checked" : ""}> ${esc(t("motors-props-off"))}</label></div>`;
  const throttle = `<label class="inline">${esc(t("motors-throttle"))} <select id="mthrottle">${[5, 7, 10, 15].map((pct) => `<option value="${pct}" ${pct === m.throttle ? "selected" : ""}>${pct}%</option>`).join("")}</select></label>
    <span class="muted">${esc(t("motors-throttle-for", { s: MOTOR_SECONDS }))}</span>`;
  const options = (i) =>
    `<option value="" ${m.seen[i].spun === null ? "selected" : ""}>${esc(t("motors-which-spun"))}</option>${l.positions
      .map((p, j) => `<option value="${j}" ${m.seen[i].spun === j ? "selected" : ""}>${esc(p.name)}</option>`)
      .join("")}<option value="none" ${m.seen[i].spun === "none" ? "selected" : ""}>${esc(t("motors-nothing-spun"))}</option>`;
  const dirs = (i) =>
    `<option value="" ${!m.seen[i].spin ? "selected" : ""}>${esc(t("motors-direction"))}</option>${SPIN.map((v) => `<option value="${v}" ${m.seen[i].spin === v ? "selected" : ""}>${esc(spinName(v))}</option>`).join("")}`;
  const rows = l.positions
    .map(
      (p, i) => `<div class="mrow">
        <button class="btn ${m.spinning === i ? "primary" : ""}" data-action="spinMotor" data-index="${i}" ${off ? "disabled" : ""}>${esc(m.spinning === i ? t("motors-spinning") : t("motors-spin", { letter: p.letter }))}</button>
        <div class="mwhat">${
          l.known
            ? `<b>${esc(p.name)}</b>, ${esc(spinName(p.spin))}<div class="muted">${esc(p.output ? t("motors-motor-on-output", { motor: p.motor, output: p.output }) : t("motors-motor-no-output", { motor: p.motor }))}</div>`
            : `<span class="muted">${esc(t("motors-test-letter", { letter: p.letter }))}</span>`
        }</div>
        ${l.known ? `<div class="mseen"><select data-mspun="${i}">${options(i)}</select><select data-mspin="${i}" ${m.seen[i].spun === "none" ? "disabled" : ""}>${dirs(i)}</select></div>` : ""}
      </div>`,
    )
    .join("");
  const complete = m.seen.every((o) => o.spun !== null && (o.spun === "none" || o.spin));
  const v = m.verdict;
  const switchButton = (cls) =>
    `<button class="${cls}" data-action="write" data-source="frame:${l.reversed[0]}" data-title="${esc(t("motors-frame-type-title", { name: l.reversed[1] }))}">${esc(t("motors-switch-to", { name: l.reversed[1] }))}</button>`;
  const verdict = v
    ? `<div class="card"><h2>${esc(t("motors-result"))} ${v.ok ? chip("pass", "OK") : chip("fail", t("motors-fix"))}</h2>
        <ul class="checks">${v.items
          .map((it) => `<li><div>${chip(it.status)}</div><div><div class="title">${esc(it.title)}</div>${it.detail ? `<div class="detail">${esc(it.detail)}</div>` : ""}</div></li>`)
          .join("")}</ul>
        ${
          v.changes.length
            ? `${changesTable(v.changes, true)}
              <p class="muted">${esc(t(v.needs_reboot ? "motors-reboot-then-test" : "motors-then-test"))}</p>
              <div class="actions"><button class="btn primary" data-action="writeMotors" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("write-to-vehicle"))}</button></div>`
            : ""
        }</div>`
    : "";
  const wrong = l.warning
    ? `<div class="banner fail"><b>${esc(t("motors-wrong-frame"))}</b> ${esc(l.warning)}
        ${l.reversed ? `<div class="actions">${switchButton("btn primary")}</div>` : ""}</div>`
    : "";
  const frame = `<div class="card"><h2>${esc(l.frame)}</h2>
      ${l.known ? motorDiagram(l, m.spinning) : ""}
      ${l.known || l.warning ? "" : `<p class="note">${esc(t("motors-quads-only"))}</p>`}
      ${l.reversed && !l.warning ? `<p class="note">${esc(t("motors-reversed-note", { type: l.frame_type, frame: l.frame }))}</p><p class="note">${switchButton("link")}</p>` : ""}
    </div>`;
  const test = `<div class="card"><h2>${esc(t("motors-spin-title"))} <span class="right">${throttle}</span></h2>
      <div class="mrows">${rows}</div>
      ${
        l.known
          ? `<div class="actions"><button class="btn primary" data-action="checkMotors" ${complete && !state.vehicleBusy ? "" : "disabled"}>${esc(t("motors-check"))}</button></div>
        <p class="note">${esc(t("motors-watch"))}</p>`
          : ""
      }
    </div>`;
  return `${head}${safety}${wrong}
    <div class="motorcols"><div>${frame}</div><div>${test}${verdict}</div></div>`;
}

const CHEMISTRIES = () => [
  ["li_po", t("chem-lipo")],
  ["li_po_hv", t("chem-lipo-hv")],
  ["li_ion", t("chem-liion")],
];
const CHEM_NAMES = { li_po: "LiPo", li_po_hv: "LiPo HV", li_ion: "Li-ion" };

// ---------- drone build ----------

const ESC_FIRMWARES = () => [
  ["blheli_s", "BLHeli_S / Bluejay"],
  ["blheli32", "BLHeli_32"],
  ["am32", "AM32"],
  ["other", t("esc-other")],
];
/** Motors by FRAME_CLASS (quad, hexa, octa, octa-quad, Y6, tri, dodeca-hexa). */
const MOTORS_BY_CLASS = { 1: 4, 2: 6, 3: 8, 4: 8, 5: 6, 7: 3, 12: 12 };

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
    if (num(d[k]) !== null && !Number.isFinite(num(d[k]))) return toast(t("build-not-a-number"));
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
    toast(t("build-saved"), "info");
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
    ["frame", t("weight-frame"), typicalWeight("frame", prop)],
    ["motors", t("weight-motors", { n: motors }), typicalWeight("motor", prop) * motors],
    ["props", t("weight-props", { n: motors }), typicalWeight("prop", prop) * motors],
    ["esc", t("weight-escs"), typicalWeight("esc", prop)],
    ["fc", t("weight-fc"), typicalWeight("fc", prop)],
    ["gps", t("weight-gps"), typicalWeight("gps", prop)],
    ["payload", t("weight-payload"), typicalWeight("payload", prop)],
    ["battery", t("weight-battery"), batteryWeight(d) ?? typicalWeight("battery", prop)],
  ];
}

function weightTotal() {
  const sum = weightParts().reduce((acc, [k, , typical]) => acc + (Number(state.build.calc[k] ?? typical) || 0), 0);
  return sum * 1.05; // wiring, straps, screws
}

function weightCalculator() {
  const rows = weightParts()
    .map(([k, label, typical]) => `<label>${esc(label)} <span><input type="text" inputmode="numeric" data-wpart="${k}" value="${esc(state.build.calc[k] ?? typical)}" style="width:6em"> ${esc(t("unit-g"))}</span></label>`)
    .join("");
  return `<div class="card"><h2>${esc(t("weight-title"))}</h2>
    <p class="muted">${esc(t("weight-lead"))}</p>
    <div class="form">${rows}<label><b>${esc(t("build-weight"))}</b> <span><b id="wtotal">${Math.round(weightTotal())} ${esc(t("unit-g"))}</b></span></label></div>
    <div class="actions"><button class="btn primary" data-action="useWeightTotal">${esc(t("weight-use-total"))}</button> <button class="btn" data-action="toggleWeightCalc">${esc(t("close"))}</button></div>
  </div>`;
}

function buildView() {
  const head = `<h1>${esc(navLabel("build"))}</h1><p class="lead">${esc(t("build-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-build"));
  const v = state.profile;
  if (!v) return head + busy(t("reading-vehicle"));
  const d = buildDraft();
  const sel = (field, options, blank) =>
    `<select data-build="${field}">${blank ? `<option value="">${esc(blank)}</option>` : ""}${options
      .map(([val, label]) => `<option value="${esc(val)}" ${String(d[field]) === String(val) ? "selected" : ""}>${esc(label)}</option>`)
      .join("")}</select>`;
  const box = (field, placeholder, width = "6em") =>
    `<input type="text" inputmode="decimal" spellcheck="false" data-build="${field}" value="${esc(d[field])}" placeholder="${esc(placeholder)}" style="width:${width}">`;
  const cells = Array.from({ length: 14 }, (_, i) => [i + 1, `${i + 1}S`]);
  const blades = [2, 3, 4, 5, 6].map((n) => [n, t("build-blades-n", { n })]);
  const form = `<div class="card">
    <h2>${esc(t("build-card"))}</h2>
    <div class="form">
      <label>${esc(t("build-frame"))} <span>${box("frame_mm", "450")} ${esc(t("unit-mm"))} <span class="muted">${esc(t("build-frame-hint"))}</span></span></label>
      <label>${esc(t("build-props"))} <span>${box("prop_in", "5")} ${esc(t("unit-inches"))} ${sel("blades", blades, t("build-blades-blank"))}</span></label>
      <label>${esc(t("build-kv"))} <span>${box("motor_kv", "900")}</span></label>
      <label>${esc(t("build-esc"))} <span>${sel("esc", ESC_FIRMWARES(), t("build-esc-blank"))}</span></label>
      <label>${esc(t("build-battery"))} <span>${sel("cells", cells, t("build-cells-blank"))} ${sel("chemistry", CHEMISTRIES(), t("build-type-blank"))} ${box("capacity_mah", "5000")} ${esc(t("unit-mah"))}</span></label>
      <label>${esc(t("build-weight"))} <span>${box("weight_g", t("optional"))} ${esc(t("unit-g"))} <button class="link" data-action="toggleWeightCalc">${esc(t("build-calculator"))}</button></span></label>
    </div>
    <p class="muted">${esc(t("build-weight-hint"))}</p>
    <p class="muted">${esc(t("build-blades-hint"))}</p>
    ${v.missing.length ? `<p>${chip("warn", t("build-to-fill"))} ${esc(v.missing.join(", "))}</p>` : ""}
    <div class="actions"><button class="btn primary" data-action="saveBuild">${esc(t("build-save"))}</button>
      <span class="hint">${esc(t("build-layout-hint"))} <button class="link" data-action="go" data-view="config">${esc(navLabel("config"))}</button></span></div>
  </div>`;
  const changes = v.changes.length
    ? `<div class="card"><h2>${esc(t("build-mismatch"))}</h2>
        <p class="muted">${esc(t("build-mismatch-hint"))}</p>
        ${changesTable(v.changes, true)}
        <div class="actions">${stageButton("profile", { changes: v.changes })}</div></div>`
    : "";
  const pw = v.power;
  const power = pw
    ? `<div class="card"><h2>${esc(t("power-title"))}</h2>
        <div class="stats">
          ${stat(t("power-thrust"), `${num(pw.thrust_g / 1000, 1)} ${esc(t("unit-kg"))}`, esc(t("power-thrust-sub", { kg: num(pw.thrust_g_per_motor / 1000, 1), n: pw.motors })))}
          ${pw.thrust_to_weight ? stat(t("power-tw"), `${num(pw.thrust_to_weight, 1)} : 1`, pw.expected_hover ? esc(t("power-hover-expected", { pct: num(pw.expected_hover * 100, 0) })) : "") : ""}
          ${pw.learned_hover ? stat(t("power-hover"), `${num(pw.learned_hover * 100, 0)}%`, esc(t("power-hover-learned"))) : ""}
        </div>
        <div class="banner ${pw.status === "warn" ? "warn" : pw.status === "pass" ? "pass" : "info"}">${esc(pw.verdict)}</div>
        <p class="muted">${esc(t("power-note"))}</p></div>`
    : "";
  return head + panels(form + (state.build.showCalc ? weightCalculator() : ""), changes + power);
}

// ---------- battery and failsafes ----------

/** Status items as a check list. */
function checkList(items) {
  return `<ul class="checks">${items
    .map((c) => `<li><div>${chip(c.status)}</div><div><div class="title">${esc(c.title)}</div>${c.detail ? `<div class="detail">${esc(c.detail)}</div>` : ""}</div></li>`)
    .join("")}</ul>`;
}

function batteryView() {
  const head = `<h1>${esc(navLabel("battery"))}</h1><p class="lead">${esc(t("battery-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-battery"));
  const b = state.battery;
  if (!b) return head + busy(state.vehicleBusy || t("battery-reading"));
  const off = state.vehicleBusy ? "disabled" : "";
  const L = b.live;
  const val = (v, unit, digits = 1) => (v === null || v === undefined ? "–" : `${num(v, digits)} ${unit}`);
  const row = (label, value, sub = "") => `<dt>${esc(label)}${sub ? ` <span class="muted">${esc(sub)}</span>` : ""}</dt><dd>${value}</dd>`;
  const live = `<dl class="now">
      ${row(t("battery-voltage"), val(L.volts, t("unit-v"), 2))}
      ${row(t("battery-current"), val(L.amps, t("unit-a")))}
      ${row(t("battery-used"), val(L.consumed_mah, t("unit-mah"), 0), b.current_sensor ? t("battery-since-power-up") : t("battery-no-current-sensor"))}
      ${row(t("battery-remaining"), val(L.remaining_pct, "%", 0))}
    </dl>`;
  const k = b.pack;
  const pack = k
    ? `<p><b>${k.cells}S ${esc(CHEM_NAMES[k.chemistry])}${k.capacity_mah ? `, ${fmt(k.capacity_mah)} ${esc(t("unit-mah"))}` : ""}</b> <span class="muted">${esc(k.from === "build" ? t("battery-from-build") : t("battery-from-vehicle"))}</span> · <button class="link" data-action="go" data-view="build">${esc(k.from === "build" ? navLabel("build") : t("battery-enter-pack"))}</button></p>`
    : `<div class="banner warn">${esc(t("battery-unknown-pack"))} <button class="link" data-action="go" data-view="build">${esc(t("battery-enter-pack"))}</button></div>`;
  const changes = b.changes.length
    ? `<div class="card"><h2>${esc(t("suggested-changes"))}</h2>${changesTable(b.changes, true)}
        <div class="actions">${stageButton("battery", { changes: b.changes })}</div></div>`
    : "";
  const consumed = L.consumed_mah ?? "";
  const entry = (id, label, unit, value = "") =>
    `<label class="frow"><span class="fname">${esc(label)}</span><span class="fctl short"><input type="text" id="${id}" inputmode="decimal" value="${value}"></span><span class="funit">${esc(unit)}</span></label>`;
  const calibration = (title, rows, action, hint) => `<div class="card"><h2>${esc(title)}</h2>${rows}
      <div class="actions"><button class="btn" data-action="${action}" ${off}>${esc(t("battery-calibrate-button"))}</button></div>
      <p class="note">${esc(hint)}</p></div>`;
  const calibrate =
    calibration(
      t("battery-calibrate-volts"),
      entry("bvread", t("battery-drone-reads"), t("unit-v"), L.volts ? num(L.volts, 2) : "") + entry("bvmeas", t("battery-voltmeter-shows"), t("unit-v")),
      "calibrateVolts",
      t("battery-volts-hint"),
    ) +
    (b.current_sensor
      ? calibration(
          t("battery-calibrate-current"),
          entry("bcread", t("battery-drone-counted"), t("unit-mah"), consumed === "" ? "" : num(consumed, 0)) + entry("bcmeas", t("battery-charger-put-back"), t("unit-mah")),
          "calibrateCurrent",
          t("battery-current-hint"),
        )
      : "");
  return `${head}
    <div class="cols3">
      <div><div class="card"><h2>${esc(t("setup-now"))}</h2>${live}
          <div class="actions"><button class="btn" data-action="loadBattery" ${off}>${esc(t("read-again"))}</button></div></div>
        <div class="card"><h2>${esc(t("battery-card"))}</h2>${pack}${checkList(b.monitor_items)}</div></div>
      <div><div class="card"><h2>${esc(t("battery-failsafes"))}</h2>${checkList(b.failsafe_items)}</div>${changes}</div>
      <div>${calibrate}</div>
    </div>`;
}

// ---------- accelerometer ----------

/** ArduPilot's ACCELCAL_VEHICLE_POS positions: name and how to place the drone. */
const accelPosition = (n) => [t(`accel-pos-${n}`), t(`accel-pos-${n}-how`)];

function accelView() {
  const head = `<h1>${esc(navLabel("accel"))}</h1><p class="lead">${esc(t("accel-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-accel"));
  const a = state.accel;
  const st = a.status;
  const busyOff = state.vehicleBusy || a.running ? "disabled" : "";
  const status = st
    ? `<dl class="now"><dt>${esc(t("accel-calibration"))}</dt><dd>${st.calibrated === null ? chip("info", t("accel-unknown")) : st.calibrated ? chip("pass", t("accel-done")) : chip("fail", t("accel-not-yet"))}</dd>
        ${st.level_deg ? `<dt title="AHRS_TRIM_X, AHRS_TRIM_Y">${esc(t("accel-level-offset"))}</dt><dd>${esc(t("accel-level-value", { roll: num(st.level_deg[0], 1), pitch: num(st.level_deg[1], 1) }))}</dd>` : ""}</dl>`
    : "";
  const cal = a.cal;
  const dots = [1, 2, 3, 4, 5, 6]
    .map((n) => `<span class="accdot ${a.done.includes(n) ? "on" : cal?.position === n ? "now" : ""}" title="${esc(accelPosition(n)[0])}">${n}</span>`)
    .join("");
  let six;
  if (a.running) {
    const pos = cal?.position;
    six = pos
      ? `<div class="accnow"><div class="accdots">${dots}</div>
          <h3>${esc(pos <= 6 ? accelPosition(pos)[0] : t("accel-position-n", { n: pos }))}</h3><p>${esc(pos <= 6 ? accelPosition(pos)[1] : "")}</p>
          <div class="actions"><button class="btn primary" data-action="placeAccel" ${a.placing ? "disabled" : ""}>${esc(a.placing ? t("accel-measuring") : t("accel-in-position"))}</button>
          <button class="btn" data-action="stopAccelCal">${esc(t("accel-stop"))}</button></div></div>`
      : `<div class="accnow"><div class="accdots">${dots}</div>${busy(a.done.length ? t("accel-measuring") : t("accel-gyros"))}</div>`;
  } else if (cal?.done === true) {
    six = `<div class="banner pass"><b>${esc(t("accel-calibrated"))}</b> ${esc(t("accel-calibrated-text"))}</div>
      <div class="actions"><button class="btn" data-action="startAccelCal" ${busyOff}>${esc(t("accel-again"))}</button></div>`;
  } else if (cal?.done === false) {
    six = `<div class="banner fail"><b>${esc(t("accel-failed"))}</b> ${esc(cal.messages.slice(-2).join(" ") || t("accel-failed-hint"))}</div>
      <div class="actions"><button class="btn primary" data-action="startAccelCal" ${busyOff}>${esc(t("accel-try-again"))}</button></div>`;
  } else {
    six = `<ol class="fieldlist">${[1, 2, 3, 4, 5, 6].map((n) => `<li><b>${esc(accelPosition(n)[0])}:</b> ${esc(accelPosition(n)[1])}</li>`).join("")}</ol>
      <div class="actions"><button class="btn primary" data-action="startAccelCal" ${busyOff}>${esc(t("accel-start"))}</button></div>`;
  }
  const messages = cal?.messages?.length ? `<ul class="plain muted">${cal.messages.slice(-4).map((m) => `<li><code>${esc(m)}</code></li>`).join("")}</ul>` : "";
  const large = (buildProp() ?? 0) >= 13;
  const card = (title, body) => `<div class="card"><h2>${title}</h2>${body}</div>`;
  return `${head}
    <div class="cols3">
      <div>${card(`${esc(t("accel-six"))} ${chip("info", t("recommended"))}`, `<p>${esc(t("accel-six-hint"))}</p>${six}${messages}`)}</div>
      <div>${status ? card(esc(t("setup-now")), status) : ""}
        ${card(
          esc(t("accel-level")),
          `<div class="actions first"><button class="btn" data-action="levelAccel" ${busyOff}>${esc(t("accel-level-now"))}</button></div><p class="note">${esc(t("accel-level-hint"))}</p>`,
        )}</div>
      <div>${card(
        esc(t("accel-too-big")),
        `<div class="actions first"><button class="btn" data-action="simpleAccel" ${busyOff}>${esc(t("accel-simple"))}</button></div><p class="note">${esc(large ? t("accel-too-big-large") + " " : "")}${esc(t("accel-simple-hint"))}</p>`,
      )}</div>
    </div>`;
}

// ---------- comparing flights ----------

/** Every flight from Flight history, by path: { label, drone, autotune, minutes }. */
function historyFlights() {
  const out = new Map();
  for (const g of state.history ?? []) {
    for (const f of g.flights) out.set(f.path, { label: `#${f.number} · ${f.when ?? t("no-gps-time")}`, number: f.number, when: f.when, drone: g.label, autotune: f.summary.autotune, flight_s: f.summary.flight_s, size_mb: f.size_mb });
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
  if (c.selected.length < 2) return toast(t("toast-pick-two"));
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
  const head = `<h1>${esc(navLabel("compare"))}</h1><p class="lead">${esc(t("compare-lead"))}</p>`;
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
  const picker = `<div class="card"><h2>${esc(t("compare-flights"))}</h2>
    ${state.history ? byDrone || `<p class="muted">${esc(t("compare-no-flights"))}</p>` : busy(t("history-reading"))}
    ${extra ? `<div class="cmpgroup"><div class="title">${esc(t("compare-other-files"))}</div>${extra}</div>` : ""}
    <div class="actions"><button class="btn" data-action="compareAddLog">${esc(t("history-add-log"))}</button></div></div>`;
  const chosen = c.selected.length
    ? `<div class="card"><h2>${esc(t("compare-reference"))}</h2><p class="muted">${esc(t("compare-reference-why"))}</p>
        ${c.selected.map((p) => `<label class="cmpref"><input type="radio" name="cmpref" value="${esc(p)}" ${p === c.reference ? "checked" : ""}> ${esc(compareLabel(p))}</label>`).join("")}
        <div class="actions"><button class="btn primary" data-action="runCompare" ${c.selected.length < 2 || c.running ? "disabled" : ""}>${esc(t("compare-run", { n: c.selected.length }))}</button> <button class="link" data-action="compareClear">${esc(t("clear"))}</button>
        <span class="hint">${esc(t("compare-hint"))}</span></div></div>`
    : "";
  return head + `<div class="configgrid"><div>${picker}</div><div>${chosen}</div></div>` + (c.running ? busy(t("compare-analysing")) : "") + (c.result ? compareResult(c.result) : "");
}

function compareResult(r) {
  const cards = r.cards;
  const ref = cards[r.reference];
  const against = r.against
    .map((a) => {
      const k = cards[a.index];
      const changes = a.changes.length
        ? `<table class="changes"><tr><th>${esc(t("fw-parameter"))}</th><th class="num">${esc(ref.label)}</th><th></th><th class="num">${esc(k.label)}</th></tr>${a.changes
            .map(([n, b, v]) => `<tr><td class="mono">${esc(n)}</td><td class="num">${b === null ? "–" : fmt(b)}</td><td class="arrow">→</td><td class="num new">${v === null ? "–" : fmt(v)}</td></tr>`)
            .join("")}</table>`
        : `<p class="muted">${esc(t("compare-no-changes"))}</p>`;
      return `<div class="card"><h2>${esc(k.label)} <span class="muted">${esc(t("compare-against", { ref: ref.label }))}</span></h2>
        <ul class="plain">${a.findings.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
        <h3>${esc(t("compare-what-changed"))}</h3>${changes}</div>`;
    })
    .join("");
  const val = (v, digits = 0, unit = "") => (v === null || v === undefined ? "–" : `${num(v, digits)}${unit}`);
  const axisVal = (k, axis, field, digits = 0, unit = "") => val(k.axes.find((a) => a.axis === axis)?.[field], digits, unit);
  const rows = [
    [t("compare-row-time"), (k) => minutes(k.flight_s)],
    [t("history-vibration"), (k) => val(k.vibration, 0, " " + t("unit-ms2"))],
    [t("compare-row-noise"), (k) => `${val(k.noise_pre, 1)} → ${val(k.noise_post, 1)} ${t("unit-degs")}`],
    [t("compare-row-hover-hz"), (k) => (k.hover_hz === null || k.hover_hz === undefined ? "–" : t("unit-hz", { v: num(k.hover_hz, 0) }))],
    [t("compare-row-hover-throttle"), (k) => val(k.hover_throttle === null ? null : k.hover_throttle * 100, 0, "%")],
    [t("compare-row-spread"), (k) => val(k.motor_spread_pct, 0, "%")],
    ...["roll", "pitch", "yaw"].map((ax) => [t("compare-row-axis", { axis: t(`axis-${ax}-cap`) }), (k) => `${axisVal(k, ax, "overshoot_pct", 0, "%")}, ${axisVal(k, ax, "delay_ms", 0, " " + t("unit-ms"))}`]),
  ];
  const table = `<div class="card"><h2>${esc(t("compare-side-by-side"))}</h2><div class="scroll-x"><table>
    <tr><th></th>${cards.map((k, i) => `<th class="num">${esc(k.label)}${i === r.reference ? `<div class="muted">${esc(t("compare-reference-chip"))}</div>` : ""}${k.autotune ? `<div class="muted">AutoTune</div>` : ""}</th>`).join("")}</tr>
    ${rows.map(([label, get]) => `<tr><td>${esc(label)}</td>${cards.map((k) => `<td class="num">${esc(get(k))}</td>`).join("")}</tr>`).join("")}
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
  const label = !saved ? t("wizard-start") : done >= n ? t("wizard-again") : t("wizard-continue");
  const short = !saved ? t("wizard-short-start") : done >= n ? t("wizard-short-again") : t("wizard-short-progress", { done, n });
  return `<button class="${button ? "btn primary" : "link"}" data-action="openWizard">${esc(button ? label : short)}</button>`;
}

function openWizard(step = null) {
  if (!state.vehicle) return toast(t("connect-first"));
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
    if (!name) return toast(t("wizard-name-needed"));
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
    toast(t("wizard-finished"), "info");
    return;
  }
  wizardMove(1);
}

function wizardName() {
  return `<h1>${esc(t("wizard-name-title"))}</h1>
    <p class="lead">${esc(t("wizard-name-lead"))}</p>
    <div class="card"><div class="form"><label>${esc(t("wizard-name-label"))} <span><input type="text" id="wizName" value="${esc(state.vehicle?.name ?? "")}" placeholder="${esc(t("wizard-name-placeholder"))}" spellcheck="false" style="width:18em"></span></label></div></div>`;
}

function wizardFinish() {
  const l = state.logging;
  const logs = !l
    ? ""
    : l.mode === "tuning"
      ? `<p>${chip("pass", t("wizard-tuning-logs-chip"))} ${esc(t("wizard-tuning-logs-on"))}</p>`
      : `<div class="banner warn"><b>${esc(t("wizard-switch-logs"))}</b> ${esc(t("wizard-switch-logs-why"))}
          <div class="actions"><button class="btn primary" data-action="write" data-source="logging:tuning" data-title="${esc(t("logging-title-tuning"))}" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("wizard-switch-logs-button"))}</button></div></div>`;
  return `<h1>${esc(t("wizard-finish-title"))}</h1>
    <p class="lead">${esc(t("wizard-finish-lead"))}</p>
    ${logs}
    <div class="card"><h2>${esc(t("wizard-first-flight"))}</h2><ol class="fieldlist">
      <li>${esc(t("wizard-flight-1"))}</li>
      <li>${esc(t("wizard-flight-2"))}</li>
      <li>${esc(t("wizard-flight-3"))}</li>
      <li>${t("wizard-flight-4-html", { logs: `<b>${esc(navLabel("logs"))}</b>` })}</li>
      <li>${t("wizard-flight-5-html", { readiness: `<b>${esc(navLabel("overview"))}</b>`, filters: `<b>${esc(navLabel("filters"))}</b>`, autotune: `<b>${esc(navLabel("autotune"))}</b>` })}</li>
    </ol>
    <div class="actions"><button class="btn" data-action="go" data-view="history">${esc(navLabel("logs"))}</button> <button class="btn" data-action="go" data-view="autotune">${esc(navLabel("autotune"))}</button></div></div>`;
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
  return `<div class="wizhead"><div class="muted">${esc(t("wizard-step-of", { i: i + 1, n: steps.length }))}</div><div class="wizsteps">${strip}</div></div>
    ${body}
    <div class="wizbar">
      <button class="link" data-action="closeWizard">${esc(t("wizard-leave"))}</button>
      <span class="spacer"></span>
      <button class="btn" data-action="wizardBack" ${i === 0 ? "disabled" : ""}>${esc(t("back"))}</button>
      ${last ? "" : `<button class="btn" data-action="wizardSkip">${esc(t("wizard-skip"))}</button>`}
      ${pendingEdits().length ? `<span class="muted">${esc(t("wizard-save-first"))}</span>` : ""}
      <button class="btn primary" data-action="wizardNext" ${pendingEdits().length ? "disabled" : ""}>${esc(w.rebootDue ? t("wizard-reboot-next") : last ? t("wizard-finish") : t("wizard-next"))}</button>
    </div>`;
}

function tuneView() {
  const head = `<h1>${esc(navLabel("tune"))}</h1><p class="lead">${esc(t("tune-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-starting-values"));
  const tune = state.tune;
  if (!state.profile) return head + busy(t("tune-reading-build"));
  const r = tune.result;
  const b = state.profile.profile;
  const battery = b.cells && b.chemistry ? `${b.cells}S ${CHEM_NAMES[b.chemistry]}` : null;
  const form = b.prop_in
    ? `<div class="card">
        <h2>${esc(t("tune-from-build"))}</h2>
        <p>${esc(t("tune-build-line", { prop: fmt(b.prop_in), battery: battery ?? t("tune-battery-vehicle") }))} <button class="link" data-action="go" data-view="build">${esc(navLabel("build"))}</button></p>
        <div class="actions"><button class="btn primary" data-action="calculateTune" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("tune-calculate"))}</button></div>
      </div>`
    : `<div class="banner warn"><b>${esc(t("tune-describe-first"))}</b> ${esc(t("tune-describe-why"))} <div class="actions"><button class="btn primary" data-action="go" data-view="build">${esc(navLabel("build"))}</button></div></div>`;
  if (!r) return head + form + (state.vehicleBusy ? busy(state.vehicleBusy) : "");
  const tuned = r.looks_tuned ? `<div class="banner warn"><b>${esc(t("tune-looks-tuned"))}</b> ${esc(t("tune-looks-tuned-text"))}</div>` : "";
  const values = `<div class="card">
      <h2>${esc(t("tune-values-for", { prop: fmt(r.prop_in), cells: r.cells, chem: CHEM_NAMES[r.chemistry] }))}</h2>
      ${tuned}
      ${
        r.changes.length
          ? `${changesTable(r.changes, true)}
            <div class="actions">${stageButton("initial_tune", { changes: r.changes })}</div>`
          : `<div class="banner pass">${esc(t("tune-already"))}</div>`
      }
    </div>`;
  return head + panels(values, `${form}<div class="card"><h2>${esc(t("tune-after-hover"))}</h2>${list(r.after)}</div>`);
}

/** A pre-arm problem area (an English id from the core) in the chosen language. */
const areaName = (area) => {
  const id = `prearm-area-${area.toLowerCase().replace(" ", "-")}`;
  const name = t(id);
  return name === id ? area : name;
};

function prearmView() {
  const head = `<h1>${esc(navLabel("prearm"))}</h1><p class="lead">${esc(t("prearm-lead"))}</p>`;
  if (!state.vehicle) return head + notConnected(t("nc-prearm"));
  const r = state.arming;
  const props = `<div class="banner warn"><b>${esc(t("prearm-props"))}</b> ${esc(t("prearm-props-why"))}</div>`;
  const run = `${props}<div class="actions" style="margin-bottom:14px"><button class="btn primary" data-action="armingCheck" ${state.vehicleBusy ? "disabled" : ""}>${esc(t(r ? "prearm-again" : "prearm-run"))}</button></div>`;
  if (!r) return head + (state.vehicleBusy ? busy(state.vehicleBusy) : run);
  const gps = r.gps.length
    ? r.gps
        .map((g) =>
          [
            g.fix,
            g.satellites !== null ? t("prearm-sats", { n: g.satellites }) : "",
            g.hdop !== null && g.fix_type > 0 ? `HDOP ${num(g.hdop, 2)}` : "",
            g.speed > 0.5 ? t("prearm-moving", { v: num(g.speed, 1) }) : "",
          ]
            .filter(Boolean)
            .join(", "),
        )
        .join("; ")
    : t("prearm-no-data");
  const banner = r.armed
    ? `<div class="banner info">${esc(t("prearm-armed"))}</div>`
    : r.ready
      ? `<div class="banner pass">${esc(t("prearm-ready"))}</div>`
      : `<div class="banner fail">${esc(t("prearm-not-ready"))}</div>`;
  const kind = (st) => (st === "fail" ? "fail" : st === "warn" ? "warn" : "info");
  return `${head}
    <div class="stats">
      ${stat(t("rc-flight-mode"), esc(r.mode ?? t("unknown")))}
      ${stat("GPS", esc(gps))}
      ${stat(t("prearm-ready-label"), r.armed ? chip("info", t("prearm-armed-chip")) : r.ready ? chip("pass", t("yes")) : chip("fail", t("no")))}
    </div>
    ${banner}
    ${state.vehicleBusy ? busy(state.vehicleBusy) : ""}
    ${panels(r.problems
      .map(
        (p) => `<div class="card">
        <h2>${chip(kind(p.status), p.status)} <span class="muted">${esc(areaName(p.area))}:</span> ${esc(p.title)}</h2>
        ${p.messages.length ? `<div class="muted" style="margin-bottom:6px">${esc(t("vehicle-says"))}: ${p.messages.map((m) => `<code>${esc(m)}</code>`).join(" ")}</div>` : ""}
        ${p.advice ? `<div class="advice"><b>${esc(t("what-to-do"))}</b> ${esc(p.advice)}</div>` : ""}
        ${
          p.changes?.length
            ? `<h2 style="margin-top:14px">${esc(t("suggested-changes"))}</h2>${changesTable(p.changes, true)}
              <div class="actions">
                ${stageButton(`prearm:${p.area}`, { changes: p.changes })}
                ${p.area === "GPS" ? `<button class="btn" data-action="askGpsSwitch" ${state.vehicleBusy ? "disabled" : ""}>${esc(t("prearm-gps-switch"))}</button>` : ""}
              </div>`
            : ""
        }
      </div>`,
      )
      .join("") || run, `${r.problems.length ? run : ""}<div class="card"><h2>${esc(t("prearm-how-to-arm"))}</h2>${list(r.how_to_arm)}</div>
    ${r.messages.length ? `<div class="card"><h2>${esc(t("prearm-everything"))}</h2>${list(r.messages)}</div>` : ""}`)}`;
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
  return `<table><tr><th>${esc(t("backups-saved"))}</th><th>${esc(t("backups-note"))}</th><th class="num">${esc(t("backups-values"))}</th><th></th></tr>
    ${list
      .map((b) => {
        const match =
          untagged && b.match
            ? `${chip(b.match.level === "same" ? "pass" : "info", t(b.match.level === "same" ? "backups-this-vehicle" : "backups-probably"))} <span class="muted">${esc(b.match.why)}</span>`
            : "";
        return `<tr>
          <td style="white-space:nowrap">${b.saved ? esc(b.saved) : `<code>${esc(b.file_name)}</code>`}${untagged && b.system_id !== null && b.system_id !== undefined ? `<div class="muted">${esc(t("backups-system", { id: b.system_id }))}</div>` : ""}</td>
          <td>${esc(b.reason ?? "")}</td>
          <td class="num">${b.params}</td>
          <td class="num" style="white-space:nowrap">
            ${match ? `<button class="btn" data-action="assignBackup" data-path="${esc(b.path)}" title="${esc(t("backups-assign-title", { name: v?.label ?? "" }))}">${esc(t("backups-assign"))}</button>` : ""}
            <button class="btn" data-action="restoreBackup" data-path="${esc(b.path)}" ${!v || busyNow ? "disabled" : ""}>${esc(t("backups-restore"))}</button>
            <button class="btn danger" data-action="askDeleteBackup" data-path="${esc(b.path)}">${esc(t("delete"))}</button></td></tr>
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
            return `<div class="card"><h2>${esc(t("backups-untagged"))}</h2>
              <p class="muted">${esc(t("backups-untagged-why"))} ${esc(t(v?.uid ? "backups-untagged-marked" : "backups-untagged-connect"))}</p>
              ${backupTable(list, true)}</div>`;
          const b = list[0];
          const here = uid === v?.uid;
          const name = here ? v.label : b.vehicle;
          return `<div class="card"><h2>${esc(name)} ${here ? chip("pass", t("history-connected")) : ""}</h2>
            <p class="muted">${esc(b.board ?? t("backups-unknown-board"))} · ID …${esc(shortId(uid))} · ${esc(t("backups-n", { n: list.length }))}
              · <button class="link" data-action="askNameDrone" data-uid="${esc(uid)}" data-name="${esc(here ? (v.name ?? "") : b.vehicle)}">${esc(t(here && !v.name ? "history-name" : "history-rename"))}</button></p>
            ${here || !v ? "" : `<p class="muted">${esc(t("backups-other-vehicle"))}</p>`}
            ${backupTable(list, false)}</div>`;
        })
        .join("")
    : backups
      ? `<div class="card"><h2>${esc(navLabel("params"))}</h2><div class="muted">${esc(t("backups-none"))}</div></div>`
      : busy(t("backups-reading"));
  return `
    <h1>${esc(navLabel("params"))}</h1>
    <p class="lead">${esc(t("backups-lead"))}</p>
    ${
      v
        ? `<div class="card"><h2>${esc(v.label ? t("backups-back-up-name", { name: v.label }) : t("backups-back-up-now"))}</h2>
          <div class="actions" style="margin-top:0">
            <input type="text" id="note" spellcheck="false" placeholder="${esc(t("backups-note-placeholder"))}">
            <button class="btn primary" data-action="backupNow" ${busyNow ? "disabled" : ""}>${esc(t("backups-back-up"))}</button>
          </div>
          <div class="actions"><span class="hint">${esc(t("backups-reads-again"))}</span></div>
        </div>`
        : `<div class="banner info">${esc(t("backups-connect"))} <button class="link" data-action="go" data-view="connection">${esc(t("connect-ellipsis"))}</button></div>`
    }
    ${state.vehicleBusy ? busy(state.vehicleBusy) : ""}
    ${groups}
    <div class="actions"><button class="btn" data-action="pickParamFile" ${!v || busyNow ? "disabled" : ""}>${esc(t("backups-restore-file"))}</button>
      <span class="hint">${esc(t("backups-restore-hint"))}</span></div>`;
}

/** When a backup before writing is worth it, and how to make one. */
function backupAdvice(m, n) {
  const big = n >= 10 || m.source === "file";
  return big ? t("modal-backup-advice-big-html") : esc(t("modal-backup-advice"));
}

function modal() {
  const m = state.modal;
  if (!m) return "";
  let body;
  switch (m.stage) {
    case "connect":
      body = `<p>${esc(t("modal-connect-first"))}</p>
        <div class="actions"><button class="btn primary" data-action="go" data-view="connection">${esc(t("connect-ellipsis"))}</button><button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    case "level":
      body = `<p>${esc(t("accel-level-hint"))}</p>
        <div class="actions"><button class="btn primary" data-action="levelAccel" ${state.vehicleBusy || state.vehicle?.armed ? "disabled" : ""}>${esc(t("accel-level-now"))}</button>
        <button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    case "leave":
      body = `<p>${esc(t("leave-body", { n: new Set(pendingEdits().map((e) => e.name)).size }))}</p>
        <div class="actions"><button class="btn primary" data-action="saveEdits">${esc(t("savebar-save"))}</button>
        <button class="btn danger" data-action="disconnectNow">${esc(t("leave-discard"))}</button>
        <button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    case "delete":
      body = `<p>${esc(t(m.id === null ? "vlogs-erase-body" : "vlogs-delete-body"))}</p>
        ${m.id === null ? "" : `<p class="muted">${esc(t("vlogs-delete-ftp"))}</p>`}
        ${m.newest ? `<div class="banner warn">${esc(t("vlogs-delete-newest"))}</div>` : ""}
        ${state.vehicle?.armed ? `<div class="banner fail">${esc(t("vlogs-armed"))}</div>` : ""}
        <div class="actions"><button class="btn destroy" data-action="confirmDelete" ${state.vehicle?.armed ? "disabled" : ""}>${esc(t(m.id === null ? "vlogs-erase-all-btn" : m.newest ? "vlogs-reboot-delete" : "delete"))}</button>
        <button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    case "fw-loading":
      body = busy(t("fw-checking"));
      break;
    case "fw-confirm": {
      const p = m.prep;
      const cur = state.fw?.version;
      const target = m.release?.version;
      const direction = target && cur ? (m.release.newer ? "upgrade" : target === cur ? "reinstall" : "downgrade") : null;
      body = `
        <table>
          <tr><td>${esc(t("fw-firmware"))}</td><td><b>${esc(target ?? p.label)}</b>${p.git_identity ? ` <span class="muted">(${esc(p.git_identity)})</span>` : ""}</td></tr>
          <tr><td>${esc(t("fw-installed-now"))}</td><td>${esc(cur ?? t("unknown"))}</td></tr>
          <tr><td>${esc(t("fw-board"))}</td><td>${p.matches_board ? chip("pass", t("fw-matches")) : chip("warn", t("fw-not-checked"))} ${esc(p.board_name ?? "")} · ${esc(t("fw-board-id", { id: p.board_id }))}</td></tr>
          <tr><td>${esc(t("fw-size"))}</td><td>${esc(t("unit-mb", { v: num(p.size / 1e6, 2) }))}</td></tr>
        </table>
        ${direction === "downgrade" ? `<div class="banner warn">${esc(t("fw-downgrade"))}</div>` : ""}
        ${direction === "upgrade" && cur && target && cur.split(".").slice(0, 2).join(".") !== target.split(".").slice(0, 2).join(".") ? `<div class="banner info">${esc(t("fw-major"))}</div>` : ""}
        <div class="banner warn"><b>${esc(t("fw-before"))}</b> ${esc(t("fw-before-detail"))}</div>
        <label class="port"><input type="checkbox" id="fwbackup" ${m.backup ? "checked" : ""}> <span><b>${esc(t("fw-backup-first"))}</b> <span class="muted">${esc(t("fw-backup-why"))}</span></span></label>
        <div class="actions">
          <button class="btn destroy" data-action="flashFirmware" ${state.vehicle?.armed ? "disabled" : ""}>${esc(t("fw-flash"))}</button>
          <button class="btn" data-action="closeModal">${esc(t("cancel"))}</button>
        </div>`;
      break;
    }
    case "fw-flashing":
      body = busy(t("fw-flashing"));
      break;
    case "fw-done": {
      const r = m.result;
      body = `
        <div class="banner pass">${r.version ? t("fw-done-version-html", { version: esc(r.version) }) : esc(t("fw-done"))}</div>
        ${r.backup ? `<p>${t("fw-previous-saved-html", { path: `<code>${esc(r.backup)}</code>` })}</p>` : ""}
        ${
          !r.reconnected
            ? `<div class="banner warn">${esc(t("fw-no-reconnect"))}</div>`
            : r.changed.length
              ? `<p><b>${esc(t("fw-changed", { n: r.changed.length }))}</b></p>
                 <div class="scroll"><table class="changes"><tr><th>${esc(t("fw-parameter"))}</th><th class="num">${esc(t("fw-before-col"))}</th><th></th><th class="num">${esc(t("fw-after-col"))}</th></tr>${r.changed
                   .map((c) => `<tr><td class="mono">${esc(c.name)}</td><td class="num">${c.before === null ? esc(t("fw-new")) : fmt(c.before)}</td><td class="arrow">→</td><td class="num">${c.after === null ? esc(t("fw-removed")) : fmt(c.after)}</td></tr>`)
                   .join("")}</table></div>
                 <p class="muted">${esc(t("fw-restore-hint"))}</p>`
              : `<p>${esc(t("fw-unchanged"))}</p>`
        }
        <div class="actions"><button class="btn primary" data-action="closeModal">${esc(t("done"))}</button></div>`;
      break;
    }
    case "fw-failed":
      body = `<div class="banner fail">${esc(m.error)}</div>
        <p>${esc(t("fw-failed-help"))}</p>
        <div class="actions"><button class="btn" data-action="go" data-view="connection">${esc(t("fw-connection"))}</button><button class="btn" data-action="closeModal">${esc(t("close"))}</button></div>`;
      break;
    case "deleteLogs": {
      const { copies } = m;
      const again = !state.vehicle ? "" : copies.length === m.paths.length ? t("logs-delete-can-again", { n: m.paths.length }) : copies.length ? t("logs-delete-some-again", { n: copies.length }) : t("logs-delete-only-copy", { n: m.paths.length });
      body = `<p>${esc(t("logs-delete-body", { n: m.paths.length, size: num(m.size, 0) }))} ${esc(again)}</p>
        <p class="muted">${esc(t("logs-delete-renumber"))}</p>
        <div class="actions"><button class="btn destroy" data-action="confirmDeleteLogs">${esc(t("logs-delete-here"))}</button>
        ${m.paths.length === 1 && copies.length ? `<button class="btn danger" data-action="askDelete" data-id="${copies[0].id}">${esc(t("logs-delete-from-drone"))}</button>` : ""}
        <button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    }
    case "deleteBackup":
      body = `<p>${esc(t("backups-delete-body"))}</p>
        <div class="actions"><button class="btn destroy" data-action="confirmDeleteBackup">${esc(t("delete"))}</button>
        <button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    case "planning":
      body = busy(t("modal-comparing"));
      break;
    case "switchLearn":
    case "switchListening": {
      const listening = m.stage === "switchListening";
      body = `<p>${esc(t("gps-switch-intro"))}</p>
        <ul class="plain">
          <li>${esc(t("gps-switch-1"))}</li>
          <li>${esc(t("gps-switch-2"))}</li>
          <li>${esc(t("gps-switch-3"))}</li>
        </ul>
        <p class="muted">${esc(t("gps-switch-spoofed"))}</p>
        ${m.error ? `<div class="banner warn">${esc(m.error)}</div>` : ""}
        ${listening ? busy(t("rc-flip-now")) : ""}
        <div class="actions">
          <button class="btn primary" data-action="detectSwitch" ${listening ? "disabled" : ""}>${esc(t(m.error ? "try-again" : "start"))}</button>
          <button class="btn" data-action="closeModal" ${listening ? "disabled" : ""}>${esc(t("cancel"))}</button>
        </div>`;
      break;
    }
    case "rcAssign":
    case "rcListening": {
      const listening = m.stage === "rcListening";
      body = `<p>${esc(t("rc-flip-how"))}</p>
        ${m.error ? `<div class="banner warn">${esc(m.error)}</div>` : ""}
        ${listening ? busy(t("rc-flip-now")) : ""}
        <div class="actions">
          <button class="btn primary" data-action="detectRcSwitch" ${listening ? "disabled" : ""}>${esc(t(m.error ? "try-again" : "start"))}</button>
          ${channelPick("rcAssignChannel", listening)}
          <button class="btn" data-action="closeModal" ${listening ? "disabled" : ""}>${esc(t("cancel"))}</button>
        </div>
        <p class="muted">${esc(t("rc-functions-note"))}</p>`;
      break;
    }
    case "ctlFind": {
      const chans = state.rc.status.view.channels;
      const mode = m.moved.length === 1 && chans[m.moved[0] - 1].kind === "mode";
      body = `<p class="ask">${esc(t("ctl-move"))}</p>
        ${busy(t(m.since ? "ctl-keep-moving" : "ctl-watching"))}
        ${
          mode
            ? `<div class="banner warn">${esc(t("ctl-is-mode", { ch: m.moved[0] }))}</div>`
            : m.moved.length
              ? `<div class="banner warn">${esc(t("ctl-several"))}
                  <div class="actions">${m.moved
                    .filter((ch) => chans[ch - 1].kind !== "mode")
                    .map((ch) => `<button class="btn small" data-action="ctlOpen" data-ch="${ch}">${esc(t("rc-channel-n", { ch }))}</button>`)
                    .join("")}</div></div>`
              : ""
        }
        <div class="actions">${channelPick("ctlOpen")}<button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    }
    case "ctlUse": {
      const c = state.rc.status.view.channels[m.ch - 1];
      const now = pendingValue(`RC${m.ch}_OPTION`) ?? c.option ?? 0;
      const nameOf = (v) => state.rc.choices?.options.find(([o]) => o === v)?.[1] ?? `option ${v}`;
      const kinds = `<span class="seg">${["2", "3", "knob"].map((k) => `<button class="${m.kind === k ? "on" : ""}" data-action="ctlKind" data-kind="${k}">${esc(t(`ctl-kind-${k}`))}</button>`).join("")}</span>`;
      body = `<p><b>${esc(t("ctl-channel", { ch: m.ch }))}</b> ${kinds}</p>
        <p class="muted">${esc(now ? t("ctl-does", { what: nameOf(now) }) : t("ctl-free"))}</p>
        ${m.kind === "knob" ? knobForm(m) : switchForm(m, now)}
        <div class="actions">
          ${m.kind === "knob" ? `<button class="btn primary" data-action="writeKnob" ${m.func !== "219" || (m.min !== "" && m.max !== "" && Number(m.min) < Number(m.max)) ? "" : "disabled"}>${esc(t("ctl-use"))}</button>` : ""}
          ${now ? `<button class="btn" data-action="rcRemove" data-ch="${m.ch}">${esc(t("ctl-remove"))}</button>` : ""}
          <button class="btn" data-action="closeModal">${esc(t("cancel"))}</button>
        </div>`;
      break;
    }
    case "portEdit": {
      const v = state.serial.view;
      const port = v?.ports.find((x) => x.n === m.n);
      if (!m.custom) {
        body = `<p class="muted">${esc(port && port.protocol !== -1 ? t("ports-currently-at", { what: port.protocol_name, baud: port.baud_name ?? "" }) : t("ports-currently", { what: port?.protocol_name ?? "–" }))}</p>
          <div class="optlist setups">${(v?.setups ?? [])
            .map((s) => `<button class="opt ${port?.setup === s.id ? "current" : ""}" data-action="portSetup" data-n="${m.n}" data-setup="${s.id}"><span><b>${esc(s.name)}</b><br><span class="muted">${esc(s.detail)}</span></span>${port?.setup === s.id ? chip("pass", t("rc-now")) : ""}</button>`)
            .join("")}</div>
          <div class="actions"><button class="link" data-action="portCustom">${esc(t("ports-something-else"))}</button><button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      } else {
        const sel = (field, list, value) => `<select data-pfield="${field}">${list.map(([x, n]) => `<option value="${x}" ${x === value ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
        body = `<div class="form">
            <label>${esc(t("ports-protocol"))}</label><div>${sel("protocol", [[-1, t("ports-nothing")], ...(v?.protocols ?? []).filter(([x]) => x !== -1)], m.protocol)}</div>
            <label>${esc(t("ports-baud"))}</label><div>${sel("baud", v?.bauds ?? [], m.baud)}</div>
            <label>${esc(t("ports-wiring-label"))}</label><div class="ticksrow">${(v?.option_bits ?? []).map(([b, n]) => `<label class="tick"><input type="checkbox" data-pbit="${b}" ${(m.options & (1 << b)) !== 0 ? "checked" : ""}> ${esc(n)}</label>`).join("")}</div>
          </div>
          <p class="muted">${esc(t("ports-options-note"))}</p>
          <div class="actions"><button class="btn primary" data-action="portWriteCustom">${esc(t("continue"))}</button><button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      }
      break;
    }
    case "portPick": {
      const v = state.serial.view;
      const free = (v?.ports ?? []).filter((x) => !x.usb);
      body = `<p>${esc(t("ports-pick-note"))}</p>
        <div class="actions"><select id="portn">${free.map((x) => `<option value="${x.n}">SERIAL${x.n}${x.hw ? ` (${esc(x.hw)})` : ""} — ${x.protocol === -1 ? esc(t("ports-free")) : esc(x.protocol_name)}</option>`).join("")}</select>
        <button class="btn primary" data-action="portSetup" data-setup="${m.setup}">${esc(t("continue"))}</button><button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    }
    case "rcSplit": {
      const opts = state.rc.choices?.options ?? [];
      const free = (state.rc.status?.view.channels ?? []).filter((c) => c.kind === "free" && c.ch > 4);
      const fsel = (field) =>
        `<select data-mfield="${field}"><option value="">${esc(t("rc-choose-function"))}</option>${opts.map(([v, n]) => `<option value="${v}" ${String(v) === String(m[field]) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>`;
      const csel = (field) => `<select data-mfield="${field}">${free.map((c) => `<option value="${c.ch}" ${String(c.ch) === String(m[field]) ? "selected" : ""}>${esc(t("rc-channel-n", { ch: c.ch }))}</option>`).join("")}</select>`;
      const tick = (k, label) => `<li class="${m.checked[k] ? "ok" : ""}">${m.checked[k] ? "✓" : "○"} ${label}</li>`;
      const sw = esc(m.sw || "SA");
      const done = m.checked.up && m.checked.mid && m.checked.down;
      const ready = m.up && m.down && m.a && m.b && m.a !== m.b;
      body = `<p>${esc(t("rc-split-intro"))}</p>
        <div class="form">
          <label>${esc(t("rc-split-up"))}</label><div>${fsel("up")} ${esc(t("rc-on"))} ${csel("a")}</div>
          <label>${esc(t("rc-split-down"))}</label><div>${fsel("down")} ${esc(t("rc-on"))} ${csel("b")}</div>
          <label>${esc(t("rc-split-tx-switch"))}</label><div><input type="text" data-mfield="sw" value="${sw}" maxlength="4" style="width:70px" spellcheck="false"> <span class="muted">${esc(t("rc-split-tx-switch-hint"))}</span></div>
        </div>
        ${m.a === m.b && m.a ? `<div class="banner warn">${esc(t("rc-split-two-channels"))}</div>` : ""}
        <h3>${esc(t("rc-split-step1"))}</h3>
        <ol class="recipe">
          <li>${t("rc-split-mix-a-html", { ch: `<b>CH${esc(m.a)}</b>`, sw })}</li>
          <li>${t("rc-split-mix-b-html", { ch: `<b>CH${esc(m.b)}</b>`, sw })}</li>
        </ol>
        <p class="muted">${esc(t("rc-split-elrs"))}</p>
        <h3>${esc(t("rc-split-step2"))}</h3>
        <ul class="ticks">${tick("up", esc(t("rc-split-check-up", { a: m.a, b: m.b })))}${tick("mid", esc(t("rc-split-check-mid")))}${tick("down", esc(t("rc-split-check-down", { a: m.a, b: m.b })))}</ul>
        ${m.error ? `<div class="banner warn">${esc(m.error)}</div>` : ""}
        <div class="actions">
          <button class="btn primary" data-action="writeSplit" ${ready && done ? "" : "disabled"}>${esc(t("rc-split-write"))}</button>
          ${ready && !done ? `<button class="link" data-action="writeSplit">${esc(t("rc-split-write-unchecked"))}</button>` : ""}
          <button class="btn" data-action="closeModal">${esc(t("cancel"))}</button>
        </div>`;
      break;
    }
    case "rcCalStart":
      body = `<p>${esc(t("rc-cal-intro"))}</p>
        <ul class="plain"><li>${esc(t("rc-cal-1"))}</li><li>${esc(t("rc-cal-2"))}</li></ul>
        <div class="actions"><button class="btn primary" data-action="rcCalMove">${esc(t("start"))}</button><button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    case "rcCalMove": {
      const chans = state.rc.status?.view.channels ?? [];
      const rows = chans
        .filter((c) => c.value || m.captured[c.ch])
        .map((c) => `<div class="rcrow"><div class="rcch">CH ${c.ch}</div>${rcBar(c, m.captured[c.ch])}<div class="rcval">${m.captured[c.ch] ? `${m.captured[c.ch][0]}–${m.captured[c.ch][1]}` : "–"}</div></div>`)
        .join("");
      body = `<p>${t("rc-cal-move-html")}</p>
        <div class="rcrows">${rows}</div>
        <div class="actions"><button class="btn primary" data-action="rcCalCentre">${esc(t("rc-cal-next"))}</button><button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    }
    case "rcCalCentre":
      body = `<p>${t("rc-cal-centre-html")}</p>
        <div class="actions"><button class="btn primary" data-action="finishRcCalibration">${esc(t("done"))}</button><button class="btn" data-action="closeModal">${esc(t("cancel"))}</button></div>`;
      break;
    case "nameDrone":
      body = `<p class="muted">${esc(t("name-backups-under"))}</p>
        <div class="actions" style="margin-top:0">
          <input type="text" id="droneName" value="${esc(m.name)}" spellcheck="false" maxlength="40" autofocus>
          <button class="btn primary" data-action="saveDroneName" data-uid="${esc(m.uid)}">${esc(t("save"))}</button>
          <button class="btn" data-action="closeModal">${esc(t("cancel"))}</button>
        </div>`;
      break;
    case "confirm": {
      const p = m.plan;
      const why = p.rows.some((r) => r.reason);
      const n = m.selected.size;
      const all = n === p.rows.length;
      body = `
        ${p.armed ? `<div class="banner fail">${esc(t("modal-armed"))}</div>` : ""}
        ${p.warning ? `<div class="banner warn"><b>${esc(t("modal-other-vehicle"))}</b> ${esc(p.warning)}</div>` : ""}
        ${
          p.rows.length
            ? `<div class="scroll"><table><tr><th><input type="checkbox" id="selectAll" ${all ? "checked" : ""} title="${esc(t("modal-select-all"))}"></th><th>${esc(t("col-parameter"))}</th><th class="num">${esc(t("col-on-vehicle"))}</th><th></th><th class="num">${esc(t("col-proposed"))}</th>${why ? `<th>${esc(t("col-why"))}</th>` : ""}</tr>
            ${p.rows
              .map(
                (r) =>
                  `<tr><td><input type="checkbox" data-name="${esc(r.name)}" ${m.selected.has(r.name) ? "checked" : ""}></td><td class="mono">${esc(r.name)}</td><td class="num">${fmt(r.current)}</td><td class="arrow">→</td><td class="num new">${fmt(r.value)}</td>${why ? `<td>${esc(r.reason ?? "")}</td>` : ""}</tr>`,
              )
              .join("")}</table></div>`
            : `<div class="banner pass">${esc(t("modal-nothing-to-change"))}</div>`
        }
        ${p.unchanged.length ? `<p class="muted">${p.unchanged.length > 12 ? esc(t("modal-already-match", { n: p.unchanged.length })) : esc(t("modal-already-set", { names: p.unchanged.join(", ") }))}</p>` : ""}
        ${p.skipped?.length ? `<p class="muted">${esc(t("modal-skipped", { n: p.skipped.length }))}</p>` : ""}
        ${p.unknown.length ? `<div class="banner warn">${esc(t("modal-unknown", { names: p.unknown.join(", ") }))}</div>` : ""}
        <div class="actions">
          ${
            p.rows.length
              ? `<button class="btn primary" data-action="confirmWrite" ${p.armed || !n ? "disabled" : ""}>${esc(t("modal-write-n", { n }))}</button>
                 ${WEB ? "" : `<button class="btn" data-action="backupAndWrite" ${p.armed || !n ? "disabled" : ""}>${esc(t("modal-backup-and-write"))}</button>`}`
              : ""
          }
          <button class="btn" data-action="closeModal">${esc(p.rows.length ? t("cancel") : t("close"))}</button>
        </div>
        ${p.rows.length && !WEB ? `<p class="muted" style="margin-bottom:0">${backupAdvice(m, n)}</p>` : ""}
        ${p.rows.length && WEB ? `<p class="muted" style="margin-bottom:0">${esc(t("modal-web-no-backup"))}</p>` : ""}`;
      break;
    }
    case "writing":
      body = busy(m.backup ? t("modal-backing-up-writing") : t("modal-writing"));
      break;
    case "done": {
      const r = m.result;
      const ok = r.results.filter((x) => !x.error).length;
      body = `
        ${r.backup ? `<p>${t("modal-backup-saved-html", { path: `<code>${esc(r.backup)}</code>` })}</p>` : ""}
        <table>${r.results
          .map((x) => `<tr><td>${x.error ? chip("fail", t("modal-failed")) : chip("pass", t("modal-ok"))}</td><td class="mono">${esc(x.name)}</td><td>${x.error ? esc(x.error) : fmt(x.value)}</td></tr>`)
          .join("")}</table>
        ${(() => {
          const later = r.results.filter((x) => !x.error && x.reboot).map((x) => x.name);
          const written = t("modal-written-html", { ok, total: r.results.length });
          if (!later.length) return `<p>${written} ${esc(t("modal-effect-now"))}</p><div class="actions"><button class="btn primary" data-action="closeModal">${esc(t("close"))}</button></div>`;
          const which = later.length > 4 ? t("modal-n-of-them", { n: later.length }) : later.join(", ");
          return `<p>${written} ${esc(t("modal-effect-after-reboot", { which, n: later.length > 4 ? later.length : later.length === 1 ? 1 : 2 }))}</p>
            <div class="actions">${
              state.wizard.open
                ? `<button class="btn primary" data-action="wizardRebootLater">${esc(t("modal-reboot-end-of-step"))}</button><button class="btn" data-action="reboot">${esc(t("modal-reboot-now"))}</button>`
                : `<button class="btn primary" data-action="reboot">${esc(t("modal-reboot-now"))}</button><button class="btn" data-action="closeModal">${esc(t("later"))}</button>`
            }</div>`;
        })()}`;
      break;
    }
  }
  const writing = ["planning", "confirm", "writing", "done"].includes(m.stage) && m.source !== undefined;
  const title = writing ? t(m.source === "file" ? "modal-title-restore" : "modal-title-write", { what: m.title }) : m.title;
  return `<div class="modal-back"><div class="modal"><h2>${esc(title)}</h2>${body}</div></div>`;
}

function content() {
  if (state.view !== "overview" && LOG_VIEWS.includes(state.view) && !state.log) return welcome();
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
    case "params":
      return paramsView();
    case "prearm":
      return prearmView();
    case "setup":
      return setupView();
    case "status":
      return statusView();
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
    case "pids":
      return pidsView();
    case "config":
      return configView();
    case "osd":
      return osdView();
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
root.innerHTML = `<header></header><div id="strip"></div><nav></nav><main></main><div id="savebar"></div><footer></footer><div id="overlay"></div>`;
const regions = Object.fromEntries(["header", "#strip", "nav", "main", "#savebar", "footer", "#overlay"].map((sel) => [sel, root.querySelector(sel)]));
const shown = {};

/** What the mouse is held down on. A native menu can swallow the release, so not for long. */
let pressed = null;
let pressTimer = 0;
const release = () => {
  clearTimeout(pressTimer);
  if (!pressed) return;
  pressed = null;
  // After the click that follows.
  setTimeout(render, 0);
};
addEventListener("pointerdown", (e) => {
  pressed = e.target;
  clearTimeout(pressTimer);
  pressTimer = setTimeout(release, 1000);
}, true);
addEventListener("pointerup", release, true);
addEventListener("pointercancel", release, true);

/** Replaces only the panels that differ, so that live values don't disturb a list or a number being edited in another one. */
function patchCards(region, html) {
  const fresh = document.createElement("template");
  fresh.innerHTML = html;
  const cards = (root) => [...root.querySelectorAll(".card")];
  const around = (root) => {
    const copy = root.cloneNode(true);
    for (const c of cards(copy)) c.replaceChildren();
    const box = document.createElement("div");
    box.append(...copy.childNodes);
    return box.innerHTML;
  };
  if (around(region) !== around(fresh.content)) return false;
  const next = cards(fresh.content);
  cards(region).forEach((c, i) => c.outerHTML !== next[i].outerHTML && c.replaceWith(next[i]));
  return true;
}

/** Replaces a region only when its HTML changed: plots are large, and this keeps scroll position. */
function put(sel, html) {
  if (shown[sel] === html) return;
  // A button replaced between press and release would lose its click: wait for the release.
  if (pressed && regions[sel].contains(pressed)) return;
  const sameView = sel === "main" && shown.view === state.view;
  const focused = document.activeElement;
  const keep = focused?.id && regions[sel].contains(focused) ? { id: focused.id, start: focused.selectionStart, end: focused.selectionEnd } : null;
  const scroll = regions[sel].scrollTop;
  const lists = sameView ? [...regions.main.querySelectorAll("[data-keepscroll]")].map((el) => el.scrollTop) : [];
  shown[sel] = html;
  const editing = sameView && focused?.matches("select, input[data-sname]") && regions.main.contains(focused);
  // A number typed but not entered yet.
  const typed = editing && focused.matches('input[type="number"]') && focused.value !== focused.defaultValue ? { name: focused.dataset.sname, value: focused.value } : null;
  if (!(editing && patchCards(regions.main, html))) regions[sel].innerHTML = html;
  if (typed && !focused.isConnected) {
    const el = regions.main.querySelector(`input[type="number"][data-sname="${CSS.escape(typed.name)}"]`);
    if (el) {
      el.value = typed.value;
      el.focus();
    }
  }
  if (sel === "main") {
    regions.main.scrollTop = sameView ? scroll : 0;
    shown.view = state.view;
    regions.main.querySelectorAll("[data-keepscroll]").forEach((el, i) => (el.scrollTop = lists[i] ?? 0));
  }
  if (keep) {
    const el = document.getElementById(keep.id);
    if (el !== document.activeElement) el?.focus({ preventScroll: true });
    if (el && keep.start !== null && el.setSelectionRange) el.setSelectionRange(keep.start, keep.end);
  }
}

/** Glides gimbal dots from where they were drawn last to where they are now. */
const dotsAt = {};
function animateDots() {
  // The drone turns to its new pose from the last one, though its element is new.
  for (const el of document.querySelectorAll("[data-pose]")) {
    const to = el.dataset.pose;
    const from = dotsAt[el.id];
    dotsAt[el.id] = to;
    if (!from || from === to || el.dataset.placed) continue;
    el.dataset.placed = "1";
    el.style.transition = "none";
    el.style.transform = from;
    void el.getBoundingClientRect();
    el.style.transition = "";
    el.style.transform = to;
  }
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
  put("#strip", messageStrip());
  put("nav", nav());
  put("main", state.wizard.open ? wizardView() : (inLogs(state.view) ? logTabs() : "") + foldHelp(content()));
  put("#savebar", saveBar());
  put("footer", statusBar());
  animateDots();
  if (state.vehicle) pollLive();
  paintLive();
  put(
    "#overlay",
    modal() + (toastMsg ? `<div class="toast" data-action="closeToast" style="${toastMsg.kind === "info" ? "background:var(--info-bg);color:var(--info)" : ""}">${esc(toastMsg.text)}</div>` : ""),
  );
}

// The web app opens dropped files through this.
if (WEB) window.ardutuneOpenLog = openLog;

applyTheme();
await loadCatalogs();
document.documentElement.lang = LANG;
render();
tauri.app?.getVersion?.().then((version) => set({ version }), () => {});
// The ports to connect to, kept up to date as boards are plugged in.
if (!WEB) {
  refreshPorts();
  setInterval(() => {
    if (!state.vehicle && !state.connecting && !document.hidden) invoke("list_ports").then((ports) => JSON.stringify(ports) !== JSON.stringify(state.ports) && set({ ports }), () => {});
  }, 3000);
  // An unplugged cable shows without anything being asked of the drone.
  setInterval(async () => {
    const vehicle = state.vehicle;
    if (!vehicle || state.vehicleBusy || state.modal?.stage.startsWith("fw-")) return;
    const lost = await invoke("connection_lost").catch(() => false);
    if (lost && state.vehicle === vehicle && !state.vehicleBusy) lostVehicle();
  }, 2000);
}
