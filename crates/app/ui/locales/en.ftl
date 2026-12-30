# ArduTune interface, English. Keys must match uk.ftl.
# Ids ending in -html may contain markup.

vehicle = Vehicle
open-page = Open { $page }

## Header
header-open-log = Open a file…
header-armed = ARMED
header-disarmed = Disarmed
header-language = Language

## Sidebar
nav-setup = Setup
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
nav-compare = Compare flights
nav-autotune = AutoTune
nav-overview = Summary
nav-noise = Noise
nav-filters = Filters
nav-pid = Step response
nav-diagnose = Crash
nav-assistant = AI assistant
nav-needs-desktop = Needs the desktop app for now
navlog-close = Close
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
nc-setup = check its setup
nc-prearm = check why it won't arm
nc-build = describe its build
nc-autotune = prepare its AutoTune
nc-params = see and change its parameters
nc-firmware = see and update its firmware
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
setup-lead = Check that the drone on screen moves the way the real one does: tilt it by hand. On a level surface both angles should be near zero. If it tilts the wrong way, fix the board orientation in Frame before calibrating.
setup-check = Check the setup
setup-check-again = Check again
setup-calibrate = Calibrate
setup-now = Now
setup-radio-link = Radio link
setup-progress = Setup progress
setup-of-done = of { $n } steps done
setup-more = and { $n } more
setup-all-checks = All checks
setup-hide-checks = Hide the checks
setup-open-prearm = Open pre-arm check
arming-yes = Ready to arm.
arming-no = It won't arm yet:
setup-status-pass = OK
setup-status-warn = check
setup-status-fail = fix
setup-status-info = not checked

## Guided setup
wizard-start = Start guided setup
wizard-again = Guided setup again
wizard-continue = Continue guided setup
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
wizard-finished = Guided setup finished. It's on the Setup page if you want to go through it again.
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
battery-calibrate-volts = Calibrate the voltage
battery-calibrate-current = Calibrate the current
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

## Frame and hardware, serial ports, compass and GPS, motor test
cfg-lead = The settings every build needs: frame and motor layout, ESC protocol and motors, how the flight controller is mounted, and the battery monitor. Change what doesn't match your build, then write it all at once.
cfg-reading = Reading the configuration…
cfg-layout = Layout
cfg-diagram-note = Seen from above. The numbers are motors, the arrows their direction.
cfg-diagram-test = Run the motor test after writing and rebooting.
cfg-quads-only = ArduTune draws quad layouts only: compare with the motor order diagram for this frame in the ArduPilot documentation, then run the motor test.
cfg-esc-title = ESC settings
cfg-esc-lead = AM32, Bluejay and BLHeli_32 ESCs have their own settings (direction, timing, startup power, RPM telemetry), set with their own tool through the flight controller.
cfg-esc-1 = ESC passthrough on, ESC protocol DShot, both saved; remove the propellers.
cfg-esc-2 = Connect the flight battery so the ESCs have power.
cfg-esc-3 = Disconnect ArduTune: only one program can use the USB port.
cfg-esc-4 = In the tool, choose the flight controller's port and connect:
cfg-tool-bluejay = esc-configurator.com, in Chrome (needs ArduPilot 4.5+)
cfg-tool-blheli32 = BLHeliSuite32, interface "BLHeli32/AM32 Bootloader (Betaflight/Cleanflight)"
cfg-esc-5 = Close the tool and reconnect ArduTune; run the motor test if you changed directions.
cfg-esc-safety = A board with a safety switch needs it pressed (or BRD_SAFETY_DEFLT = 0). Outputs on an IOMCU (the MAIN outputs of Pixhawk-style boards) can't pass through.
cfg-disconnect = Disconnect ArduTune
cfg-esc-show = Show the steps
cfg-esc-hide = Hide the steps
cfg-orientation = Orientation
cfg-board-note = None: the arrow points forward.
cfg-type = Type
cfg-battery = Battery monitor
cfg-battery-note-html = Low and critical levels and the calibration: { $link }.
cfg-your-esc-html = This drone has <b>{ $esc }</b> ESCs. Change their own settings with { $tool }, after disconnecting here.
cfg-set-esc-html = Set the ESC firmware on { $link } and ArduTune points to the right tool.
change = Change
show = show
hide = hide
fix-it = Fix it
try-again = Try again
vehicle-says = Vehicle says
vehicle-said = What the vehicle said
what-it-means = What it means:
unit-m = { $v } m
unit-hz = { $v } Hz
ports-lead = What each of the flight controller's serial ports does and what's arriving on it. Set a port up for a GPS, receiver, OSD, ESC telemetry or telemetry radio in one step. Changes take effect after a reboot.
ports-reading = Reading the serial ports…
ports-choose = Choose the port…
ports-change-n = Change { $port }…
ports-nothing = Nothing
ports-quiet = quiet
ports-list = Ports of this controller
ports-port = Port
ports-does = Does
ports-baud = Baud
ports-live = Live
ports-no-traffic = This firmware doesn't report port traffic or the hardware names (ArduPilot 4.1 and later do).
ports-wiring = The board's wiring diagram shows which pads belong to which SERIAL port.
ports-wiring-uart = The board's wiring diagram shows which pads belong to which SERIAL port (the UART name next to each port helps match them).
form-reboot = reboot
form-none-ticked = None ticked: the receiver's own default.
gps-listening = Listening to the GPS…
gps-turn-off = Turn the GPS off
gps-put-on-switch = Put GPS on a switch…
gps-really-here = The vehicle really is here
gps-off = GPS off
gps-off-short = off
gps-on-port = on { $port }
gps-satellites = Satellites
gps-accuracy = Accuracy
gps-accuracy-h = { $h } m across
gps-accuracy-hv = { $h } m across, { $v } m up and down
gps-position = Position
gps-speed-label = Speed
gps-speed = { $v } m/s
gps-speed-course = { $v } m/s towards { $course }°
gps-systems = Satellite systems
gps-rate = Update rate
gps-first-fix = First fix
gps-first-fix-value = { $s } s after power-up
gps-receiver = Receiver
gps-ekf-uses = uses GPS
gps-ekf-no-position = no GPS position
gps-glitch = GPS glitch
gps-ekf-view = EKF's view
gps-ekf-note = How far each sensor is from what the EKF expects. Above 1 (the line) it stops trusting that sensor.
gps-settings = Settings
gps-settings-reboot = Receiver type and satellite system changes apply after a reboot.
compass-gps-lead = Calibrate the compass with everything mounted (battery in place: current and magnets near the compass shift it), then check that the GPS has a good fix.
compass = Compass
compass-title = Compass calibration
compass-why = The flight controller calibrates every compass while you turn the vehicle through all directions. A good calibration gives a steady heading; a bad one causes "toilet-bowling" and fly-aways in GPS modes.
compass-how-1 = Go outdoors or at least away from steel: desks, cars, rebar floors, speakers, phones. Take off any metal watch.
compass-how-2 = USB power is enough. Fit everything that flies with the vehicle (battery, GPS mast, camera) in its flight position, so the calibration includes it.
compass-how-3 = Hold the vehicle and turn it slowly so each side points down in turn (nose, tail, left, right, top, bottom), then roll it through the in-between angles until the bar is full.
compass-start = Start calibration
compass-attempt = attempt { $n }
compass-fitness = fitness { $v } (lower is better; over 16 is rejected)
compass-offsets = offsets { $v }
compass-n = Compass { $n }
compass-keep-turning = Keep turning the vehicle slowly through every direction.
compass-waiting = Waiting for the flight controller…
compass-stopped = Calibration stopped.
compass-saved = Calibration saved.
compass-saved-next = Reboot the flight controller to use it, then check the heading in a ground station matches the vehicle's nose.
compass-not-autosaved = Every compass calibrated, but the result wasn't saved automatically.
compass-failed = The calibration failed and nothing was saved. Read the advice below, then try again.
compass-save = Save the calibration
cal-waiting = starting
cal-running = turn the vehicle
cal-success = calibrated
cal-failed = failed
cal-bad-orientation = orientation wrong
cal-bad-radius = field strength wrong
cal-bad-offsets = offsets too large
cal-bad-scaling = scaling wrong
cal-bad-fit = poor fit
spin-cw = clockwise ↻
spin-ccw = counter-clockwise ↺
motors-diagram-label = Expected motor layout, seen from above
motors-front = FRONT
motors-lead = Checks every motor is wired to the right output and spins the right way. ArduTune spins one motor at a time; you say which one turned and in which direction, and it works out the fix.
motors-reading = Reading the frame layout…
motors-remove-props = Remove all propellers.
motors-remove-props-why = The motors really spin. Connect the flight battery (ESCs need it) and keep clear of the motors.
motors-props-off = The propellers are off
motors-spin-title = Spin the motors one by one
motors-throttle = Throttle
motors-throttle-for = for { $s } s. Raise it if a motor only twitches.
motors-which-spun = Which motor spun?
motors-nothing-spun = Nothing spun
motors-direction = Direction?
motors-spinning = Spinning…
motors-spin = Spin { $letter }
motors-motor-on-output = motor { $motor } on output { $output }
motors-motor-no-output = motor { $motor }, no output
motors-test-letter = test { $letter }
motors-frame-type-title = frame type { $name }
motors-switch-to = Switch to { $name }…
motors-result = Result
motors-fix = fix
motors-reboot-then-test = Motor direction changes take effect after a reboot (click the drone at the top, then Reboot). Then test again.
motors-then-test = Then test again.
motors-reversed-note = The diagram shows FRAME_TYPE { $type } ({ $frame }). If your motors turn the other way (props in vs props out), the frame type must match, or ArduPilot steers yaw backwards and the vehicle spins on take-off.
motors-wrong-frame = Wrong frame type.
motors-quads-only = ArduTune knows the expected layout for quads only. Tests still go clockwise from the front: compare with the motor order diagram for your frame in the ArduPilot documentation.
motors-watch = Watch the motor bell from above; a strip of tape on it makes the direction easy to see.
motors-check = Check the results

## Radio, firmware, pre-arm check
rc-role-roll = Roll
rc-role-pitch = Pitch
rc-role-throttle = Throttle
rc-role-yaw = Yaw
rc-reversed = reversed
rc-reverse = Reverse
rc-unreverse = Un-reverse
rc-mode-n = Mode { $n }
rc-sticks = Sticks
rc-directions = Directions
rc-directions-note = Reverse a channel here or on the transmitter, not both.
rc-dir-normal = Normal
rc-dir-reversed = Reversed
stick-front = FRONT
stick-left = Left stick
stick-right = Right stick
rc-seg-low = low
rc-seg-mid = mid
rc-seg-high = high
rc-pos-low = Low
rc-pos-middle = Middle
rc-pos-high = High
rc-chip-modes = modes
rc-chip-knob = knob
rc-chip-switch = switch
rc-flight-mode = Flight mode
rc-knob-no-function = Knob, no function
rc-no-function = No function
rc-not-received = Not received
rc-set-function = Set function
rc-lead = Move the sticks on your transmitter: the drone on screen reacts the way ArduPilot would fly it. Nothing spins and nothing is armed. Under it are your switches and knobs, what each one does, and the flight mode for each switch position. The receiver has to be powered; with the battery connected, take the propellers off.
rc-reading = Reading the radio…
rc-band-up-to = up to { $v }
rc-band-and-up = { $v } and up
rc-now = now
rc-more-channels = { $n ->
        [one] { $n } more channel hasn't moved since this page opened: flip a switch or turn a knob to bring its channel up here.
       *[other] { $n } more channels haven't moved since this page opened: flip a switch or turn a knob to bring its channel up here.
    }
rc-hide-unmoved = Hide channels that haven't moved
rc-show-unmoved = { $n ->
        [one] Show it
       *[other] Show them
    }
rc-no-mode-switch = no mode switch
rc-no-input = No radio input. Turn the transmitter on, and connect the battery if the receiver only gets power from it.
rc-switches-knobs = Switches and knobs
rc-none-yet = No switch has a function yet and none has moved.
rc-put-on-switch = Put "{ $name }" on a switch
rc-split = Two functions on a 3-position switch
rc-calibrate = Calibrate the radio
rc-modes-on-channel = Flight modes on channel { $ch }
rc-modes-note = A two-position switch uses positions 1 and 6; a three-position switch 1, 4 and 6 (with ArduPilot's default end points). Keep a mode that flies without GPS (Stabilize, AltHold) on one position.
rc-position = Position
rc-channel = Channel
rc-mode = Mode
rc-flip-now = Flip the switch now…
rc-which-function = Which function?
rc-search-placeholder = Search, e.g. RTL, AutoTune, camera, arm
rc-matches = { $n ->
        [one] { $n } match
       *[other] { $n } matches
    }
rc-common-functions = Common functions; search for any of ArduPilot's switch functions.
rc-flip-how = Flip the switch you want to use from one end to the other a few times within 6 seconds after clicking Start. ArduTune finds its channel, and refuses sticks, the flight mode channel and channels that already do something.
rc-or-pick = or pick
rc-channel-n = channel { $ch }
rc-channel-n-no-signal = channel { $ch } (no signal)
rc-use-it = Use it
rc-functions-note = Most functions act when the switch goes high (above 1800 µs); some use three positions. Check the function in ArduPilot's documentation before flying.
rc-choose-function = Choose a function…
rc-on = on
rc-split-intro = ArduPilot gives each channel one function. To get a different function at each end of a 3-position switch, the transmitter turns the switch into two channels: one goes high with the switch up, the other with it down. The middle leaves both off.
rc-split-up = Switch up
rc-split-down = Switch down
rc-split-tx-switch = Transmitter switch
rc-split-tx-switch-hint = its name on the radio, e.g. SA, SB, SC
rc-split-two-channels = Choose two different channels.
rc-split-step1 = 1. On the transmitter (EdgeTX or OpenTX), model's MIXES page
rc-split-mix-a-html = { $ch }: Source <b>MAX</b>, Weight <b>−100</b>. Add a second line: Source <b>MAX</b>, Weight <b>+100</b>, Switch <b>{ $sw }↑</b>, Multiplex <b>REPLACE</b>.
rc-split-mix-b-html = { $ch }: the same, with Switch <b>{ $sw }↓</b>.
rc-split-elrs = With ExpressLRS, use channels 6–12: channels 13–16 are only sent in a 16-channel switch mode.
rc-split-step2 = 2. Check it: move the switch through all three positions
rc-split-check-up = Up: CH{ $a } high, CH{ $b } low
rc-split-check-mid = Middle: both low
rc-split-check-down = Down: CH{ $b } high, CH{ $a } low
rc-split-write = Use both functions
rc-split-write-unchecked = Use without checking
rc-knob-tune = Tune a gain in flight (Transmitter Tuning)
rc-knob-camera = Camera { $name }
rc-knob-does = Does
rc-knob-tunes = Tunes
rc-knob-down = Knob down
rc-knob-up = Knob up
rc-knob-tune-note = In flight the knob sets the gain anywhere between these two values, so start with a narrow range around the current value. After landing, read the value it was at on the Parameters page, then remove the knob.
rc-knob-camera-note = The knob points the camera mount on that axis. The mount needs to be set up first (MNT1_TYPE).
rc-cal-intro = ArduTune records the lowest and highest value of every channel while you move the sticks and switches, then the centre of each stick.
rc-cal-1 = Remove the propellers or disconnect the motors' battery: nothing arms, but be safe.
rc-cal-2 = Turn the transmitter on and set its trims to centre.
rc-cal-move-html = Move <b>every stick to all its ends</b> (full circles) and flip every switch to both ends, a few times. The shaded bar is the range recorded so far.
rc-cal-next = Next: centre the sticks
rc-cal-centre-html = Now <b>centre the roll, pitch and yaw sticks and put the throttle all the way down</b>, then click Done. ArduTune shows the new end points and centres for review before writing them.
start = Start
continue = Continue…
done = Done
unknown = unknown
yes = yes
no = no
unit-mb = { $v } MB
what-to-do = What to do:
ports-set-up = Set up { $port }
ports-which = Which port is the { $device } wired to?
ports-device = device
ports-currently = Currently: { $what }.
ports-currently-at = Currently: { $what } at { $baud }.
ports-something-else = Something else…
ports-protocol = Protocol
ports-wiring-label = Wiring
ports-options-note = InvertRX/TX for receivers that need it (SBUS on some boards), HalfDuplex for one-wire devices, SwapTXRX on F7/H7 boards when TX and RX are wired the wrong way round.
ports-pick-note = Pick the port from the board's wiring diagram. Ports that already do something are marked; choosing one replaces what it does.
ports-free = free
gps-switch-title = Put the GPS on a switch
gps-switch-intro = A switch on your transmitter will turn the GPS off (switch high) or on (low), so you can choose before each flight. ArduPilot's switch function for this is "GPS Disable" (RCn_OPTION = 65).
gps-switch-1 = Turn the transmitter on, and connect the battery if the receiver only gets power from it.
gps-switch-2 = Pick a free two-position switch: not the arm switch or the flight mode switch.
gps-switch-3 = Click Start, then flip that switch from one end to the other a few times within 6 seconds.
gps-switch-spoofed = With GPS spoofed, put the switch on GPS off before powering up: a false position seen at start-up stays until the next reboot. With the GPS off, fly Stabilize or AltHold only.
compass-saved-toast = Calibration saved. Reboot to use it.
motors-confirm-props = Confirm the propellers are off first.
fw-no-board = The vehicle didn't report its board name.
fw-lead = What the flight controller runs, newer ArduPilot releases for its board, and installing firmware over USB.
fw-read = Read firmware version
fw-checking-site = Checking firmware.ardupilot.org…
fw-channel = Channel
fw-version = Version
fw-channel-stable = Stable: recommended
fw-channel-beta = Beta: release candidate
fw-channel-latest = Latest: development build
fw-couldnt-check = couldn't check: { $error }
fw-no-build = no build for this board
fw-newer = newer
fw-installed = installed
fw-install = Install…
fw-offline = ArduTune works offline; checking for releases contacts firmware.ardupilot.org.
fw-build-dev = development build
fw-build-release = release
fw-firmware = Firmware
fw-board = Board
fw-board-id = board ID { $id }
fw-build = Build
fw-releases-for = Releases for { $board }
fw-releases-this = Releases for this board
fw-check-updates = Check for updates
fw-from-file = Install from file…
fw-file-hint = A firmware file (.apj) must be built for this board; ArduTune checks the board ID before writing anything.
fw-banner = Startup banner
fw-title-checking-file = Checking the firmware file
fw-title-downloading = Downloading { $channel } firmware
fw-title-flash = Flash { $label }
fw-checking = Checking the firmware…
fw-installed-now = Installed now
fw-matches = matches
fw-not-checked = not checked
fw-size = Size
fw-downgrade = This is older than what's installed. Downgrading can reset or rename parameters; check them afterwards.
fw-major = A new major version: read the release notes, as some parameters may be renamed or have new defaults.
fw-before = Before you start:
fw-before-detail = props off, keep the USB cable connected, don't power off until it says done (about a minute). The flight controller restarts twice.
fw-backup-first = Back up parameters first
fw-backup-why = (recommended: a new firmware can change parameters)
fw-flash = Flash firmware
fw-flashing = Flashing: keep USB connected and don't power off…
fw-done = Firmware written and verified.
fw-done-version-html = Firmware written and verified: now running <b>{ $version }</b>.
fw-previous-saved-html = Previous parameters saved to { $path }.
fw-no-reconnect = ArduTune couldn't reconnect. Unplug and replug USB, then connect again and check the parameters.
fw-changed = { $n ->
        [one] { $n } parameter changed with the new firmware:
       *[other] { $n } parameters changed with the new firmware:
    }
fw-parameter = Parameter
fw-before-col = Before
fw-after-col = After
fw-new = new
fw-removed = removed
fw-restore-hint = Restore any of them from Backups if needed.
fw-unchanged = All parameters are unchanged.
fw-failed-help = If the flight controller doesn't start, it is waiting in its bootloader: keep USB connected and flash again. If nothing responds at all, hold the board's BOOT button while plugging in USB and flash it with DFU (STM32CubeProgrammer, or ArduPilot's firmware with bootloader).
fw-connection = Connection
prearm-lead = Why won't it arm? ArduTune asks the flight controller to run its pre-arm checks, listens to what it says and explains each problem. Start a check and try to arm while it listens to catch the reason it refuses.
prearm-props = Remove the propellers
prearm-props-why = before you try arming indoors or on the bench. If arming succeeds, the motors start spinning straight away.
prearm-again = Check again
prearm-run = Run the check
prearm-sats = { $n } sats
prearm-moving = moving { $v } m/s
prearm-no-data = no data
prearm-armed = The vehicle is armed.
prearm-ready = No pre-arm problems reported: it should arm. If it still refuses, run the check again and try arming while it listens.
prearm-not-ready = It won't arm until the problems marked FAIL are fixed. Fix them in the order shown.
prearm-armed-chip = armed
prearm-ready-label = Ready to arm
prearm-gps-switch = Put GPS on a switch instead…
prearm-how-to-arm = How to arm this vehicle
prearm-everything = Everything the vehicle said

## Pre-arm areas
prearm-area-compass = Compass
prearm-area-attitude = Attitude
prearm-area-radio = Radio
prearm-area-logging = Logging
prearm-area-gps = GPS
prearm-area-battery = Battery
prearm-area-safety-switch = Safety switch
prearm-area-motors = Motors
prearm-area-throttle = Throttle
prearm-area-other = Other
prearm-area-mode = Mode
prearm-area-sensors = Sensors

## Sidebar badges
badge-ready = ready
badge-check = check
badge-not-ready = not ready
badge-mixed = mixed

## Toasts and busy messages
toast-connected = Connected: { $kind }, { $n } parameters read.
task-log-list = Reading the log list…
task-download-log = Downloading log { $id }…
task-prearm = Running pre-arm checks and listening for { $s } s — try arming now (props off) to see why it refuses…
task-setup = Checking the setup…
task-checking = Checking…
task-param-table = Reading all parameters with their defaults…
toast-enter-number = Enter a number.
toast-whole-numbers = { $name } takes whole numbers only.
task-firmware = Reading the firmware version…
task-backup = Reading parameters for the backup…
toast-backed-up = Backed up { $n } parameters.

## Logs on the vehicle, flight history, compare flights, AutoTune
vlogs-no-list = No list yet.
no-gps-time = no GPS time
vlogs-open = Open
vlogs-download-open = Download and open
delete = Delete
vlogs-none = No logs on the flight controller.
vlogs-erase-all = Erase all logs…
vlogs-delete-title = Delete { $what }?
vlogs-erase-title = { $n ->
        [one] Erase the { $n } log on the vehicle?
       *[other] Erase all { $n } logs on the vehicle?
    }
logging-title = Logging
logging-tuning = Tuning logs
logging-normal = Normal logs
logging-tuning-title = tuning logs
logging-normal-title = normal logs
logging-switch-back = Switch back to normal logs when tuning is finished: tuning logs fill the SD card fast.
logging-why-tuning = Tuning logs add fast attitude, PID and high-rate gyro data, which the noise, filter and PID analyses and the AutoTune check need. Logs get much larger, so use them for tuning flights only.
logging-review = Switching shows the changes to review before anything is written.
history-refresh = Refresh
history-add-log = Add a log file…
history-add-hint = Logs downloaded with another ground station or copied off the SD card can be added too.
history-reading = Reading flight logs…
history-reading-new = Reading new logs…
clear = clear
history-n-changes = { $n ->
        [one] { $n } change
       *[other] { $n } changes
    }
history-none = none
history-first = first
history-boot = boot { $n }, { $after } after power-on
history-flight-time = { $time } flight
history-open-file = Open { $file }
history-oscillation = oscillation: { $list }
history-build = Build: { $list }
history-compare-title = Compare this flight
history-this-flight = This flight
history-rename = Rename
history-name = Name
history-no-id = these logs don't record a flight controller ID
history-connected = connected
history-vibration = Vibration
history-noise-after = Gyro noise after filters
history-worst-overshoot = Worst overshoot
history-flight = Flight
history-noise = Gyro noise
history-noise-sub = before → after filters, deg/s
history-overshoot = Overshoot
history-overshoot-sub = roll / pitch / yaw, %
history-tuning-changes = Tuning changes
unit-ms2 = m/s²
unit-degs = deg/s
unit-ms = ms
axis-roll = roll
axis-pitch = pitch
axis-yaw = yaw
axis-roll-cap = Roll
axis-pitch-cap = Pitch
axis-yaw-cap = Yaw
name-no-uid = This flight controller doesn't report a chip ID, so its backups can't be told apart from other vehicles'. They are labelled by system ID ({ $id }).
name-rename = Rename this vehicle
name-title = Name this vehicle
name-why = ArduTune recognises each flight controller by its chip ID. A name makes this vehicle's backups easy to find when you have several.
name-placeholder = e.g. 5-inch freestyle, 7-inch long range
save = Save
compare-lead = Two or more flights side by side against a reference flight: what was changed between them, what that did to noise, vibration and the step response, and the noise and steps overlaid. Usually flights of one drone, before and after a change.
compare-flights = Flights
compare-no-flights = No flights in the list yet.
compare-other-files = Other log files
compare-reference = Reference
compare-reference-why = The flight the others are compared with, usually the one before a change.
compare-run = Compare { $n } flights
compare-hint = Each flight is analysed once; large logs take a few seconds the first time.
compare-analysing = Analysing the flights…
compare-no-changes = No tuning parameters changed.
compare-against = against { $ref }
compare-what-changed = What changed
compare-row-time = Flight time
compare-row-noise = Gyro noise before → after filters
compare-row-hover-hz = Motor noise in hover
compare-row-hover-throttle = Hover throttle
compare-row-spread = Motor outputs apart
compare-row-axis = { $axis }: overshoot, delay
compare-side-by-side = Side by side
compare-reference-chip = reference
at-lead = Gets the vehicle ready for ArduPilot's AutoTune: what to do before it, settings that suit the vehicle's size, the switches it needs, an optional QuikTune first, and how to fly, test and save the tune.
at-prop-from-build = These settings suit { $prop }-inch props, from the drone build.
at-edit-build = Edit build
at-enter-prop-html = Enter the prop size on { $link } for AutoTune settings that suit the drone's size.
at-reading = Reading the vehicle…
at-done = done
at-todo = to do
at-optional = optional
at-put-on-switch = Put it on a switch…
at-start-channel = flip channel { $ch } high
at-start-mode = switch to AutoTune (mode position { $pos })
at-start-none = turn AutoTune on (put it on a switch first)
at-stop-channel = channel { $ch } low
at-stop-mode = switch out of AutoTune
at-mode-position = { $mode } (mode position { $pos })
at-or =  or 
at-field = On the field
at-field-1 = A calm day and a big open space. Transmitter trims at zero, otherwise the sticks never count as centred and nothing happens.
at-field-2-html = Take off and climb to a comfortable height, then hover in { $loiter } with a good GPS fix: started from Loiter (or PosHold), AutoTune holds position itself, so you don't have to correct the drift, which pauses it. Without a good GPS, use { $althold } and keep it in place with small corrections between twitches. Never start AutoTune from Stabilize: it starts from any mode the moment it's switched on.
at-field-3-html = Turn the vehicle side-on to the wind (nose into the wind for roll), then { $start }.
at-field-4 = It twitches left and right for a few minutes, then forward and back, then yaw. Moving the sticks pauses it and flies on the old gains; let go and it carries on.
at-field-5-html = To stop at any time and get the old gains back: { $stop }.
at-field-6-channel = When it's done it flies on the old gains again. Flip channel { $ch } low and high again to try the new ones.
at-field-6 = When it's done it flies on the old gains again. Flip the switch low and high again to try the new ones.
at-field-7-channel = To keep them: land with channel { $ch } still high and disarm.
at-field-7 = To keep them: land with AutoTune still high and disarm.
at-field-7-why = Low before disarming throws the tune away.
at-test-gains-on = Channel { $ch } switches between the new and old gains in any mode after the tune; its position at the next disarm decides which are kept.
at-test-gains-off = Optional: a switch to compare the new and old gains in any flight mode after the tune.
at-add-test-gains = Add a test-gains switch…
at-settings = AutoTune settings
at-settings-for = AutoTune settings for { $prop }-inch props
write = Write…
at-set = set
at-already = The vehicle already has them.
at-quik-1 = Switch low. Take off and hover about 3 m up in Loiter over open ground (AltHold if the GPS can't be trusted; then hold the position yourself).
at-quik-2 = Switch to the middle: QuikTune raises each gain until it oscillates, then backs off. Moving the sticks pauses it.
at-quik-3 = High saves the gains; low cancels and brings the old ones back. Land and disarm.
at-on = on
at-off = off
at-quik-builtin = This firmware has QuikTune.
at-quik-channel = It's on channel { $ch }.
at-quik-turn-on = Turn QuikTune on
at-quik-switch = Put it on a 3-position switch…
at-quik-script-html = Scripting is on. QuikTune is ArduPilot's { $script } script (in the ArduPilot repository under { $dir }): copy it to { $sd } on the flight controller's SD card, reboot, and open this page again to set it up.
at-quik-scripting-off-html = QuikTune is a Lua script. Turn scripting on, reboot, then copy { $script } (ArduPilot repository, { $dir }) to { $sd } on the SD card and reboot again.
at-scripting-on = Turn scripting on
at-quik-unsupported = This flight controller can't run Lua scripts (not enough memory), so QuikTune isn't available. Go straight to AutoTune.
at-quik-lead = A quick first tune of the rate gains while hovering in place, before the noise filter and AutoTune. Useful when the vehicle isn't stable enough in AltHold yet.
at-after = After the flight
at-saved = saved
at-saved-for-html = Gains saved for { $axes }.
at-not-saved = not saved
at-not-saved-why = The open log shows AutoTune ran, but no gains were saved (switched low or disarmed in another mode before landing).
at-finished = Finished: { $axes }.
at-step-response = Step response (PIDs)
at-log-no-autotune = The open log has no AutoTune in it. Open the log of the AutoTune flight.
at-open-log = Download and open the log of the AutoTune flight to see what was saved and compare the step response before and after.
at-optional-after = Optional changes after a tune
at-optional-after-why = From ArduPilot's AutoTune page: softer gains if the tune feels too stiff, and less pitch overshoot on large props.
at-ready = Ready for AutoTune.
at-ready-why = The vehicle passes the checks ArduTune can make; the rest is on the field.
vlogs-log-detail = log { $id } ({ $date }, { $size } MB)
vlogs-log-n = log { $id }
vlogs-erase-body = This permanently removes every log from the flight controller's SD card. It can't be undone; download anything you want to keep first.
vlogs-delete-body = This permanently removes the log from the flight controller's SD card. It can't be undone; download anything you want to keep first.
vlogs-delete-ftp = Single logs are deleted as files over MAVLink FTP. The vehicle numbers logs from the oldest one, so the others may get new numbers.
vlogs-delete-newest = This is the newest log. The flight controller keeps it open after disarming, and deleting an open file can corrupt the SD card, so ArduTune reboots the flight controller first, reconnects and then deletes it.
vlogs-armed = The vehicle is armed. Disarm it first.
vlogs-erase-all-btn = Erase all
vlogs-reboot-delete = Reboot and delete

## Progress bar
progress-analysing = Analysing the flights
progress-flight-logs = Reading flight logs
progress-params = Reading parameters
progress-log = Downloading log
progress-calibration = Reading the new calibration
progress-writing = Writing parameters
progress-after-reboot = Reading parameters after the reboot
progress-fw-download = Downloading firmware
progress-fw-bootloader = Rebooting into the bootloader
progress-fw-waiting = Waiting for the bootloader
progress-fw-reconnect = Reconnecting to the new firmware
progress-fw-erasing = Erasing flash (keep USB connected)
progress-fw-writing = Writing firmware (keep USB connected)
progress-fw-verifying = Verifying

## Log analysis: readiness, crash diagnosis, noise, filters, PIDs
unit-ms-value = { $v } ms
unit-s = { $v } s
unit-db = { $v } dB
notes = Notes
analysing = Analysing…
ov-reading = Reading { $file }…
ov-periods = { $n ->
        [one] { $n } period · log { $log } s
       *[other] { $n } periods · log { $log } s
    }
ov-messages = { $n } messages
ov-truncated = The log is truncated.
ov-corrupt = The log is partly corrupt.
ov-dropped = { $n } damaged records dropped.
ov-incomplete = Results may be incomplete.
ov-area-general = General
ov-area-vibration = Vibration
ov-area-filters = Filters
ov-area-pid = PID
ov-next-flight = Next test flight
ov-set-before = Set these before the next flight
ov-in-log = In log
ov-set-to = Set to
ov-why = Why
ov-checked-again = Checked again against the vehicle's current values first.
confidence-high = high
confidence-medium = medium
confidence-low = low
diag-incident = Incident { $n }
diag-causes = Likely causes, most likely first
diag-timeline = Timeline
diag-ruled-out = Ruled out
diag-lead = Losses of control and in-flight log ends, with their likely causes.
diag-none = No loss of control or crash found in this log.
diag-other = Other problems in this flight
peak-motor = Motor harmonic { $n }
peak-blade-pass = blade pass
peak-tracks-rpm = (tracks RPM)
peak-fixed = Fixed frequency (frame resonance?)
peak-control = Control-band motion
peak-unclassified = Unclassified
noise-lead-raw = Raw IMU data at { $rate } Hz, { $selection }.
noise-lead-batch = Batch sampler data at { $rate } Hz, { $selection }.
noise-before = Noise before filters
noise-above-30 = above 30 Hz, RMS
noise-after = After filters
noise-db-less = { $v } dB less
noise-motor-hover = Motor speed at hover
noise-findings = Findings
noise-peaks = Noise peaks
noise-freq = Freq
noise-above-floor = Above floor
noise-axis = Axis
noise-what = What
noise-filters-remove = Filters remove
noise-notched = Notched
noise-no-peaks = No peaks stand out.
noise-notch = Harmonic notch
noise-notch-detail = centre ≈ { $centre } at hover · bandwidth { $bandwidth } · harmonics { $harmonics }
noise-notch-none = None enabled.
filters-lead = Your recorded noise run through ArduPilot's own filters: noise left above 45 Hz against the delay the filters add at { $hz } Hz.
filters-validation = Simulating your current filters reproduces the logged filtered gyro within { $db } dB ({ $lo }–{ $hi } Hz).
filters-no-validation = This log has no post-filter gyro data to check the simulation against.
filters-noise-45 = Noise >45 Hz
filters-phase-lag = Phase lag
filters-delay = Delay
filters-settings = Settings
plot-current-ui = Current
plot-recommended-ui = Recommended
plot-quieter-ui = Quieter
filters-same-noise = same noise, less delay
filters-less-noise = less noise, same delay
filters-recommended-changes = Recommended changes
filters-already-good = Your current filters are already a good balance: nothing gives the same noise with clearly less delay.
filters-quieter-option = Quieter option
filters-other = Other trade-offs
filters-other-sub = From least delay to least noise.
filters-noise = Noise
filters-lag = Lag
filters-caution = Filters change how the attitude loop responds. After changing them, hover carefully first, watch for oscillation and check motor temperatures after a short flight.
pid-overshoot-chip = { $v }% overshoot
pid-includes-autotune = includes AutoTune
pid-d-filter = D filter
pid-angle-p = angle P
pid-rise = Rise time
pid-delay = Delay
pid-settles = Settles in
pid-reaches = Reaches
pid-of-target = { $v }% of target
pid-d-noise = D-term noise share
pid-windows = Windows averaged
pid-not-enough = Not enough stick inputs on this axis for a step response.
pid-lead = Step response worked out from normal flight (rate target vs measured rate at { $rate } Hz).
pid-small-steps = Small steps: test-hover after each change.
pid-autotune-unsaved = AutoTune results that weren't saved
pid-caution = Fix the filters before tuning PIDs, and change gains in small steps.

## Parameters, backups, AI assistant
params-not-documented = { $v } (not documented)
params-range = Range { $lo } to { $hi }
params-step = step { $v }
params-default-value = default { $v }
params-whole = whole numbers
params-reboot = reboot required
params-readonly = read-only
params-no-doc = No description in the bundled metadata (the name may differ in this firmware version).
params-stage = Stage change
params-stage-default = Stage default ({ $v })
params-undo = Undo
params-lead = Every parameter on the vehicle with its default and description. Stage changes, then review and write them together; every value is read back to verify it.
params-read = Read parameters
params-changed-title = changed from default
params-discard = Discard
params-search = Search names and descriptions, e.g. notch, RC_OPTIONS, failsafe
params-all-groups = All groups
params-changed = Changed from default
params-hide-advanced = Hide advanced
params-reload = Reload
params-no-defaults = This firmware doesn't report default values, so "changed from default" isn't available.
params-name = Name
params-value = Value
params-default = Default
params-what = What it is
params-showing = Showing { $shown } of { $n }: refine the search to see the rest.
params-count = { $n } of { $all } parameters.
params-docs = Descriptions: ArduPilot parameter metadata from { $date }.
backups-saved = Saved (UTC)
backups-note = Note
backups-values = Values
backups-this-vehicle = this vehicle
backups-probably = probably this vehicle
backups-system = system { $id }
backups-assign-title = Mark it as a backup of { $name }
backups-assign = Assign
backups-restore = Restore…
backups-label = the backup from { $when } UTC
backups-this = this backup
backups-untagged = Not tagged with a vehicle
backups-untagged-why = Made before ArduTune recorded which vehicle a backup is from, or by another program.
backups-untagged-marked = Ones that look like the connected vehicle are marked; Assign files them under it.
backups-untagged-connect = Connect a vehicle to see which of these look like it.
backups-unknown-board = unknown board
backups-n = { $n ->
        [one] { $n } backup
       *[other] { $n } backups
    }
backups-other-vehicle = Not the connected vehicle: restoring one of these copies that vehicle's setup.
backups-none = No backups yet.
backups-reading = Reading backups…
backups-lead = Back up all of a vehicle's parameters before you experiment, and put any of them back later. Each backup records which vehicle it came from, by its flight controller's chip ID. When writing changes you can also choose "Back up and write". Backups are kept in Documents/ArduTune/backups.
backups-back-up-name = Back up { $name }
backups-back-up-now = Back up now
backups-note-placeholder = Note (optional), e.g. before changing filters
backups-back-up = Back up
backups-reads-again = Reads every parameter from the vehicle again, so the backup matches it exactly.
backups-connect = Connect to a vehicle to back up or restore parameters.
backups-restore-file = Restore from another file…
backups-restore-hint = Restoring shows every difference first, and you choose which values to write.
backups-delete-body = The backup file is deleted from this computer. This can't be undone.
name-rename-title = Rename { $name }
name-backups-under = Backups made on this flight controller are listed under this name.
ai-proposed-title = { $title } (proposed by the AI assistant)
ai-lead = Let Claude, or another AI assistant that speaks MCP, help set up, tune and troubleshoot the vehicle. It reads what ArduTune reads: the vehicle, its parameters, the checks and your flight logs with ArduTune's analyses. It can only propose changes: they open here for you to review and confirm, like any other write.
ai-reading = Reading the assistant settings…
ai-copy = Copy
ai-server = Server
ai-listening-html = Listening on { $url }, on this computer only. Clients need the token below.
ai-off = Off: no AI assistant can reach ArduTune. Turn it on to connect one; it stays on across restarts until you turn it off.
ai-turn-off = Turn off
ai-turn-on = Turn on
ai-connect = Connect an assistant
ai-token = Token
ai-new-token = new token
ai-other = Other MCP clients
ai-other-how = Streamable HTTP with a bearer token. Most clients take a configuration like this:
ai-token-note = A new token disconnects clients set up with the old one. The token lets a program on this computer read the vehicle and propose changes; keep it to yourself.
ai-can-do = What it can do
ai-can-1 = Read the vehicle: status, parameters with ArduPilot's descriptions, setup guide, pre-arm, GPS, RC, serial ports, frame and hardware, AutoTune readiness.
ai-can-2 = Download logs from the vehicle, read your flight history and run ArduTune's analyses (readiness, noise, filters, PIDs, crash diagnosis).
ai-can-3 = Propose changes, which open here for review. It can't arm, run motors, reboot, calibrate or flash firmware.
ai-activity = Recent activity
ai-time = Time (UTC)
ai-tool = Tool
ai-error = error
ai-nothing = Nothing yet.

## More toasts
task-erasing = Erasing all logs…
task-reboot-delete = Rebooting the flight controller, then deleting log { $id }…
task-deleting = Deleting log { $id }…
toast-erased = All logs erased.
toast-deleted = Log { $id } deleted. The remaining logs may be renumbered.
toast-gps-position = ArduTune now compares with this position.
toast-new-token = New token: set the assistant up again with it.
toast-copied = Copied.
toast-copy-failed = Couldn't copy: select the text and copy it instead.
toast-connect-first = Connect to the vehicle first (Connect, at the top right).
compass-coverage = Directions covered
toast-pick-two = Pick at least two flights.
progress-fw-starting = Starting the new firmware

## AI assistant read-only
ai-read-only = Read-only
ai-read-only-on = The assistant reads everything but can't propose changes: it describes them, and you make them in the app.
ai-read-only-off = The assistant can propose changes, which open here for your review. Tick to let it read only.
ai-can-3-read-only = Read-only is on: it can't propose changes. It can never arm, run motors, reboot, calibrate or flash firmware.

## AI assistant: plugin and Claude Desktop
ai-plugin = Install the ArduTune plugin in Claude Code: it asks for the token, connects, and adds a skill with the tuning workflow and its safety rules.
ai-claude-code = Or connect without the plugin: run once in a terminal, then ask Claude about your drone.
ai-desktop-html = Download { $file } from { $link }, open it to install the extension, and paste the token when Claude Desktop asks for it.
ai-stdio-html = For clients that only launch local servers: the command { $cmd } with { $env } set to the token.

## The frame: tabs, header, save bar, status bar
nav-connection = Connect
nav-logs = Logs
nav-unsaved = Unsaved changes
nav-fold = Show icons only
nav-unfold = Show names
header-drone-title = The drone and its connection
header-other-address = Network address…
header-theme = Theme
theme-system = System theme
theme-light = Light
theme-dark = Dark
help-title = What this page is for
edits-title = { $n ->
    [one] { $n } change
    *[other] { $n } changes
    }
savebar-count = { $n ->
    [one] { $n } unsaved change
    *[other] { $n } unsaved changes
    }
savebar-reboot = needs a reboot
savebar-save = Review and save…
status-connected = Connected: { $address }
status-parameters = { $n } parameters
status-offline = Not connected
lost-link = The connection to the drone was lost. Check the USB cable, then click Connect.
lost-link-edits = { $n ->
    [one] Your unsaved change is kept.
    *[other] Your { $n } unsaved changes are kept.
    }
leave-title = You have unsaved changes
leave-body = { $n ->
    [one] { $n } change isn't written to the drone yet. Disconnecting loses it.
    *[other] { $n } changes aren't written to the drone yet. Disconnecting loses them.
    }
leave-discard = Disconnect without saving

## Logs: the flight list and an opened flight

logs-lead = Every flight in one list: the logs on this computer, filed under the drone that flew them, and, when it is connected, those still on the drone's SD card. Flights are numbered in the order flown. Values are coloured against the flight before: green is better. Open a flight to see what it shows, or tick two or more to compare them.
logs-lead-web = The logs on the connected drone's SD card. Download one to open it: it is also saved to your browser's downloads. Over USB a big log takes a few minutes. You can also open a log file from this computer.
logs-none = No flights yet. Connect the drone to see the logs on its SD card, or add log files.
logs-none-web = Connect the drone to see the logs on its SD card, or open a log file.
logs-sample-name = sample flight
logs-all = All flights
logs-flights-of = Flights of { $drone }
logs-trends-of = Trends of { $drone }
logs-col-compare = Compare
logs-col-when = When
logs-col-length = Length
logs-col-what = What it was
logs-was-first = first flight
logs-was-same = no changes before it
logs-was-changes = { $n ->
        [one] after { $n } change
       *[other] after { $n } changes
    }
logs-compare-n = { $n ->
        [2] Compare the two
       *[other] Compare the { $n }
    }
logs-tick-more = Tick one more flight to compare.
logs-tick-two = Tick two flights to compare them.
logs-connect-to-see = Connect the drone to see the flights still on it.
logs-left-on-drone = { $n ->
        [one] { $n } flight is still on the drone.
       *[other] { $n } flights are still on the drone.
    }
logs-delete-here = Delete from this computer
logs-delete-ticked = { $n ->
        [one] Delete the ticked one…
       *[other] Delete the { $n } ticked…
    }
logs-delete-n-title = { $n ->
        [one] Delete { $n } flight?
       *[other] Delete { $n } flights?
    }
logs-delete-body = { $n ->
        [one] The log file ({ $size } MB) is deleted from this computer. This can't be undone.
       *[other] { $n } log files ({ $size } MB) are deleted from this computer. This can't be undone.
    }
logs-delete-can-again = { $n ->
        [one] It is still on the drone, so you can download it again.
       *[other] They are still on the drone, so you can download them again.
    }
logs-delete-some-again = { $n ->
        [one] Only { $n } of them is still on the drone.
       *[other] Only { $n } of them are still on the drone.
    }
logs-delete-only-copy = { $n ->
        [one] It isn't on the connected drone any more.
       *[other] They aren't on the connected drone any more.
    }
logs-delete-renumber = The trends lose these numbers too, and later flights are renumbered.
logs-deleted = { $n ->
        [one] The log was deleted from this computer.
       *[other] { $n } logs were deleted from this computer.
    }
logs-flight-n = Flight { $n }
logs-open-now = Open now: { $what }.
logs-back-to-it = Back to it
logs-on-drone = on the drone
logs-also-on-drone = also on the drone
logs-delete-from-drone = Delete from the drone…
logs-drone-total = { $n ->
    [one] { $n } log on the drone's SD card, { $size } MB.
    *[other] { $n } logs on the drone's SD card, { $size } MB together.
    }
logs-other-drone = This flight is from another drone ({ $flown }) than the one connected ({ $connected }). Don't use its suggestions here.
logs-use = Use these settings
logs-waiting = In the save bar
logs-use-connect-title = Use the suggested settings
logs-already-set = The drone already has these settings.
logs-in-savebar = { $n ->
    [one] { $n } change waits in the save bar at the bottom.
    *[other] { $n } changes wait in the save bar at the bottom.
    }
savebar-log-page = Logs: { $page }
sum-title = What this flight shows
sum-next = Do next
sum-look = Look
sum-recording = Recording
sum-recording-ok = Has everything filters and PIDs need.
sum-recording-no-pid = Good for filters, but not for the step response.
sum-recording-no-filters = Good for the step response, but not for filters.
sum-recording-none = Doesn't have what filters and PIDs need.
sum-recording-missing = Something is missing in the recording
sum-noise = Gyro noise { $before } °/s, { $after } °/s after the filters.
sum-noise-raw = Gyro noise { $before } °/s. The noise after the filters wasn't recorded.
sum-filters-better = A better setting exists: about the same noise with less delay.
sum-filters-delay = Delay { $now } → { $then } ms.
sum-step-over = { $axis } overshoots by { $v }%.
sum-step-good = Follows the sticks well: at most { $v }% overshoot.
sum-step-oscillates = { $axis } oscillates.
sum-step-autotune = Measured partly while AutoTune was changing the gains.
sum-show-checks = Show the recording checks
sum-hide-checks = Hide the recording checks
next-crash = Find out why control was lost, and fix that before the next flight. Leave tuning for later.
next-recording = Turn on the logging that tuning needs, so the next flight records it.
next-filters = Use the recommended filters. Then hover for a minute, land and check that the motors stay cool.
next-pid = Change the PIDs in small steps.
next-pid-later = Then the PIDs, in small steps, after a flight with the new filters.
next-fly = Fly the same way again and compare the two flights.
next-nothing = Nothing to change from this flight.
diag-title = Crash diagnosis

## The PIDs page

nav-pids = PIDs
pids-lead = The rate PIDs decide how firmly the drone follows the sticks and holds itself steady. Change one thing at a time in small steps, hover after each change, and check the step response from the log. On roll and pitch, I is usually kept equal to P. The Up and Down keys change a value by about 5%. Hold the pointer over a value to see its parameter, exact value and usual range.
pids-reading = Reading the PIDs…
pids-axis = Axis
pids-rate = Rate PIDs
pids-col-dfilter = D filter, Hz
pids-angle = Angle control and limits
pids-col-angle = Angle P
pids-col-target = Target filter, Hz
pids-col-error = Error filter, Hz
pids-col-slew = Slew limit
pids-angle-note = Angle P sets how fast a tilt error is corrected. The slew limit cuts P and D when an axis starts to oscillate. For the filters and the slew limit, 0 is off.
pids-now = on the drone: { $v }
pids-outside = { $name }: { $v } is outside the usual range, { $lo } to { $hi }.
pids-step = Step response
pids-step-flight = Step response, { $flight }
pids-no-flight = No flights of this drone on this computer yet. Download a log to see here how it follows the sticks.
pids-open-lead = The newest flight on this computer, { $when }.
pids-show-flight = Show { $flight }
pids-open-in-logs = Open { $flight } in Logs
pids-opening = Reading { $flight }…
pids-over = { $v }% over
pids-dashed = (dashed)
pids-changed-since = The PIDs on the drone have changed since this flight, so it no longer shows how the drone flies now.
pids-suggested = Suggested from this flight
pids-edit = Edit the PIDs

## Changes waiting in the save bar

stage-unsaved = not saved
stage-back = Back to what the drone has now.
rc-gps-off = GPS off
rc-not-reversed = not reversed
wizard-save-first = Save or discard the changes first.

## Live status

nav-status = Live status
nc-status = see what the drone reports
live-lead = What the drone reports right now, for checks on the bench and before a flight. Point at a value to see where it comes from; the star puts it at the top, remembered for each drone.
live-mode = Mode
live-battery = Battery
live-gps = GPS
live-radio = Signal
live-ekf = EKF
live-ready = Arming
live-ready-yes = ready
live-not-ready = not ready
live-not-ready-title = A pre-arm check fails. Open the pre-arm check to see which one.
live-problem = sensor problem
live-unhealthy = Not healthy: { $what }
live-gps-title = GPS fix and satellites
live-ekf-good = good
live-ekf-poor = poor
live-ekf-bad = rejects a sensor
live-ekf-title = Largest disagreement between a sensor and the position estimate: { $v }. Above 0.8 is poor, above 1 the sensor is ignored.
live-load = CPU { $v } %
live-attitude = Attitude
live-messages = Messages from the drone
live-no-messages = No messages yet.
live-explain = Explain
live-values = Values
live-search = Search values
live-none-found = Nothing matches.
live-waiting = Waiting for the drone…
live-pin = Show at the top
live-unpin = Remove from the top
live-raw = Every message, as the drone sends it
live-raw-note = ArduPilot's own field names and units.
live-group-battery = Battery
live-group-attitude = Attitude
live-group-position = Position and speed
live-group-gps = GPS
live-group-ekf = EKF disagreement
live-group-vibration = Vibration
live-group-esc = ESC telemetry
live-group-outputs = Outputs
live-group-rc = Radio channels
live-group-system = Flight controller
live-roll = Roll
live-pitch = Pitch
live-yaw = Heading
live-roll-rate = Roll rate
live-pitch-rate = Pitch rate
live-yaw-rate = Yaw rate
live-ground-speed = Ground speed
live-climb = Climb
live-throttle = Throttle
live-altitude = Altitude above home
live-altitude-sea = Altitude above sea
live-latitude = Latitude
live-longitude = Longitude
live-home-distance = Distance home
live-home-direction = Direction home
live-voltage = Voltage
live-cell-voltage = Voltage per cell
live-current = Current
live-used = Used
live-remaining = Remaining
live-gps-fix = Fix
live-satellites = Satellites
live-hdop = HDOP
live-gps-accuracy = Accuracy
live-ekf-velocity = Velocity
live-ekf-position = Position
live-ekf-height = Height
live-ekf-compass = Compass
live-vibe-x = Vibration X
live-vibe-y = Vibration Y
live-vibe-z = Vibration Z
live-clipping = Clipping
live-channel = Channel
live-output = Output
live-esc-rpm = RPM, motor
live-esc-temperature = Temperature, motor
live-esc-current = Current, motor
live-esc-voltage = Voltage, motor
live-cpu-load = CPU load
live-board-voltage = Board voltage
live-mcu-temperature = Processor temperature
live-free-memory = Free memory
live-uptime = Time since power-up
live-fix-0 = no GPS
live-fix-1 = no fix
live-fix-2 = 2D
live-fix-3 = 3D
live-fix-4 = DGPS
live-fix-5 = RTK float
live-fix-6 = RTK fixed
live-fix-7 = other
live-unit-deg = °
live-unit-degs = °/s
live-unit-ms = m/s
live-unit-mss = m/s²
live-unit-pct = %
live-unit-m = m
live-unit-v = V
live-unit-a = A
live-unit-mah = mAh
live-unit-us = µs
live-unit-rpm = rpm
live-unit-c = °C
live-unit-kb = kB

## Stick preview and direction check

stick-reaction = How the drone will react
stick-with-unsaved = with unsaved changes
stick-behind = Seen from behind, as you stand
stick-lean-forward = nose down { $v }°, flies forward
stick-lean-back = nose up { $v }°, flies backward
stick-lean-right = leans { $v }° and flies right
stick-lean-left = leans { $v }° and flies left
stick-rate-forward = pitches nose down, { $v }°/s
stick-rate-back = pitches nose up, { $v }°/s
stick-rate-right = rolls right, { $v }°/s
stick-rate-left = rolls left, { $v }°/s
stick-turn-right = turns right, { $v }°/s
stick-turn-left = turns left, { $v }°/s
stick-level = level
stick-still = keeps its attitude
stick-thrust = throttle { $v } %
stick-hold = holds height
stick-climb = climbs { $v } m/s
stick-descend = descends { $v } m/s
stick-check = Check the stick directions
stick-check-why = A stick that works the wrong way shows here instead of at take-off. Many FPV transmitters send pitch the other way round.
stick-check-start = Centre the sticks, put the throttle all the way down, then start.
stick-check-go = Start the check
stick-check-again = Check again
stick-checked = Stick directions checked
stick-not-checked = Stick directions not checked
stick-armed = The drone is armed. Disarm it before checking the sticks.
stick-step = Movement { $n } of { $of }
stick-left-one = left stick
stick-right-one = right stick
stick-ask-roll-right = Push the { $stick } to the right
stick-ask-pitch-forward = Push the { $stick } forward
stick-ask-yaw-right = Push the { $stick } to the right
stick-ask-throttle-up = Raise the { $stick }
stick-expect-roll-right = The drone should lean right.
stick-expect-pitch-forward = The drone should put its nose down.
stick-expect-yaw-right = The drone should turn its nose to the right.
stick-expect-throttle-up = The bar next to the drone should rise.
stick-release = Right. Now let the sticks go back.
stick-reversed = The drone goes the other way.
stick-reversed-fix = Reverse this channel here, or on the transmitter: only in one of them. Then move the stick again.
stick-other = Channel { $moved } moved, but ArduPilot expects channel { $expected }.
stick-other-why = If you moved the right stick, the transmitter sends its channels in another order.
stick-other-go = I moved the right one, go on
stick-all-right = All four directions are right.
stick-save-to-keep = Save the changes to keep it that way.
stick-next = The motor test shows whether the motors answer correctly, and the live attitude shows whether the board is mounted as set.
stick-wrong-order = The transmitter's channel order is different.
stick-order = channel order
stick-order-fix = Set this order on the drone, or change it on the transmitter: only in one of them. Then check the directions again.
stick-order-unclear = Two sticks moved the same channel, so the order isn't clear. Check again, moving one stick at a time.
stick-order-use = Use this order on the drone

## Setting up a switch or knob

ctl-title = Set up a switch or knob
ctl-move = Flip the switch or turn the knob you want to set up, from end to end.
ctl-watching = Waiting for you to move it…
ctl-keep-moving = Got it. Keep moving it from end to end…
ctl-is-mode = Channel { $ch } selects the flight mode. Its modes are on this page, under the switches.
ctl-several = Several channels moved. Move only one control, or choose its channel:
ctl-channel = Channel { $ch }
ctl-kind-2 = 2 positions
ctl-kind-3 = 3 positions
ctl-kind-knob = knob
ctl-does = Does now: { $what }. Choose something else to replace it.
ctl-free = Has no function yet. Choose one:
ctl-on-channel = on channel { $ch }
ctl-split = Different functions up and down…
ctl-use = Use
ctl-remove = Remove its function

# The frame: sidebar, header, message strip, bottom bar.
tab-build = Drone build
tab-tune = Initial tune
tab-config = Frame
tab-ports = Ports
tab-motors = Motors
tab-battery = Battery
tab-prearm = Pre-arm check
live-battery-title = { $pct } % left
live-traffic = Link { $v } kB/s, { $lost } lost
live-traffic-title = What arrives from the drone, and messages lost on the way since connecting
status-loop = Loop { $v } Hz
msgs-all = All messages
msgs-hide = Hide messages
sensor-gyro = Gyro
sensor-accel = Accel
sensor-mag = Mag
sensor-baro = Baro
sensor-gps = GPS
sensor-rx = RX
sensor-sd = SD
sensor-gyro-name = Gyro
sensor-accel-name = Accelerometer
sensor-mag-name = Compass
sensor-baro-name = Barometer
sensor-gps-name = GPS
sensor-rx-name = Receiver
sensor-sd-name = Log storage
sensor-ok = working
sensor-bad = the drone reports a problem
sensor-off = not found or not used
sensor-sd-off = logs are not being saved
sensor-satellites = satellites: { $n }

## On-screen display
nav-osd = OSD
nc-osd = set up its on-screen display
osd-lead = What the goggles show over the picture: drag the items where you want them.
osd-reading = Reading the OSD settings…
osd-none = This firmware has no OSD settings.
osd-items = Items
osd-not-drawn = On, but never shown here
osd-screen-title = Screen { $n } in the goggles
osd-screen-settings = Screen { $n }
osd-screen-on = Screen { $n }
osd-screen-off = Screen { $n }, off
osd-screen-is-off = Screen { $n } is off.
osd-turn-on = Turn on screen { $n }
osd-save-for-items = Save the change, then restart the drone: ArduPilot shows the items of screen { $n } only once it's on.
osd-restart-for-items = Screen { $n } is on. Restart the drone to load its items.
osd-system = Goggles
osd-system-dji = DJI (O3, O4)
osd-system-walksnail = Walksnail / Caddx
osd-system-hdzero = HDZero
osd-system-wtfos = DJI with WTFOS
osd-system-sd = Standard definition
osd-start-from = Start from
osd-pick = Choose an item to move it. Arrow keys work too, Delete hides it.
osd-item-at = { $item }, column { $x }, row { $y }
osd-outside = Outside the { $cols }×{ $rows } grid: { $items }.
osd-overlap = Drawn over each other: { $items }.
osd-grid-differs = The drone tells the goggles { $sent }, not { $cols }×{ $rows }. If the goggles show the items as here, leave it.
osd-grid-send = Send { $cols }×{ $rows }
osd-msp-note = Goggles on MSP telemetry place the items themselves; only newer DJI firmware follows these positions.
osd-preview-note = Example values. The goggles draw their own symbols.
osd-set-cells-n = Set { $n } cells
osd-set-cells-auto = Detect the cells
