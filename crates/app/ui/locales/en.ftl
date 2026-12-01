# ArduTune interface, English. Keys must match uk.ftl.
# Ids ending in -html may contain markup.

vehicle = Vehicle
open-page = Open { $page }

## Header
header-open-log = Open log…
header-no-vehicle = No vehicle
header-armed = ARMED
header-disarmed = disarmed
header-language = Language

## Sidebar
nav-section-initial-setup = Initial setup
nav-section-configuration = Configuration
nav-section-tuning = Tuning
nav-section-log-analysis = Log analysis
nav-section-troubleshoot = Troubleshoot
nav-section-assistant = Assistant
nav-setup = Setup overview
nav-firmware = Firmware
nav-build = Drone build
nav-config = Frame and hardware
nav-ports = Serial ports
nav-motors = Motor test
nav-rc = Radio
nav-accel = Accelerometer
nav-compass = Compass and GPS
nav-battery = Battery and failsafes
nav-tune = Initial tune
nav-prearm = Pre-arm check
nav-allparams = Parameters
nav-params = Backups
nav-vlogs = Logs on vehicle
nav-history = Flight history
nav-compare = Compare flights
nav-autotune = AutoTune
nav-overview = Readiness
nav-noise = Noise
nav-filters = Filters
nav-pid = PIDs
nav-diagnose = Crash diagnosis
nav-assistant = AI assistant
nav-needs-desktop = Needs the desktop app for now
nav-needs-log = Open a flight log first
nav-connect = Connect
nav-connect-title = Connect to a vehicle
navlog-open-another = Open another
navlog-close = Close
navlog-open-one = open one
navlog-none-html = No log open: { $open } or pick one from { $history }
navdrone-no-build = Build not described yet
navdrone-edit-build = Edit build
navdrone-to-fill = { $n } to fill in

## Welcome
welcome-title = Diagnose and tune your multicopter
welcome-lead = Open a DataFlash log from a test flight. ArduTune checks whether it has the data needed for tuning, explains crashes, analyses gyro noise and recommends filter and PID changes it can write straight to the vehicle.
welcome-open-log = Open a flight log
welcome-open-log-hint-html = A <code>.bin</code> file from the SD card or a download.
welcome-connect = Connect to the vehicle
welcome-connect-web = Over USB, from Chrome, Edge or Opera: set up, check and write parameters.
welcome-connect-desktop = Over USB or telemetry: download logs, back up and write parameters.
welcome-sample = Try a sample flight
welcome-sample-hint = A synthetic log with hover and stick snaps, to explore the app.

## Not connected
not-connected = Connect to the vehicle to { $what }.
connect-ellipsis = Connect…
nc-starting-values = calculate its starting values
nc-accel = calibrate its accelerometers
nc-compass-gps = calibrate its compass and see its GPS
nc-compass = calibrate its compass
nc-setup = check its setup
nc-prearm = check why it won't arm
nc-build = describe its build
nc-logs = download its logs
nc-autotune = prepare its AutoTune
nc-params = see and change its parameters
nc-firmware = see and update its firmware
nc-gps = see its GPS
nc-config = see its configuration
nc-rc = see its radio channels
nc-ports = see its serial ports
nc-battery = set up its battery and failsafes
nc-motors = test its motors

## Connection
conn-title = Connect to the vehicle
conn-lead-desktop = Over USB, a telemetry radio or the network. ArduTune reads all parameters on connect and never writes without showing you the changes first.
conn-lead-web = Over USB, straight from the browser. ArduTune reads all parameters on connect and never writes without showing you the changes first.
conn-no-web-serial-html = <b>This browser can't open USB ports.</b> Use Chrome, Edge or Opera on a computer (or Firefox 151 and later). Phones and Safari can't.
conn-usb-web-hint = Plug the flight controller in, click Connect and choose it in the list the browser shows (often "STM32" or the board's name). Close other programs using it first: Mission Planner, QGroundControl, the desktop app.
conn-web-limits-html = Telemetry radios over the network, firmware updates and backups need the { $desktop } for now.
conn-desktop-app = desktop app
conn-connect = Connect
conn-connecting = Connecting…
conn-rescan = Rescan
conn-port = Port
conn-looking-for-ports = Looking for serial ports…
conn-automatic = Automatic
conn-automatic-hint = the USB port that looks like a flight controller
conn-flight-controller-chip = flight controller
conn-address-formats-html = Address formats: <code>serial:&lt;port&gt;:&lt;baud&gt;</code>, <code>udpin:0.0.0.0:14550</code>, <code>tcpout:&lt;host&gt;:&lt;port&gt;</code>.
conn-connected-over-html = Connected over { $address }.
conn-type = Type
conn-not-ardupilot = not ArduPilot
conn-flight-controller = Flight controller
conn-unknown-board = unknown board
conn-system-id = System ID
conn-state = State
conn-armed = armed
conn-disarmed = disarmed
conn-parameters = Parameters
conn-armed-no-writes = The vehicle is armed. Parameters can only be written while disarmed.
conn-refresh = Refresh state
conn-reboot = Reboot
conn-disconnect = Disconnect

## Guided setup
wizard-step-name = Name
wizard-step-finish = First hover

## Common
cancel = Cancel
close = Close
later = Later
back = Back
optional = optional
unset = unset
read-again = Read again
reading-vehicle = Reading the vehicle…
connect-first = Connect to the drone first.
suggested-changes = Suggested changes
write-to-vehicle = Write to vehicle…
rebooting = Rebooting…
rebooting-reconnecting = Rebooting, then reconnecting…
rebooted-reconnected = Rebooted and reconnected: the changes are in effect.
rebooting-reconnect-later = The flight controller is rebooting. Reconnect in a few seconds.
status-pass = pass
status-warn = warn
status-fail = fail
status-info = info
col-parameter = Parameter
col-current = Current
col-on-vehicle = On vehicle
col-proposed = Proposed
col-why = Why
unit-g = g
unit-kg = kg
unit-mm = mm
unit-inches = inches
unit-mah = mAh
unit-v = V
unit-a = A
chem-lipo = LiPo (4.2 V full)
chem-lipo-hv = LiPo HV (4.35 V full)
chem-liion = Li-ion (4.1 V full)
esc-other = Other / not sure

## Write dialog
modal-title-write = Write { $what }
modal-title-restore = Restore { $what }
modal-connect-first = Connect to the vehicle first: the changes are checked against its current parameters before anything is written.
modal-comparing = Comparing with the vehicle's parameters…
modal-armed = The vehicle is armed. Disarm it to write parameters.
modal-other-vehicle = Another vehicle's backup.
modal-select-all = Select all
modal-nothing-to-change = Nothing to change: the vehicle already has these values.
modal-already-match = { $n ->
    [one] { $n } value already matches.
    *[other] { $n } values already match.
    }
modal-already-set = Already set: { $names }
modal-skipped = { $n ->
    [one] Left out { $n } value the firmware manages itself (statistics, versions, sensor IDs).
    *[other] Left out { $n } values the firmware manages itself (statistics, versions, sensor IDs).
    }
modal-unknown = The vehicle has no parameter { $names }; skipped.
modal-write-n = { $n ->
    [one] Write { $n } parameter
    *[other] Write { $n } parameters
    }
modal-backup-and-write = Back up and write
modal-backup-advice-big-html = <b>A backup is recommended</b> for a change this size: Back up and write saves every parameter first, so you can undo it from Backups.
modal-backup-advice = Back up and write saves every parameter first, so you can undo it from Backups. Worth doing before bigger changes; a backup from Backups works too.
modal-web-no-backup = The web version can't make backups yet: use the desktop app or your ground station to save the parameters first if you want to be able to undo this.
modal-backing-up-writing = Backing up, writing and verifying…
modal-writing = Writing and verifying…
modal-backup-saved-html = Previous parameters saved to { $path }.
modal-failed = failed
modal-ok = ok
modal-written-html = <b>{ $ok } of { $total }</b> written and verified.
modal-effect-now = They take effect now.
modal-n-of-them = { $n } of them
modal-effect-after-reboot = { $n ->
    [one] { $which } takes effect after a reboot.
    *[other] { $which } take effect after a reboot.
    }
modal-reboot-now = Reboot now
modal-reboot-end-of-step = Reboot at the end of this step

## Setup overview
setup-lead = Your vehicle's setup checked step by step, from frame to logging, against its live parameters and status. Fix the steps in order; you review every change before it is written, and each value is verified.
setup-guided = Guided setup.
setup-guided-text = Step through the setup pages in order, from firmware to the first hover; progress is kept for this drone.
setup-check = Check the setup
setup-check-again = Check again
setup-status-pass = OK
setup-status-warn = check
setup-status-fail = fix
setup-status-info = not checked
setup-count-fix = To fix
setup-count-check = To check
setup-count-ok = OK
setup-step-settings = { $step } settings

## Guided setup
wizard-start = Start guided setup
wizard-again = Guided setup again
wizard-continue = Continue guided setup ({ $done } of { $n } done)
wizard-short-start = Set up
wizard-short-again = Set up again
wizard-short-progress = Setup { $done }/{ $n }
wizard-step-of = Guided setup · step { $i } of { $n }
wizard-leave = Leave guided setup
wizard-skip = Skip for now
wizard-next = Done, next step
wizard-finish = Finish
wizard-reboot-next = Reboot, then next step
wizard-name-needed = Give the drone a name, or skip this step.
wizard-finished = Guided setup finished. It's on the Setup overview if you want to go through it again.
wizard-name-title = Name this drone
wizard-name-lead = A name tells this drone's backups, logs and flights apart from your other drones'. It's kept on this computer, by the flight controller's ID.
wizard-name-label = Name
wizard-name-placeholder = 15-inch long range
wizard-tuning-logs-chip = tuning logs
wizard-tuning-logs-on = The first flights will be logged for the analyses.
wizard-switch-logs = Switch to tuning logs for the first flights.
wizard-switch-logs-why = The noise and filter analysis needs the high-rate gyro data they record.
wizard-switch-logs-button = Switch to tuning logs…
logging-title-tuning = tuning logs
wizard-finish-title = Ready for the first hover
wizard-finish-lead = The drone is set up. The first flight is a short hover that tells ArduTune how it actually behaves: its noise, its hover throttle and how it responds.
wizard-first-flight = The first flight
wizard-flight-1 = Props on, each the right way round for its motor (the motor test showed the directions). A full battery.
wizard-flight-2 = A calm day and an open space. Arm in Stabilize or AltHold, take off to 2-3 m.
wizard-flight-3 = Hover hands-off for 30-60 s in AltHold, then a few gentle stick moves on each axis.
wizard-flight-4-html = Land, disarm, and download the log on { $logs }.
wizard-flight-5-html = Open it: { $readiness } first, then { $filters } sets the notch filter from the measured noise. After that, { $autotune }.

## Drone build
build-lead = What this drone is made of, entered once: Initial tune, AutoTune, the notch filter and the battery settings read it from here.
build-card = Build
build-frame = Frame size
build-frame-hint = motor to motor, diagonally
build-props = Props
build-blades-n = { $n ->
    [one] { $n } blade
    *[other] { $n } blades
    }
build-blades-blank = blades?
build-kv = Motor KV
build-esc = ESC firmware
build-esc-blank = not sure yet
build-battery = Battery
build-cells-blank = cells?
build-type-blank = type?
build-weight = Take-off weight
build-calculator = Calculator
build-weight-hint = Take-off weight is optional: weigh the drone ready to fly (battery, GPS, camera, everything that flies) on a kitchen or luggage scale, or add up its parts with the calculator. Without it, ArduTune judges the power from the hover throttle it learns on the first flights.
build-blades-hint = The blade count decides which motor noise harmonics the notch filter has to cover: two-blade props are loudest at twice the motor frequency, three-blade at three times.
build-to-fill = to fill in
build-save = Save build
build-saved = Build saved.
build-not-a-number = Enter numbers in the number fields.
build-layout-hint = Frame layout and motor order:
build-mismatch = The flight controller doesn't match this build
build-mismatch-hint = These settings follow from the build. Write them, or correct the build if it's wrong.
build-mismatch-title = settings from the build
weight-title = Weight calculator
weight-lead = Start values are typical for the prop size and battery; change them to the weights on your parts' spec sheets. Wiring, straps and screws add about 5%.
weight-frame = Frame (arms, plates, standoffs)
weight-motors = Motors ({ $n } ×)
weight-props = Props ({ $n } ×)
weight-escs = ESCs
weight-fc = Flight controller and receiver
weight-gps = GPS and compass
weight-payload = Camera, gimbal or payload
weight-battery = Battery
weight-use-total = Use this total
power-title = Power
power-thrust = Thrust
power-thrust-sub = about { $kg } kg per motor × { $n }, estimated
power-tw = Thrust to weight
power-hover-expected = hover around { $pct }% expected
power-hover = Hover throttle
power-hover-learned = learned in flight (MOT_THST_HOVER)
power-note = The thrust is estimated from the prop size, KV and battery (typical props, within about a third of a thrust stand's figure). Once the drone has flown, the hover throttle it learns decides.

## Battery and failsafes
battery-lead = The battery monitor and its calibration, the low and critical levels for the pack, and what the drone does on its own when the battery runs low or the radio link is lost.
battery-reading = Reading the battery…
battery-voltage = Voltage
battery-current = Current
battery-used = Used
battery-remaining = Remaining
battery-since-power-up = since power-up
battery-no-current-sensor = no current sensor
battery-from-build = from the drone build
battery-from-vehicle = read from MOT_BAT_VOLT_MAX/MIN
battery-enter-pack = Enter the pack in the drone build
battery-unknown-pack = ArduTune doesn't know the pack, so it can't suggest the failsafe levels.
battery-title-settings = battery and failsafe settings
battery-calibrate = Calibrate the sensors
battery-volts-hint = Measure the battery with a voltmeter while it's connected, and compare. A difference of more than 0.1 V is worth correcting: the failsafe levels depend on it.
battery-drone-reads = The drone reads
battery-voltmeter-shows = The voltmeter shows
battery-calibrate-button = Calibrate…
battery-current-hint = After a flight, before disconnecting, note how much the drone counted as used. Then charge the pack and note how much the charger put back. If they differ, the current scale is off and so is the remaining capacity.
battery-drone-counted = The drone counted
battery-charger-put-back = The charger put back
battery-card = Battery
battery-failsafes = Failsafes
battery-enter-voltmeter = Enter the voltmeter reading.
battery-enter-capacities = Enter both capacities.
battery-title-volts = voltage calibration
battery-title-current = current calibration

## Initial tune
tune-lead = Starting values for a new build from its prop size and battery: gyro and rate filters, acceleration limits, thrust curve and battery range. They are the values ArduPilot's initial tune parameters calculator gives, so the first hover and AutoTune start from somewhere sensible.
tune-reading-build = Reading the drone's build…
tune-from-build = From the drone build
tune-build-line = { $prop }-inch props, { $battery }.
tune-battery-vehicle = battery as set on the vehicle (4S LiPo if it isn't)
tune-calculate = Calculate
tune-calculating = Calculating…
tune-describe-first = Describe the build first.
tune-describe-why = The starting values follow from the prop size and battery.
tune-no-prop = Enter the prop size in the drone build first.
tune-looks-tuned = This vehicle looks tuned:
tune-looks-tuned-text = its roll or pitch rate gains differ from the defaults. These are starting values for a new build; writing them replaces filter and acceleration settings a tune may have chosen. Untick anything you want to keep.
tune-values-for = Starting values for { $prop }″ props, { $cells }S { $chem }
tune-already = The vehicle already has these values.
tune-after-hover = After the first hover
tune-title = initial tune for { $prop }″ props

## Accelerometer
recommended = recommended
accel-lead = Calibrating the accelerometers gives the flight controller a true sense of level and of gravity, so it holds attitude and height properly. ArduPilot asks for six positions; take the props off first, and keep the drone still in each position.
accel-calibration = Calibration
accel-unknown = unknown
accel-done = done
accel-not-yet = not yet
accel-level-offset = Level offset
accel-level-value = { $roll }° roll, { $pitch }° pitch
accel-pos-1 = Level
accel-pos-1-how = Flat on a level surface, the way it sits for take-off.
accel-pos-2 = On its left side
accel-pos-2-how = Roll it onto its left side, so the left arms point down and the frame stands upright.
accel-pos-3 = On its right side
accel-pos-3-how = Roll it onto its right side, so the right arms point down.
accel-pos-4 = Nose down
accel-pos-4-how = Stand it on its nose, pointing straight down.
accel-pos-5 = Nose up
accel-pos-5-how = Stand it on its tail, nose straight up.
accel-pos-6 = On its back
accel-pos-6-how = Upside down, flat on its back.
accel-position-n = Position { $n }
accel-measuring = Measuring…
accel-in-position = It's in position
accel-stop = Stop
accel-gyros = Calibrating the gyros: keep it still…
accel-calibrated = Calibrated.
accel-calibrated-text = The level position also set the level offset; level it again below only if it drifts in AltHold.
accel-again = Calibrate again
accel-failed = The calibration failed.
accel-failed-hint = Keep the drone still in each position and hold the positions square.
accel-try-again = Try again
accel-start = Start the calibration
accel-six = Six-position calibration
accel-six-hint = The flight controller asks for each position in turn. Square the drone up in each one (a box corner helps), wait until it's still, then confirm.
accel-level = Level
accel-level-hint = The six-position calibration levels the drone from its first position. Level it again on its own when it drifts in AltHold with the sticks centred and no wind: stand it on a surface that's level for the frame, then measure.
accel-level-now = Level it now
accel-too-big = Too big to turn over?
accel-too-big-large = On a drone this size, turning it over can be impractical.
accel-simple-hint = ArduPilot's simple calibration needs the drone level only. It corrects the offsets but not the scale, so it's less accurate: use it only when the six positions aren't possible.
accel-simple = Simple calibration
accel-calibrated-toast = Accelerometers calibrated.
accel-calibrating-still = Calibrating, keep it still…
accel-levelling-still = Levelling, keep it still…
accel-simple-done = Simple calibration done.
accel-level-saved = Level saved.
