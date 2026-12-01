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
