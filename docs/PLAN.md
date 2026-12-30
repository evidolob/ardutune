# ArduTune — research & plan

Desktop, offline app that diagnoses ArduPilot multicopters (quads first) from a
test-flight DataFlash log and recommends **filter** and **PID** settings.

## Goals

- Input: one or more `.bin` DataFlash logs from test flights.
- Output: ranked findings with evidence plots + parameter changes written
  straight to the vehicle over MAVLink (backup, confirm, verify, reboot), with
  a `.param` file export as the offline fallback.
- Logs downloaded from the flight controller over MAVLink, or opened from disk.
- Desktop first (Windows, macOS, Linux), fully offline.
- Focus: gyro noise / filter tuning and rate-loop PID tuning. Other diagnostics
  (vibration, hover thrust, EKF, compass, power) only as gates or later additions.

## Existing tools (and the gap)

- ArduPilot WebTools — Filter Review (noise FFT, filter what-if), PID Review
  (step response estimate), MAGFit, Hardware Report. Browser-based, client-side.
- UAV Log Viewer, MAVExplorer, Mission Planner — plotting, no diagnosis.
- Methodic Configurator — guided parameter sequence + tuning guide.

Gap: tools are fragmented and expert-level; they show plots, not a guided
"what's wrong → what to change → predicted result" workflow with flight history.

## Stack

- **Core:** Rust — streaming DataFlash parser (FMT self-describing format,
  header `0xA3 0x95`, FMT id `0x80`), columnar storage, DSP (FFT/Welch, filters,
  deconvolution, model fitting).
- **Shell/UI:** Tauri 2. Frontend is plain HTML/CSS/JS with no build step (no
  Node toolchain needed); plots are SVG rendered by the core crate. Fully
  bundled, no network. Interactive plots (zoom, cursors) can come later.
- **Research:** prototype algorithms in Python/Jupyter (`pymavlink`, numpy,
  scipy), then port to Rust and cross-check outputs.
- Licensing note: ArduPilot and WebTools are GPLv3, pymavlink is LGPL — porting
  their code affects our license choice.

## Workflow (wizard, enforced order)

1. **Log readiness** — check logged params/messages; if insufficient, generate a
   `.param` file + test-flight script for the next flight.
2. **Vibration gate** — `VIBE` (<30 m/s² ok, >60 bad), clipping must be 0.
3. **Filters.**
4. **Rate PIDs** — roll/pitch, then yaw.
5. Angle P, then position/altitude controllers (later).

### Test-flight script

30–60 s steady hover, stick snaps per axis, altitude steps, optional System ID
(chirp) flight per axis.

## Filter tuning

Data: pre-filter gyro at sufficient rate — `INS_LOG_BAT_MASK`, `INS_LOG_BAT_OPT`,
`INS_RAW_LOG_OPT` (4.5+); ESC RPM telemetry (`ESC`) strongly preferred. Warn about
aliasing (logging rate ≥ 2× noise frequency). Exact bit values resolved per
firmware version.

1. Segment hover; Welch PSD per axis; spectrograms vs time / throttle / RPM.
2. Classify peaks: tracks RPM/throttle → motor/prop → harmonic notch;
   fixed → frame resonance → static notch or mechanical fix;
   broadband → props/mounting → hardware first.
3. Recommend `INS_HNTCH_*` (MODE: ESC telem > RPM > in-flight FFT > throttle;
   FREQ, REF, BW, ATT, HMNCS, FM_RAT, OPTS — double / per-motor / loop-rate),
   `INS_HNTC2_*` for a second source, `INS_GYRO_FILTER`.
4. **Offline filter simulator (key feature):** bit-exact re-implementation of
   ArduPilot notch biquads, LPF2p gyro filter, `ATC_RAT_*_FLTD/FLTT/FLTE`. Apply
   to pre-filter data; show resulting PSD plus the trade-off:
   noise reduction (dB) vs added phase lag (deg) near loop crossover.
5. Verify on next flight's post-filter log: predicted vs actual.

## PID tuning

Data: `PIDR/PIDP/PIDY` (Tar, Act, P, I, D, FF, Dmod, SRate), `RATE`, `ATT`;
System ID mode logs (`SID_*` params) when available.

- **Step response from normal flight:** Wiener deconvolution of target→actual
  over sliding windows, keep windows with enough excitation; rise time,
  overshoot, settling, latency.
- **Frequency response from System ID chirps:** Bode plot, gain/phase margins,
  crossover frequency.
- **Diagnostics:**

  | Symptom | Likely cause | Suggested change |
  |---|---|---|
  | Low/mid-freq oscillation, overshoot >~15% | P/D too high, low phase margin | lower P/D |
  | High-freq D-term energy | D too high / filtering weak | lower D or revisit filters |
  | `Dmod` often < 1 | slew limiter active: gain/noise too high | lower gain, review `SMAX` |
  | Sluggish, little overshoot | P/FF low | raise P/FF |
  | Persistent I offset | CoG / motor / frame issue | hardware, not tuning |

- **Predict before flying:** fit a low-order plant model (gain + poles + delay)
  from SysID or step data; simulate closed loop with proposed gains + filters;
  show predicted step response and margins, labelled with confidence.
- Bounded changes (~10–25% per iteration). Check prerequisites before suggesting
  AutoTune/QuickTune; evaluate their resulting gains.
- Parameter-name mapping per firmware version (4.x changes).

## Validation

- SITL with injected faults (`SIM_*` vibration / gyro noise / motor) for labelled
  test logs.
- Real logs from own flights and public forum posts.
- Cross-check against WebTools Filter Review / PID Review on the same logs.

## MVP roadmap

1. Parser + log readiness check + next-flight `.param` / flight script. ✅
1b. MAVLink link: log download, parameter backup, direct parameter writes with
    verification, reboot; simulated vehicle for tests. ✅
1c. Incident diagnosis (`diagnose`): find losses of control and in-flight log
    ends, build a timeline, rank causes with evidence (ESC telemetry dropout,
    RPM collapse, ArduPilot thrust-loss messages, output saturation, rate
    oscillation, battery sag, brownout, vibration, EKF) and list what was
    ruled out; flight-wide warnings (ESC telemetry error rate, EKF
    innovations). ✅ First validated on a real AutoTune crash: two motors'
    ESCs dropped out 0.11 s before the flip.
2. Noise analyser (PSD, spectrogram, peak classification). ✅ Welch PSD of
   batch-sampler or raw gyro data in steady flight, pre vs post filter;
   spectrogram with motor speed; peaks matched to per-motor speed ranges
   (harmonic k), RPM-tracking test, control-band and fixed-frequency classes;
   notch coverage and filter attenuation per peak; per-motor hover speed
   spread; SVG plot. Next: confirm the raw-IMU post-filter instance numbering
   on a real log.
3. Filter simulator + notch recommendations + noise-vs-lag view. ✅ Bit-exact
   ArduPilot notch (A/Q from FREQ/BW/ATT, Q shared across harmonics) and
   LowPassFilter2p biquads; notch centres per mode (fixed, throttle, RPM
   sensor, ESC average or per motor, FM_RAT floor); applied per batch to the
   recorded pre-filter spectrum; validated against logged post-filter data
   (rounding floor of the batch sampler accounted for: 2.3 dB RMS on the real
   log); search over low-pass cutoff, notch harmonics, bandwidth (≥ FREQ/2)
   and per-motor mode; Pareto frontier of noise vs phase lag; "same noise,
   less delay" and "less noise, same delay" picks; direct apply; SVG plot.
   Not yet: double/triple notch geometry, D-term filters, time-varying
   notch during manoeuvres.
4. Step-response analysis + PID diagnostics + `.param` export. ✅ RATE target
   vs actual resampled to a uniform grid (impossible values dropped);
   2 s windows, Tukey taper, Wiener deconvolution with roll-off above 30 Hz,
   averaged step response with outlier rejection (recovers 26.1% overshoot
   on a known 25.4% system); rise/delay/overshoot/settling/steady state;
   rate-error oscillation confirmed in the measured rate; D-term noise share,
   slew-limiter activity, I offset, output saturation; AutoTune periods
   excluded or flagged (no gain suggestions from them); bounded ±15% gain
   suggestions and SMAX safety net; unsaved AutoTune results parsed from
   messages; direct apply; SVG plot. Next: a clean AltHold stick-snap flight
   to validate suggestions on real data.
UI. Desktop app (Tauri 2) over the steps above. ✅ Open a log or download one
    from the vehicle; readiness, crash diagnosis, noise, filters and PIDs with
    plots; vehicle connection with port discovery; every recommendation (and
    any `.param` file) written through one review → backup → write and verify
    → reboot flow, with changes re-planned against live values. Commands
    tested end to end through Tauri's IPC against the simulated vehicle.
    Next: installers, interactive plots.
5. System ID analysis + plant fit + predicted closed-loop response.
6. Flight-to-flight comparison / history. Done: Flight history screen, logs
   grouped by vehicle (flight controller ID from the log banner), per-flight
   vibration, noise, overshoot and oscillation with trends, and tuning
   parameter changes between flights. Not yet: predicted vs actual after a
   filter change, a CLI view.
7. Later: other diagnostics. Incident diagnosis to grow with more causes
   (GPS glitch, failsafes, mechanical failure signatures, AutoTune gain
   sanity) as real logs show them.

## Separate track: configuration guide

A guided setup sequence in the spirit of ArduPilot Methodic Configurator, but
more robust: done before tuning, as its own step in the app.

- Ordered steps from first boot to ready-to-tune: frame and motor order/
  direction, ESC protocol and bidirectional DShot, RC and modes, failsafes,
  battery monitor, sensor calibration, logging for tuning, initial filter and
  PID defaults scaled to prop size (as the Initial Tune Parameters
  calculator does).
- Every step reads the live vehicle, validates the result (not just writes
  values) and explains why; uses the same backup / confirm / verify / reboot
  path as parameter writes.
- Checks that catch real problems: motor order and spin direction tests,
  ESC telemetry health per motor, compass interference vs throttle,
  vibration from a short hover, failsafe actions actually set.
- Resumable, with a record of what was configured and when; diffs against the
  previous state so changes are always visible and reversible.

Started: Setup guide screen and `ardutune setup` check frame and motors, ESC
telemetry/RPM, radio (incl. CRSF RSSI), failsafes, battery monitor, sensor
calibration and logging for tuning from live parameters and status, with
safe fixes. Pre-arm check explains why a vehicle won't arm. Initial tune
gives prop-size starting values (`ardutune tune`). Motor test checks order
and direction and fixes them in software (`ardutune motors`). Compass
calibration runs the onboard calibration with progress and advice
(`ardutune compass`). Next: a record of what was configured; ESC telemetry
health per motor and compass interference vs throttle from a log.

## Separate track: vehicle tools

### Full parameter list

Every parameter of the connected vehicle, searchable and editable, as a
complete replacement for a ground station's parameter screen.

- Table of all parameters: name, current value, default, units, range or
  allowed values (enum names, bitmask bits as checkboxes), and the
  description; filter by name, description text, group (`INS_`, `ATC_`…)
  and "changed from default".
- Descriptions, units, ranges and enums from ArduPilot's parameter metadata
  (`apm.pdef.json` per vehicle and version), bundled with the app so it works
  offline; the matching version picked from the vehicle's firmware, with the
  nearest bundled one as fallback and a warning.
- Defaults read from the vehicle where firmware supports it (MAVLink FTP
  `@PARAM/param.pck` with defaults), otherwise from the metadata.
- Edits are validated against range and type, staged, then written through
  the same review → backup → write and verify → reboot flow; parameters
  marked "reboot required" say so.
- Compare with a backup or `.param` file, and with defaults.

Done: Parameters screen and `ardutune params --changed`. Values and defaults
from `@PARAM/param.pck` (0.4 s for 1273 parameters on a KakuteH7), Copter
metadata bundled (latest master, 162 kB compressed). Not yet: metadata per
firmware version (renamed parameters show no description), comparing with
a backup inside the list.

### Firmware version and upgrade

- Show what the vehicle runs: vehicle type, version and git hash, board
  and its ID (AUTOPILOT_VERSION, the boot banner), and whether the build is
  stable, beta or dev.
- Tell whether a newer release exists for this board: an optional online
  check against firmware.ardupilot.org (the app stays usable offline), or a
  firmware file the user downloaded.
- Upload firmware: back up parameters first, reboot into the bootloader
  (MAV_CMD_PREFLIGHT_REBOOT_SHUTDOWN), flash an `.apj` with the ArduPilot
  bootloader protocol over USB, verify the CRC, reconnect and compare
  parameters with the backup (major upgrades can rename or reset some).
- Safety: refuse an `.apj` whose board ID doesn't match the board, refuse
  while armed, warn about release notes between versions, and explain DFU
  recovery if an upload is interrupted. Variant builds matter (e.g. the
  KakuteH7 "-bdshot" firmware for bidirectional DShot).

Done: Firmware screen and `ardutune firmware`. Bootloader protocol (sync,
identify, erase, program, CRC verify, reboot) tested against a simulated
bootloader, including the real KakuteH7 4.7.2 image; refuses wrong board,
oversize images, external-flash images and armed vehicles before erasing.
Flashed on real hardware: KakuteH7-bdshot from 4.6.3 to 4.7.2, parameters
converted by the firmware and compared. Not yet: external flash, DFU, heli/other
vehicle types.

### Serial ports

A page that shows what each of the flight controller's serial ports does
and lets it be changed safely, instead of editing `SERIALn_*` by hand.

- One row per port: SERIALn, the board's pad or connector name where known
  (UART mapping per board), protocol (`SERIALn_PROTOCOL` by name: GPS, RC
  input, MAVLink, ESC telemetry, MSP/DisplayPort, CRSF/ELRS…), baud rate and
  options (`SERIALn_OPTIONS`: inverted, half duplex, swap TX/RX), and what
  is live on it (GPS detected, receiver signal, telemetry).
- Common setups as one action: GPS, CRSF/ELRS receiver (with RC_OPTIONS and
  RSSI_TYPE), ESC telemetry, DJI/HDZero OSD, a telemetry radio; each sets
  protocol, baud and options together.
- Checks: two ports with the same single-use protocol, a protocol on a port
  that can't do it (e.g. the USB port), RC input set on a port and on the
  RC pad, settings that need a reboot.
- Same review / backup / verify / reboot path as other writes.

Done: Serial ports page (Configuration).
- Each port shows its protocol, baud and options, plus its UART name and live
  traffic. Both come from ArduPilot's `@SYS/uarts.txt` over MAVFTP. It also
  shows the GPS fix and receiver signal on their ports.
- One-step setups: GPS, ExpressLRS or Crossfire receiver (with RSSI_TYPE and
  RC_OPTIONS), digital video OSD (OSD_TYPE), ESC telemetry, telemetry radio,
  MAVLink 115200, and off. A custom protocol, baud and wiring are possible
  too.
- Checks: a GPS that's on with no port for it, RC input or OSD on two ports,
  nothing arriving from the GPS or receiver, and data arriving on a port
  that's off.
- The GPS page's "not detected" problem links here.

Not yet: pad and connector names per board (only the UART name), SBUS
setups, a CLI view.

### RC channels and switches

A page with every RC channel live and what it does, and a way to put
functions on switches.

- Live bars for channels 1-16 with their range (`RCn_MIN/MAX/TRIM`), what
  each does: sticks (`RCMAP_*`), flight mode channel and the current mode
  per position (`FLTMODE_CH`, `FLTMODE1-6`), and switch functions
  (`RCn_OPTION` by name: arm/disarm, GPS disable, RTL, AutoTune, motor
  emergency stop, camera…) with the switch position now.
- Assign a function: pick it from a searchable list, flip the switch you
  want, ArduTune finds the channel (as the GPS off switch already does),
  refuses sticks, the mode channel and channels in use, and explains
  two- vs three-position behaviour. Flight modes per switch position too.
- Radio calibration (min, max, trim per channel) and reversing, with the
  failsafe value checked against the lowest throttle.

Done: RC channels screen (live bars, roles, switch positions, flight modes
per position, assign by flipping or picking a channel, remove, reverse,
radio calibration). Then: sticks as animated gimbals, switches and knobs
apart, what each function does per switch position, two functions on one
3-position switch (transmitter mix recipe plus a live check), knobs for
transmitter tuning (`TUNE`, `TUNE_MIN/MAX`) and mount axes, channels that
haven't moved hidden. Not yet: a CLI view.

Revisit: the page works but is still too complicated. Simplify it: fewer
buttons and dialogs (one "set up a control" flow that starts from flipping or
turning the control and offers switch, 3-position or knob uses from what it
saw), less text, and the advanced parts (reversing, calibration, transmitter
tuning) out of the main view.

Simplified (2026-12-28): "Set up a switch or knob" is the only button. Move the
control and ArduTune offers a function (2 or 3 positions, with two functions
on a 3-position switch behind a link) or a knob's uses. The same dialog
changes or removes a function; changing one used to be refused. Stick values,
reversing and calibration are folded away at the bottom, and calibration is
offered at the top while the radio has never been calibrated.

**Stick preview: how the drone will react.** Like the model in Betaflight's
Receiver tab: move the sticks on the real transmitter and a drone on screen
moves the way ArduPilot would fly it, so wrong directions are found on the
bench, not at take-off. The case that matters most is pitch: ArduPilot takes
a low pitch channel as nose down, while most FPV transmitters send a high
one for stick forward, so pushing forward tips the drone back until
`RC2_REVERSED` (the channel in `RCMAP_PITCH`) is set.

- The drone is seen from behind, as the pilot stands: forward stick, nose
  down. Beside it, in words, what it does: "nose down, flies forward".
- Computed from the live RC input the way ArduPilot reads it: `RCMAP_*`,
  min, max, trim, dead zone, `RCn_REVERSED`. Lean angle up to the angle
  limit in Stabilize and AltHold, yaw as a turn rate, throttle as climb or
  a thrust bar; in Acro, roll and pitch turn at the acro rates with expo.
- Nothing spins and nothing is armed: it needs only the receiver bound and
  powered (on many boards the receiver runs only from the battery, so
  propellers off). Refuse while armed.
- A guided check asks for one movement at a time (roll right, pitch
  forward, yaw right, throttle up) and what the drone on screen did.
  ArduTune compares it with the channel that moved: no movement, a wrong
  channel (`RCMAP_*` or the transmitter's channel order), or a wrong
  direction, with the fix.
- "Reverse" goes through the usual review and says to fix direction in one
  place only: here or on the transmitter, never both.
- The result joins the setup overview ("Stick directions checked") and is
  asked again after a radio calibration or a change of `RCMAP_*` or
  `RCn_REVERSED`.
- It shows what ArduPilot is asked to do. That the motors answer correctly
  is the motor test's job, and the board's orientation shows on the live
  attitude, so the page links to both.
- Desktop and web. The same drone model serves the live attitude on the
  setup page.

Built (2026-12-24): `core::sticks` works out the reaction and checks the
movements; the Radio page shows the drone and the guided check, with edits
waiting in the save bar already taken into account. The setup overview says
whether the directions were checked, remembered per drone on this computer.
The user confirmed it works with a real transmitter (2026-12-28).

### Basic vehicle configuration

Frame and the few settings every build needs, on one page; it could join
the Initial tune page ("New build"), which already asks for prop size and
battery.

- Frame class and type (`FRAME_CLASS`, `FRAME_TYPE`) with a diagram of the
  motor order and directions for each choice, props in vs props out (the
  reversed layouts), then a motor test to confirm.
- ESC protocol (`MOT_PWM_TYPE`), bidirectional DShot (`SERVO_BLH_BDMASK`),
  motor poles, spin arm/min, board orientation (`AHRS_ORIENTATION`).
- Battery: monitor type, cell count and chemistry, capacity; then the
  initial tune values and failsafes from the same inputs.
- Shows which changes need a reboot, and links to the setup guide steps it
  satisfies.

Done: Frame and hardware page (Initial setup).
- Frame and layout, with a diagram of the chosen quad layout.
- ESC protocol and firmware, bidirectional DShot on the motor outputs,
  motor poles, spin armed/minimum.
- Board orientation, battery monitor and capacity. Battery voltages stay on
  Initial tune.
- Advice under each setting and a reboot mark on staged changes that need
  one; everything is written at once.
- Checks: frame not set, Y4 on a quad, motors without an output,
  bidirectional DShot without DShot or not on every motor, ESC firmware
  unset, spin armed not below spin minimum, no battery monitor or capacity.

While building it, frame type numbers were found wrong in the motor test:
ArduPilot has 12 BetaFlight X, 13 DJI X, 14 clockwise X, 18 BetaFlight X
reversed and 19 Y4. Now fixed, and a quad on Y4 is flagged.

### GPS configuration and status

A page for the GPS: what it sees now, whether it can be trusted, and its
setup.

- Live status per GPS: fix type, satellites, HDOP/accuracy, position,
  altitude, speed and course, and how long since power-up the fix took;
  the EKF's view next to it (using GPS or not, innovation ratios, "GPS
  Glitch" messages), so a bad GPS shows before arming.
- Trust: the spoofing check from the pre-arm page (moving while still), a
  position far from the last known one, jumps in position or altitude,
  and jamming/spoofing state where the receiver reports it (u-blox M10).
  With the fixes already offered there: GPS off, or a GPS off switch.
- Setup: `GPS1_TYPE` (and a second GPS), the serial port and baud it is on,
  constellations (`GPS_GNSS_MODE`: GPS, Galileo, GLONASS, BeiDou), update
  rate, `GPS_HDOP_GOOD`, antenna offset (`GPS1_POS_*`), GPS for yaw where
  supported, and the compass in the GPS module (orientation, external).
- Checks: no GPS detected on the configured port, wrong baud, no fix after
  a few minutes outdoors, constellations that leave too few satellites.

Done: GPS page (Configuration). Each GPS live (fix, satellites, accuracy,
HDOP, position, speed, systems, rate, time to first fix) and the EKF's test
ratios. Checks:
- spoofing, with GPS off or a GPS switch offered;
- a position more than 50 km from where this drone's GPS was last trusted
  (remembered per drone in drones.json, with "the vehicle really is here");
- GPS not detected (no GPS serial port, or wiring);
- no fix after five minutes;
- one satellite system with few satellites;
- HDOP above GPS_HDOP_GOOD, poor accuracy;
- EKF glitch or rejection;
- GPS off, with a way to turn it back on.

Settings per GPS and general ones, for both 4.6+ and older parameter names.

Not yet:
- jamming/spoofing state from the receiver (u-blox M10);
- the compass in the GPS module;
- GPS for yaw;
- a CLI view.

### AutoTune

Done: AutoTune page (Tuning), following ArduPilot's AutoTune and QuikTune
documentation.
- The path: starting values (compared with Initial tune for the prop
  size), harmonic notch, QuikTune (optional), AutoTune, then checking the
  log.
- Checks before flying:
  - AltHold on the mode switch, and AutoTune on a switch (or as a mode),
    with flip-to-assign;
  - the notch is on;
  - battery voltage compensation and thrust curve are set;
  - spin minimum isn't too low;
  - 10 Hz rate filters for props of 13 inches and more;
  - the learned hover throttle isn't at the bottom of the range (a real
    crash: motors dropped to minimum during the twitches);
  - tuning logs are on, so the AutoTune flight can be checked.
- Readiness in the sidebar: a badge on AutoTune (ready, check, not ready),
  updated on connect and after every write.
- Settings by size:
  - AUTOTUNE_AGGR 0.1, or 0.075 for 13 inches and up (ArduTune's own
    suggestion; the docs give 0.05-0.1);
  - all axes, with one axis per flight suggested for large copters.
- QuikTune: built in (QUIK_* parameters), the script, scripting off, or not
  supported, with setup and a switch.
- A field checklist using the vehicle's own channels: start, pause, test
  and save, discard, plus an optional test-gains switch (option 180).
- After the flight: which axes the open log saved, and the docs' optional
  changes (softer gains if too stiff, ATC_THR_MIX_MAX 0.9 on large props).

### Logging: tuning logs and normal logs

Done: a switch on the Logs on vehicle page, with the current mode as a
sidebar badge.
- Tuning logs: the LOG_BITMASK bits the analyses need (fast attitude, PID,
  control tuning, IMU, motor outputs) and gyro before and after the filters
  (INS_RAW_LOG_OPT 9 on 4.5+, the batch sampler before that), the same
  changes the setup guide and log readiness recommend.
- Normal logs: ArduCopter's default LOG_BITMASK (176126) and high-rate
  gyro logging off.
- Switching goes through the usual review; AutoTune asks for tuning logs.

Not possible: the SD card's size and free space. ArduPilot only uses them
internally (it deletes the oldest logs below LOG_FILE_MB_FREE) and sends
them to no ground station: STORAGE_INFORMATION is only forwarded for
MAVLink cameras.

Not yet:
- uploading the QuikTune script over MAVFTP;
- reading AUTOTUNE_AXES/AGGR results per axis from ATUN messages;
- yaw D tuning (4.4+ bit).

### OSD configuration

**Done** (first version): the OSD page (`core/src/osd.rs`, shared by the app
and the web app). Items with samples as wide as ArduPilot's own, dragged on a
preview of the goggles' grid; the pilot picks the goggles, kept per drone,
because some ignore OSDn_TXT_RES and use their own grid. Screens 1-4, starting
layouts (minimal, everyday, tuning), units, symbols, warning levels, the
screen switch, and checks: no port for the goggles, items HD never draws,
cell count missing, a shared channel, items outside the grid or overlapping.

Not tried with a real drone and goggles yet. Left: the parameter screens
(OSD5/6), copying a screen to another, moving a layout to another grid, the
preview in the chosen units, the analog offsets, a tool for the assistant.

### Live status

**Done** (first version): the readings in the header, the CPU load and the
latest message in the bottom bar, the Live status page (values with search
and pins, messages, every raw message), the attitude on Setup overview, the
web app and the assistant's `live_status`. The link gathers the newest of
each message from whatever reads it, so it also works while a task runs.
Left: sensor icons, link traffic and loop rate, explanations for more of
the messages.

A way to see what the vehicle reports right now, like Mission Planner's
Status tab and its quick view, for the bench and for checking a problem
before a flight. Today the app shows live values only on the page that
needs them (GPS, RC, battery, accelerometer, pre-arm).

- **Status bar, always visible while connected:** armed or not, flight
  mode, battery voltage and remaining, GPS fix and satellites, radio link
  (RSSI or link quality), EKF health, and a warning sign when the vehicle
  reports a problem. Each item opens the page that deals with it (GPS,
  Channels, Battery and failsafes, pre-arm check). In the header of the
  desktop app, compact on the web and on a phone.
- **Status page:** every value the vehicle streams, updating live, grouped
  by message and searchable, like Mission Planner's full list:
  - attitude (roll, pitch, yaw) and rates;
  - position, altitude, ground and vertical speed, heading, distance and
    direction home;
  - battery voltage, current, used mAh, remaining; cell voltage from the
    drone build;
  - GPS: fix, satellites, HDOP, accuracy; the second GPS;
  - EKF status flags and innovation ratios; vibration and clipping;
  - RC inputs and servo/motor outputs; ESC telemetry (RPM, temperature,
    current, voltage, errors) per motor;
  - system: CPU load, loop rate, board voltage, sensor health from
    SYS_STATUS, time since boot.
  Values show in the units of the language, with ArduPilot's field names
  available for reference.
- **Quick view:** pin a handful of values (like Mission Planner's Quick
  tab) shown large on the status page and remembered per drone, e.g.
  battery voltage, current, altitude and vibration while bench-testing.
- **Messages:** the vehicle's status texts (STATUSTEXT) as a running list
  with time and severity, warnings and errors highlighted, kept for the
  session. ArduTune explains the ones it knows (the pre-arm check already
  does this for PreArm messages).
- **Attitude indicator:** a small artificial horizon and heading, to check
  the board orientation and the level calibration at a glance.
- **How:**
  - Request the streams at a modest rate while the page or the bar is
    open (SET_MESSAGE_INTERVAL or SRx_* rates), and stop when it closes,
    so the link stays free for parameters and log downloads.
  - The link already reads HEARTBEAT, SYS_STATUS, GPS, RC, EKF and
    vibration for other pages: gather the latest of each message in one
    place in the link, and serve the bar, the page and the other pages
    from it.
  - The same in the web app over Web Serial; an MCP tool (`live_status`)
    so the AI assistant can read it too.
- **Not a ground station:** no map, mission planning or flight controls.
  The point is checking the vehicle on the bench and before a flight.

## UI overhaul, part 1: drone profile and guided first setup

Today every page asks for the build on its own: Initial tune and AutoTune
each have a prop size field, the battery is guessed from MOT_BAT_VOLT_MAX/MIN,
and nothing asks for the blade count, although it decides which notch
harmonics matter. `drones.json` only keeps the name, board, ID, last seen and
last GPS position. Part 1 gives each drone a profile that every page reads,
and a guided first setup. Navigation regrouping, the RC page simplification
and log comparison stay separate steps after it (sections above and below).

### Drone profile

One per drone, keyed by the flight controller's chip ID, in `drones.json`
on the desktop and in browser storage in the web app (this is part of web
step 3). Shared in core (`core::profile`) so desktop, web, CLI and the MCP
server read the same thing.

- Name (as now).
- Frame class and type: the flight controller is the truth. The profile
  shows and edits FRAME_CLASS/FRAME_TYPE, written through the usual review,
  and only remembers them for logs and offline use.
- Frame size (motor-to-motor, mm) and take-off weight (g, optional; see
  below).
- Props: diameter (inches) and blade count (2, 3, 4+).
- Motors: KV.
- ESC firmware: BLHeli_S/Bluejay, BLHeli_32, AM32 or other.
- Battery: cells, chemistry, capacity (mAh).

Take-off weight is hard to know for a new build, so the field is optional
and comes with help:
- Best: weigh it ready to fly (battery, GPS, camera, everything that flies)
  on a kitchen or luggage scale. The form says so first.
- Before it's assembled: a small calculator that adds the parts (frame,
  motors × count, props × count, ESC, flight controller, receiver, GPS,
  camera or payload, battery, wiring and straps), each with a typical
  value for the frame size to start from, and the total goes into the
  field.
- Left empty, nothing breaks: the power check then uses the learned hover
  throttle from the first flights (MOT_THST_HOVER, CTUN), which is what
  matters in the air anyway. The weight only adds a warning before the
  first flight.

Filling it in:
- Seeded on first connect from what the vehicle already says: cells and
  chemistry from MOT_BAT_VOLT_MAX/MIN, capacity from BATT_CAPACITY, ESC
  firmware from SERVO_DSHOT_ESC. Props, blades, KV, size and weight are
  asked.
- Edits that map to parameters propose them through the review: cells and
  chemistry to the battery voltages, capacity to BATT_CAPACITY and the
  capacity failsafes, ESC firmware to the DShot and telemetry settings.
- A parameter that no longer matches the profile (BATT_CAPACITY after a
  pack change) shows as a mismatch with a fix, not a silent overwrite.
- Profile changes are dated, so flight history can say "props changed to
  15 x 2-blade" between two flights.
- A flight controller moved to another frame, or a frame given a new one:
  "Move profile to this flight controller" on first connect of an unknown ID.
  Boards without a chip ID fall back to the name.

### Who reads it

- Initial tune: no inputs of its own; prop size and battery from the
  profile, with an "Edit build" link.
- AutoTune: prop size from the profile; its field goes.
- Notch and filters: the blade count sets the harmonics. 2-blade props
  put strong noise at twice the motor frequency, 3-blade at three times,
  so the starting INS_HNTCH_HMNCS includes them, and the noise page names
  those peaks. KV × battery voltage gives a first notch frequency before
  any log, replaced by the first hover log.
- Power check: before the first flight, weight, props, KV and cells give a
  rough expected hover throttle (only when the weight is known); after it,
  the learned hover throttle decides. Warns when a drone hovers near the bottom of the range (the
  Matek quad at 0.125) or near the top.
- Battery and failsafes: capacity for BATT_CAPACITY and BATT_LOW_MAH /
  BATT_CRT_MAH; cells and chemistry for the voltages.
- ESC: the right configurator (the ESC configurator website for BLHeli_S,
  Bluejay and AM32; BLHeliSuite32 for BLHeli_32), SERVO_DSHOT_ESC and
  bidirectional DShot.
- MCP: a `drone_profile` tool, so the assistant knows the build without
  asking.

### Guided first setup

A wizard on first connect of an unknown flight controller, and from a "Set
up" button on the drone card to resume or redo it. One step per screen with
Next and Back; a step can be skipped (it stays to do); progress is kept per
drone. The same order is the Initial setup section of the sidebar, so there
is one sequence to learn. Principles: one page per step, at most one reboot
per step, every write through the review.

0. Setup overview (the Setup guide today): progress on the steps below.
1. Firmware: version check and update to stable, with a backup first
   (desktop only). First, because an update can rename or reset
   parameters (4.7 renamed about 150), so the rest is set once, on the
   final firmware.
2. Drone build: writes nothing; every later step reads it.
3. Frame and hardware: frame class and type, board orientation, ESC
   protocol and bidirectional DShot, serial ports (GPS, telemetry, ESC
   telemetry). All need a reboot, so one reboot ends the step. Before the
   motor test (layout and protocol) and the sensors (the GPS and compass
   are only found once their ports are set). Serial ports is its own page
   right after it, sharing that reboot.
4. Motor test (props off): order and direction, with fixes, before
   anything is calibrated around a wiring mistake.
5. Radio: calibration, flight modes (Stabilize, AltHold, Loiter), arming.
   Before the failsafes. The AutoTune switch waits for the Tuning section.
6. Accelerometer (new page): ArduPilot's six-position calibration, then
   level. Board orientation must be final.
7. Compass and GPS: compass calibration with everything mounted (battery
   in place: current and magnets near the compass shift it), then the GPS
   fix check. One page, from today's two.
8. Battery and failsafes (new page): monitor and its calibration, capacity,
   low and critical levels from the build, radio and battery failsafe
   actions; from the checks the setup guide has today.
9. Initial tune from the build: filters with blade-aware notch harmonics,
   thrust curve, acceleration limits. Last before flying, once frame and
   build are final.
10. Pre-arm check, tuning logs on, then "Ready for the first hover" with the
    first-flight checklist (hover in AltHold, download the log, then
    filters, then AutoTune).

Configuration then keeps what is returned to later: Parameters, Backups,
and the advanced parts of serial ports, RC and GPS.

### Navigation in part 1

Only what the profile needs: a drone card at the top of the sidebar (name,
connection, setup progress, "Edit build"), and the duplicate prop and
battery inputs removed from Initial tune and AutoTune.

### Order of work

1. Done: `core::profile` (the struct, seeding from parameters, the
   parameter changes it implies, which double as the mismatch check,
   validation), stored per drone in `drones.json`, the `drone_profile` and
   `save_drone_profile` commands, the "profile" change source, and
   `drone_profile` for MCP.
2. Done: the Drone build page (with the take-off weight calculator and a
   card for parameters that don't match the build), the drone card in the
   sidebar, and Initial tune and AutoTune reading the build instead of
   their own fields. The web app keeps builds in browser storage, by flight
   controller ID.
3. Done: the readers. Initial tune starts the harmonic notch while it's
   still at ArduPilot's defaults: turned on first if off; ESC tracking
   (REF 1) with RPM telemetry, else throttle (REF the hover throttle);
   HMNCS from the blade count (1st plus the blade-pass harmonic: 2nd for
   two blades, 3rd for three, 4th for four); FREQ from KV × pack voltage ×
   √hover throttle (70% of it as the floor with ESC tracking), BW half of
   it. A power check on Drone build: static thrust from prop, KV and
   battery (Ct 0.1, 80% of no-load speed), thrust to weight, then the
   learned hover throttle once it has flown. Capacity failsafes are on
   Battery and failsafes; Frame and hardware names the ESC tool for the
   build's ESC firmware. The Noise page names the blade-pass frequency
   from the build of the vehicle that flew the log.
4. Done in the sidebar: Initial setup in the order above, with
   placeholders for the two new pages.
5. Done: Accelerometer page. ArduPilot's six-position calibration
   (MAV_CMD_PREFLIGHT_CALIBRATION param 5 = 1; the vehicle asks for each
   position with MAV_CMD_ACCELCAL_VEHICLE_POS and the page confirms it),
   level on its own (param 5 = 2), and the simple level-only calibration
   (param 5 = 4) for drones too big to turn over; parameters read again
   after each. Desktop only for now, like the compass calibration.
6. Done: Battery and failsafes page. A live reading (voltage, current,
   capacity used and remaining, from SYS_STATUS and BATTERY_STATUS), the
   pack from the drone build (else MOT_BAT_VOLT_MAX/MIN), the setup
   guide's monitor and failsafe checks with that pack, the capacity and
   capacity levels (ArduTune's suggestion: low with a quarter of the pack
   left, critical with 15%, only where the current is measured and the
   levels are off), and calibration of the voltage multiplier against a
   voltmeter and of the current scale against what the charger put back.
   Desktop and web.
7. Done: Compass and GPS on one page (the GPS waits while the compass
   calibrates, so it doesn't swallow the calibration's reports; on the web
   only the GPS part works for now); links to the GPS page lead there.
   Serial ports stays a page of its own, right after Frame and hardware
   (folding it in made that page too long).
8. Done: the guided setup. The Initial setup pages in order, plus naming
   the drone first and a "Ready for the first hover" screen last (tuning
   logs, the first flight, then Filters and AutoTune). Each step shows the
   page itself inside a frame: a strip of all steps (done, skipped, current;
   any can be opened), and Back, "Skip for now" and "Done, next step".
   Progress is kept per drone (browser storage in the app, by flight
   controller ID). It opens on its own when an unnamed flight controller
   connects for the first time, and from "Set up" on the drone card and
   the Setup overview, which resume at the first step not done. The web app
   leaves out the desktop-only steps. Writes say which parameters need a
   reboot; in the guided setup they're collected into one reboot at the end
   of the step, and "Reboot now" reconnects and reads the parameters again.
9. Web: profiles in browser storage. Started with step 2 (localStorage,
   per browser); backups and drone names follow with web step 3.
10. Done: dated build changes in Flight history (earlier builds kept with
    the drone; shown between flights dated by GPS). Accelerometer and
    compass calibration also work in the web app.

## UI overhaul, part 2: a configurator layout

Lay the app out the way the Betaflight and INAV configurators are: most
pilots who come to ArduPilot already know them. This is about the general
layout and habits, with ArduTune's own look, icons and wording; the guided
setup, the explanations and the review before writing stay.

Today there is a slim header (open log, file, language, connection), a
text sidebar with six sections, and every page scrolls with its own write
buttons, placed differently from page to page.

- **Header:** the connection in one place, top right on every page: port
  picker and one large Connect/Disconnect button, instead of a Connection
  page to go to first. Next to it the drone's name, battery, and a row of
  sensor icons (gyro, accelerometer, compass, barometer, GPS, receiver,
  SD card) lit when healthy, red when not; each opens its page. Network
  addresses and the drone's details stay on the Connection page.
- **Sidebar of tabs:** one icon and a short name per page, always in the
  same place, collapsing to icons only in a narrow window.
  - Not connected: connect help, Firmware, Logs, Backups.
  - Connected: the setup pages in setup order, then tuning, parameters and
    logs.
  - A mark on a tab that needs attention, as the badges do now.
- **Page body:** compact titled panels in two or three columns, so most
  pages fit a laptop window without scrolling. The long introductions
  shrink to one line with a help button that opens the full text.
- **Fixed bottom bar for saving:** the same on every page that changes
  something: how many changes wait, Discard, and **Save** or **Save and
  reboot** when a change needs one. It opens the usual review (what
  changes, backup, read-back). Edits are kept while moving between pages,
  and leaving or disconnecting with unsaved edits warns.
- **Bottom status bar:** link traffic, CPU load, loop rate, firmware and
  board, ArduTune's version. The live values come from "Live status"
  above, whose always-visible items go in this header and status bar.
- **Message log:** a strip under the header with the latest message from
  the vehicle or the app, opening to the full list.
- **Setup page:** the first tab when connected: the drone turning live with
  its attitude, calibration buttons, and the key readings beside it, along
  with today's setup overview and the guided setup.
- **One Logs tab (decided)** in place of Logs on vehicle, Flight history,
  Compare flights, Readiness, Noise, Filters, PID and Crash diagnosis:
  - It opens on one list of flights: those on this computer and, when
    connected, those still on the drone ("Download and open"), plus "Open a
    file". Ticking two offers to compare them.
  - An opened flight has its name on top, a way back to all flights, and
    the tabs Summary, Noise, Filters, Step response and Crash, with a mark
    on those with something to do. Summary gives one line per result and a
    short "Do next" list in order.
  - Suggestions go to the shared save bar. Without the drone they wait until
    it is connected.
  - PIDs stays a tab of its own, for editing the gains and filters, and
    links to the flight its step response comes from.
  - The open flight is remembered while moving between tabs. Trends over
    flights and the drone build changes, now on Flight history, need a place
    in the list.
- **Theme:** follows the system, as now (decided). A switch in the header
  offers System, Light and Dark, and the choice is remembered.
- **Explanations (decided):** behind a ? button next to the page title.
  Warnings and problems always show, and the guided setup keeps its text.
- **Order:**
  1. Done: a clickable mock-up, agreed on.
  2. Done: the frame.
     - Header with the port, Connect/Disconnect, the drone, theme and
       language; connecting works from any page and loads it.
     - Tabs with icons (names or icons only, remembered), one set without
       and one with a drone, marked when there is something to do.
     - One save bar for the edits of Frame and hardware, Radio (flight
       modes), GPS and Parameters. Edits stay until written, and over a lost
       link to the same drone; Disconnect asks first.
     - Explanations behind "?", and a status bar with the connection.
     - Left for Live status: battery, sensor icons, CPU load, link traffic
       and the message log.
  3. Done: the pages, one at a time, into panels and onto the shared save bar.
     - Done: Logs. One list (this computer and the drone's SD card), a
       flight with Summary, Noise, Filters, Step response and Crash,
       suggestions into the save bar, a warning when another drone flew it.
       Suggestions need the drone connected, since they are compared with
       its current values first.
     - Done: PIDs. Rate gains, angle control and limits per axis, gyro
       filters and stick feel, next to the step response and suggestions of
       the newest flight. A parameter has one waiting edit, shown on every
       page that has it.
     - Done: the setup pages. Their suggestions, ports and switches wait in
       the save bar like any edit, and later choices build on the waiting
       ones: a port freed there can take the receiver. A port or channel
       shows what it will do, with Undo. Saving reloads the page in view, and
       the guided setup moves on once nothing is unsaved. Written at once,
       after a review, because a measurement or a retest goes with them:
       motor test fixes, radio and battery calibration, the logging switch,
       backups.
  4. Done: the setup page with the live attitude, together with Live status.
  5. Bring it closer to the mock-up. The user likes the mock-up a lot and wants
     it followed closely; compared side by side on 2026-12-28 at 1280 x 900
     (https://claude.ai/artifact/VqBHikzfiqxim5vvCfckHF). Decisions made
     after it stay: the theme follows the system, the language choice, and the
     tabs added since (Live status, Initial tune, AI assistant).
     1. ✅ Shared look: panels with a tinted title bar, the mock-up's
        colours, 14 px gaps, a 184 px sidebar with short tab names, an edited
        field tinted with an accent border.
     2. ✅ Frame: sensor icons that open their page (red when the drone
        reports a problem, grey when there is none), battery icon, state and
        mode under the name; the message strip under the header (also what
        the app did), opening to all messages; link traffic and lost
        messages, CPU, loop rate, firmware and board at the bottom. Arming
        readiness and the EKF mark their tabs. The
        loop rate is the set one (SCHED_LOOP_RATE), not measured.
     3. ✅ Setup: three columns that fit the window. Attitude with motor
        numbers and the angles under it; Calibrate (Level asks first) and
        Now; Setup progress and Arming, which says what stops it. The step
        details open below with "All checks".
     4. ✅ Frame and hardware: three columns that fit the window, each
        setting on one line with a narrow field. What a setting is for shows
        with the page's "?" and on pointing at its name; the steps to
        configure the ESCs open with "Show the steps".
     5. ✅ Radio: how the drone reacts, the sticks, and the direction check
        with a Normal/Reversed choice per axis, side by side; switches, knobs
        and flight modes under them. A list stays open while live values
        change around it.
     6. ✅ PIDs: filters under the rate PIDs, one line each, and the step
        response of the drone's newest flight drawn at once, in the page's
        colours. A log opened by hand stays; another drone's log needs the
        button.
     7. ✅ Logs: a plain table of flights first, with what to do with it right
        under it; the logging switch and each drone's trends after it. Step
        response in the page's colours with the suggestion next to it.
     8. ✅ The pages the mock-up doesn't draw, in the same panels: Compass and
        GPS, Battery, Motors, Ports, AutoTune, Accelerometer. The readings are
        a "Now" panel instead of boxes, the GPS settings are always shown.
- **Do it before** the Android phone layout and Live status's own screens,
  so they are built once on the new frame.

## Revisit: log analysis UI, comparing logs

The log analysis pages (Readiness, Noise, Filters, PIDs) work on one open
log at a time. Revisit all of them so that two or more logs can be looked
at together. A comparison tells the app much more about the drone and how it
responds to changes than any single flight.

- Open several logs at once, usually flights of the same drone from Flight
  history (they're already grouped by drone and ordered by boot count). Mark
  one as the reference and compare the others with it.
- The parameter changes between the compared flights head the comparison
  (Flight history already works them out), so each difference in response
  sits next to what was changed.
- Side by side or overlaid:
  - noise spectra before and after a filter change, with the notch
    positions;
  - step responses before and after a PID or AutoTune change;
  - vibration levels;
  - hover throttle;
  - motor output balance.
- What changed, in words: "The filter change cut noise at 180 Hz by 12 dB
  but added 3 ms of delay", or "AutoTune raised roll D; overshoot went from
  18% to 6%".
- Learning from several flights:
  - how noise moves with throttle and battery voltage;
  - whether a recommendation actually helped;
  - which flight had the best response, as the one to go back to.
- A clearer way to switch, close and add logs. The sidebar's single
  open-log line becomes a small list of the compared logs.
- Keep it fast with several large logs: analyse in the background and cache
  per log (Flight history's summary cache is a start).

Done, first part: Compare flights (Tuning), in the desktop app, the CLI
(`ardutune compare a.bin b.bin …`) and for the AI assistant
(`compare_flights`).
- Pick flights from Flight history (also with a "compare" tick there) or any
  log file; choose the reference.
- For each flight against the reference: the tuning parameters changed,
  and what changed in words (noise before or after the filters,
  vibration, overshoot, delay and rise time per axis, an oscillation
  appearing or going, hover throttle, motor balance), tied to the
  parameter group that changed.
- Side by side: flight time, vibration, gyro noise, hover motor frequency,
  hover throttle, motor balance, overshoot and delay per axis.
- Overlays: gyro noise with each flight's notch, step responses per axis.
- Each flight is analysed once per file and cached.
- A flight's parameters are now the ones it flew with, in Flight history
  too: the values logged before take-off, not ones saved after it (an
  AutoTune flight had been credited with the gains it saved at the
  disarm).

Not yet: the analysis pages (Noise, Filters, PIDs) showing several logs,
the sidebar's list of compared logs, how noise moves with throttle and
voltage across flights, and which flight responded best.

## MCP server and a Claude extension

Put an MCP (Model Context Protocol) server in the desktop app, and package a
Claude extension that uses it. Claude, or any other AI assistant that speaks
MCP, can then help set up, tune and troubleshoot the drone through what
ArduTune already knows: the parameters and their docs, the checks, and the
log analyses.

- **Where it runs:** inside the desktop app, because the app owns the serial
  link and only one program can hold the port.
  - Either the app serves MCP over HTTP on localhost, with a per-session
    token;
  - or `ardutune mcp` (in the CLI) is a stdio server that forwards to the
    running app.
  - Without the app running, the CLI could still serve the offline parts:
    logs and parameter docs.
- **Tools (read):**
  - vehicle status and identity, parameters with their docs and defaults;
  - the setup guide, pre-arm explanation, GPS, serial ports, RC and frame
    and hardware views;
  - flight history and per-drone backups;
  - the vehicle's logs: list, download, analyse;
  - the analyses of a log: readiness, noise, filters, PIDs, crash
    diagnosis.
- **Tools (change):** the AI only proposes changes.
  - A proposal opens the app's usual review: the user sees each change and
    its reason, then confirms in the app, with backup and read-back as
    always.
  - Nothing is written, armed, spun or flashed from the AI side alone.
  - Motor test, compass calibration, reboot and firmware stay in-app
    actions the user starts.
- **Resources and prompts:**
  - ArduPilot parameter docs, the open log's summary, and the drone's
    history as resources;
  - prompts for common jobs: "Why won't it arm?", "Tune the filters from
    this log", "Prepare for AutoTune", "What changed between these
    flights?".
- **The extension:**
  - a Claude Desktop extension (MCP bundle) and a Claude Code plugin that
    install the connection to the app, with a short skill describing the
    tuning workflow and the safety rules;
  - plain MCP config instructions for other clients.
- **Safety and privacy:**
  - off by default, turned on in the app;
  - the app shows when an AI client is connected and what it asked for;
  - data stays on the computer except what the user's AI client sends to
    its own model;
  - a read-only mode.
- **Before building:** make the app's commands callable from one place, so
  the UI and MCP share them. The Tauri commands are already that layer.

Done:
- The MCP server lives in the desktop app (`crates/app/src/mcp.rs`). It uses
  Streamable HTTP on 127.0.0.1:47653 with a bearer token, rejects foreign
  Origins, and is off until turned on (stored in
  `Documents/ArduTune/mcp.json`).
- Tools call the app's own commands:
  - read: vehicle status, connect, parameters (filter, search, changed
    only), setup guide, pre-arm, GPS, RC, serial ports, frame and hardware,
    motor layout, AutoTune, initial tune;
  - logs: list and download (which opens the log), flight history, open a
    log, analyse it;
  - raw log data (`core::rawlog`), to check the analyses against the data:
    message types with fields and time spans; the rows of a type, filtered
    by field values (instance) and time, thinned to a row limit, or
    summarised as statistics; the parameters as recorded in the log;
  - changes: propose changes, propose ArduTune's own recommendation, last
    write result.
- Proposals open the app's review dialog. A connect or an opened log shows
  in the window too.
- The AI assistant page has the on/off switch, the token, the Claude Code
  command, a config for other clients and recent activity.

- Read-only mode (a switch on the AI assistant page): the propose tools
  are left out and refused.
- Prompts for common jobs (why won't it arm, tune the filters, prepare for
  AutoTune, compare flights, diagnose a crash) and resources (vehicle,
  drone build, flight history, open log, any parameter's docs).
- `ardutune mcp`: a stdio bridge to the app's server, for clients that
  only launch local servers.
- A Claude Code plugin (`packaging/claude-plugin`, with the repository as
  its marketplace) that asks for the token and adds a tuning skill; a
  Claude Desktop extension (`ArduTune.mcpb`, built by the release workflow
  from `packaging/claude-desktop/manifest.json` and the CLI for macOS and
  Windows).

## Localization: English and Ukrainian

**Done.** The graphical interface, desktop and web, speaks English and
Ukrainian. The CLI, the README and the store listings stay English.

- **Catalogs:** Fluent, keyed by id with arguments. `crates/core/locales/*.ftl`
  hold the core's messages (checks, advice, change reasons, findings, chart
  labels, backend errors); `crates/app/ui/locales/*.ftl` hold the interface.
- **How it runs:** `core::i18n` with `t!("id", name = value)`; the language is
  per thread (the app sets it for each command, the web app in its worker);
  `num()` gives a decimal comma in Ukrainian. `app.js` has a small Fluent
  reader with plurals.
- **Language choice:** from the system or browser at first start, switchable
  in the header and remembered.
- **Stays English:** ArduPilot names (flight modes, switch functions, frame
  types, parameter names and their bundled descriptions), the vehicle's own
  messages, the AI assistant's tool descriptions, exported parameter files.
  Axis, area and stick role names travel as English ids and are shown
  translated.
- **Glossary:** in the comment at the top of `crates/app/ui/locales/uk.ftl`
  (заармлено, аварійна дія, ESC, канали, тюнінг…).
- **Checks:** tests fail when a key is missing in either language or an
  interface key used in `app.js` has no message; a chart test checks its
  labels follow the language.

## Before publishing on GitHub: license

Done: GPL-3.0-or-later, like ArduPilot, Mission Planner and the Methodic
Configurator. It fits the bundled ArduPilot parameter metadata (GPLv3) as it
is. The project has LICENSE (GPLv3 text), `license` in `Cargo.toml`, a README
section, and THIRD-PARTY.md for the parameter metadata, the initial tune
formulas and the Rust dependencies (mostly MIT/Apache-2.0; serialport is
MPL-2.0; all are GPLv3-compatible).

## Installers for Windows, macOS and Linux

Installers for each desktop OS, built by Tauri's bundler. The bundle is
already on (`"targets": "all"` in `crates/app/tauri.conf.json`); there is no
CI or release workflow yet.

- Windows: an NSIS `.exe` installer and an `.msi`.
- macOS: a `.dmg` with a universal build (Apple Silicon and Intel).
- Linux: an `.AppImage` (Tauri's bundler) and a Flatpak only, no `.deb` or
  `.rpm`. Tauri doesn't build Flatpaks itself, so the Flatpak needs a
  `flatpak-builder` manifest that packages the release binary. It needs
  `--device=all` in finish-args to reach serial ports, and could go on
  Flathub later.
- GitHub Actions: a matrix build on windows-latest, macos-latest and
  ubuntu-latest (`tauri-apps/tauri-action`), triggered by a version tag. It
  attaches the installers to a GitHub release, with the CLI binary for each OS
  next to them.
- Signing:
  - macOS needs a Developer ID certificate and notarization, or Gatekeeper
    blocks the app. That needs an Apple Developer account.
  - Without a code-signing certificate, Windows SmartScreen warns on first
    run. Start unsigned and document the "Run anyway" step.
- Icons: generate the full set (`.icns`, `.ico`, sizes) from `icons/icon.png`
  with `tauri icon`.
- Serial access notes in the README: on Linux, add the user to the `dialout`
  (or `uucp`) group; Windows 10 and later and macOS need no driver for
  ArduPilot boards.
- CI (done): `.github/workflows/ci.yml` runs on every push to main and every
  pull request.
  - Formatting and clippy on Linux.
  - The tests on Linux, macOS and Windows, plus a syntax check of the UI
    scripts.
- Release workflow (`.github/workflows/release.yml`):
  - A version tag `vX.Y.Z` (checked against Cargo.toml) builds:
    - the NSIS `.exe` and the `.msi`;
    - the universal `.dmg`;
    - the AppImage (on ubuntu-22.04 for older glibc);
    - the Flatpak, built in the GNOME SDK container from
      `packaging/flatpak/`;
    - the CLI for each system.
  - It drafts a GitHub release with all of them. Running it by hand builds
    the same files as artifacts only.
  - Unsigned for now. Next: Apple notarization and Windows signing once
    there are certificates, then Flathub (needs vendored crate sources
    instead of network access during the build).
- Later: in-app update checks against GitHub releases (Tauri updater, which
  needs signed update files).

## Last step: static web app

After the features above, ship ArduTune as a static web app as well (no
backend), hosted on GitHub Pages, working fully offline and installable from
the browser (a PWA, like Betaflight's app). It's for distribution: nothing to
download or sign.

Feasible with limits (checked November 2026):
- Web Serial (USB) works in Chrome, Edge and Opera on the desktop, and in
  Firefox 151 and later; Android Chrome is rolling it out (148). No Safari or
  iOS.
- A web page can't open UDP or TCP sockets, so there are no Wi-Fi telemetry
  or SITL links without a WebSocket bridge.
- firmware.ardupilot.org sends no CORS headers, so the page can't fetch the
  firmware manifest or images.

The web version drops what the browser can't do rather than working around
it: no firmware update and no network links. It is USB only and points to
the desktop app for those. The desktop app and the CLI stay.

Steps:
1. Log analysis on the web: `core` compiled to WebAssembly (it only needs
   serde, rustfft and flate2), logs opened by file picker or drag and drop,
   analysis in a Web Worker, a service worker for offline use. The UI is
   unchanged: it already talks to the backend through named commands (as
   `dev/mock-tauri.js` shows), so a web build answers them from WebAssembly
   instead of Tauri.
   Done:
   - `crates/web` compiles the log analysis to WebAssembly. The views are
     shared with the desktop app in `core::views`.
   - `crates/web/www` holds the web stand-in for Tauri (`web-tauri.js`), a
     Web Worker, a service worker for offline use and a manifest for
     installing.
   - In the UI's web mode, the vehicle pages point to the desktop app.
   - `tools/build-web.sh` builds it, and the Web app workflow publishes it
     to GitHub Pages.
2. The vehicle over Web Serial: the `link` crate's blocking serial loop
   becomes async over a byte transport, with MAVLink parsing kept. This
   covers parameters, setup, RC, motors, compass, pre-arm, logs from the
   vehicle and MAVFTP. The app-side commands move too (vehicle, backups,
   history, drones).
   Done:
   - The link runs over a pluggable Transport; the native parts (serial
     ports, UDP/TCP, firmware downloads, simulated vehicle) sit behind a
     feature.
   - In the browser, the page reads Web Serial into a SharedArrayBuffer ring
     that the worker's transport waits on with `Atomics.wait`, so the
     desktop link's blocking code runs unchanged. Cross-origin isolation
     comes from the service worker's headers.
   - `crates/web/src/vehicle.rs` gives the desktop commands the same names
     and shapes. The parameter-based change sources are shared in
     `core::sources`.
   - Covered: connect, status, parameter list, prepare/apply, reboot, frame
     and hardware, AutoTune, initial tune, motor test, RC and switch
     detection, GPS, serial ports, pre-arm, setup guide.

   - Logs on the vehicle: list, download (saved to the browser's downloads
     and opened for analysis), erase all, delete (not the newest, which
     needs a reboot first).

   Not yet in the web version:
   - compass calibration;
   - backups and drone names (step 3);
   - unifying the desktop and web command layers into one shared session.

3. Storage in the browser: backups, drone names and flight history in
   IndexedDB or OPFS, or a folder the user picks once (File System Access, in
   Chrome) such as `Documents/ArduTune`.
4. Hide the unsupported features in the web build: firmware update and
   network connections.

## Android app

An Android app, for the field: analyse the flight just flown, and connect
to the drone over USB OTG from a phone or tablet. For now it is distributed
as an APK on GitHub releases, installed by hand ("install unknown apps");
Google Play can come later.

- **How:** Tauri 2 builds for Android (`tauri android init`, `tauri android
  build`), so the same UI and Rust core run in a WebView, as on the desktop.
- **First release, log analysis:** open a log from the phone's storage (the
  system file picker), readiness, noise, filters, PIDs, crash diagnosis,
  Compare flights and flight history on downloaded logs. This needs no
  vehicle link and is the same code as the desktop app.
- **Then the vehicle over USB OTG:** Android apps can't open serial ports
  directly (no `/dev/tty*` access), so the link needs the Android USB host
  API: a small Tauri plugin in Kotlin (the usb-serial-for-android library
  handles CDC-ACM, which ArduPilot boards use) that feeds the link's
  pluggable byte transport, the way the web app does over Web Serial. Ask
  for USB permission when the board is plugged in; open the app on attach.
- **Not on Android:** firmware flashing at first (the bootloader
  re-enumerates the USB device), the AI assistant server, and UDP/TCP links
  until there is a reason.
- **Layout:** the pages are built for a desktop window. The sidebar becomes a
  menu on a phone, and tables and the parameter list need a narrow layout;
  a tablet works first.
- **Storage:** logs, backups, drone builds and flight history in the app's
  own storage, with share/export to get files out (Documents isn't writable
  the same way).
- **Release build:** the release workflow adds an Android job: Java, the
  Android SDK and NDK, the Rust Android targets (arm64-v8a first, plus
  armeabi-v7a and x86_64 for older phones and emulators), and a signed
  release APK attached to the GitHub release next to the installers.
  - An APK must be signed even for sideloading. Use one release keystore,
    kept as a GitHub secret (base64) with its passwords: the same key for
    every release, or installed copies can't be updated.
  - The APK's version code comes from the version in Cargo.toml.
- **Alternative already there:** the web app works on Android Chrome for log
  analysis, and Web Serial on Android Chrome is rolling out (148), so the
  APK is mainly for a dependable USB link and offline use without a browser.
- **Order:**
  1. Tauri Android project and a signed APK in the release workflow, with
     log analysis only.
  2. Phone layout for the analysis pages.
  3. USB OTG link plugin, then the vehicle pages.

## Risks

- Bad advice from poor logs → readiness check + confidence on every finding.
- Firmware differences → per-version param/message mapping.
- Liability → recommendations only, never auto-apply, safety disclaimer.

## References

- https://ardupilot.org/copter/docs/common-webtools.html
- https://ardupilot.org/copter/docs/common-magfit.html
- https://discuss.ardupilot.org/t/ardupilot-pid-review-tool/109765
- https://docs.rs/ardupilot-binlog
- https://github.com/ArduPilot/MethodicConfigurator
- https://ardupilot.github.io/MethodicConfigurator/TUNING_GUIDE_ArduCopter.html
