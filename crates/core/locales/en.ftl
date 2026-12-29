# ArduTune core messages, English.
# Shared by the desktop app, the web app and the CLI. Keys must match uk.ftl.

test-hello = Hello, { $name }
test-flights = { $n ->
    [one] { $n } flight
   *[other] { $n } flights
}

## Drone build
profile-missing-frame = frame size
profile-missing-prop = prop size
profile-missing-blades = blade count
profile-missing-kv = motor KV
profile-missing-esc = ESC firmware
profile-missing-battery = battery
profile-missing-capacity = battery capacity
profile-out-of-range = { $what } must be between { $lo } and { $hi }.
profile-field-frame = Frame size (mm)
profile-field-weight = Take-off weight (g)
profile-field-prop = Prop size (inches)
profile-field-blades = Blade count
profile-field-kv = Motor KV
profile-field-cells = Cell count
profile-field-capacity = Battery capacity (mAh)
reason-pack-full = { $cells }S { $chem } full ({ $volts } V per cell)
reason-pack-empty = { $cells }S { $chem } empty ({ $volts } V per cell)
reason-capacity = The pack's capacity, { $mah } mAh: for the remaining-capacity estimate and failsafes
reason-dshot-esc = DShot commands and timing for { $esc } ESCs
power-hover-low = It hovers at { $pct }% throttle, near the bottom of the range: so much power that some motors drop to their minimum when it corrects, and it has little room to do so. A heavier pack, smaller props or lower-KV motors bring the hover up.
power-hover-high = It hovers at { $pct }% throttle: little power left to climb, correct or fight wind. Lighten it or give it more thrust.
power-hover-good = It hovers at { $pct }% throttle, learned in flight: a good margin both ways.
power-tw-low = About { $ratio }:1 thrust to weight: below 2:1 it hovers above half throttle with little margin. A rough estimate; the first flights tell.
power-tw-high = About { $ratio }:1 thrust to weight: it will hover near the bottom of the throttle range, where motors drop to their minimum during corrections. A rough estimate; the first flights tell.
power-tw-ok = About { $ratio }:1 thrust to weight: a usable margin. A rough estimate; the first flights tell.
power-no-weight = Enter the take-off weight to compare the thrust with it, or fly: the drone learns its hover throttle.
change-props = props { $before } → { $after }
change-motors = motors { $before } → { $after } KV
change-battery = battery { $before } → { $after }
change-escs = ESCs { $before } → { $after }
change-weight = take-off weight { $before } → { $after } g
change-frame = frame { $before } → { $after } mm

## Initial tune
reason-notch-enable = Turn on the harmonic notch filter for motor noise; after the reboot, calculate again to set it up for this build
reason-notch-esc = Follow each motor's speed from ESC telemetry
reason-notch-throttle = Follow the throttle (no ESC RPM telemetry)
reason-notch-ref-throttle = The hover throttle: the notch sits at its frequency there and follows the throttle
reason-notch-freq = Estimated hover motor speed { $hz } Hz from { $kv } KV on { $cells }S; the first hover log measures it
reason-notch-freq-floor = Estimated hover motor speed { $hz } Hz from { $kv } KV on { $cells }S; the first hover log measures it. A floor below the motors' speed
reason-notch-bw = Half the frequency, as ArduPilot advises
reason-notch-harmonics = { $blades }-blade props: once per turn and the blade-pass frequency ({ $blades }× the motor speed); takes effect after a reboot
tune-err-prop = Prop size must be between 2 and 40 inches.
tune-err-cells = Cell count must be between 1 and 14.
reason-gyro-filter = Gyro low-pass for { $prop }″ props: larger props are slower and noisier at lower frequencies
reason-rate-filter-large = 10 Hz for props of 13 inches and more (ArduPilot's AutoTune advice)
reason-rate-filter-half = half the gyro filter
reason-fltd = D-term filter: { $why }
reason-fltt = Target filter: { $why }
reason-flte-rp = No error filter on roll and pitch
reason-yaw-fltd = No D-term filter on yaw
reason-yaw-fltt = Yaw target filter at half the gyro filter
reason-yaw-flte = Smooths the yaw error: yaw has little authority
reason-accel = Acceleration limit for { $prop }″ props ({ $value } { $units }); AutoTune refines it
reason-acro-yaw = Acro yaw rate to match the yaw acceleration limit
reason-thr-mix-man = Low throttle-mix priority for the first flights; raise to 0.5 after a good hover
reason-accel-filter = Accelerometer filter for altitude hold
reason-thst-expo = Thrust curve typical for { $prop }″ props
reason-bat-volt-max = { $cells }S { $chem } full ({ $volts } V per cell): keeps the response the same as the pack drains
tune-after-1 = Make a first short hover in AltHold and check the vibration and noise with ArduTune's analysis before going further.
tune-after-2 = Once MOT_THST_HOVER has learned the hover throttle, set { $p } and { $i }.
tune-after-3 = Set ATC_THR_MIX_MAN to 0.5, then tune the filters from a hover log and run AutoTune.

## setup.rs

battery-pack-from-build = from the drone build
setup-level-low = low
setup-level-critical = critical
setup-monitor-configured = configured
setup-action-land = land
setup-sensor-gyro = gyro
setup-sensor-accelerometer = accelerometer
setup-sensor-compass = compass
setup-sensor-barometer = barometer
setup-second-gyro = second gyro
setup-second-accelerometer = second accelerometer
setup-second-compass = second compass
setup-attitude-estimate-ahrs = attitude estimate (AHRS)
setup-checked = Not checked
setup-vehicle-didn-t-report = The vehicle didn't report the parameters this step looks at.
setup-frame-class-set = Frame class is not set
setup-set-frame-class-quad = Set FRAME_CLASS (1 = quad) and FRAME_TYPE, then reboot. Nothing will arm until it is set.
setup-layout-frame-class-frame = { $class_name }, { $v1 } layout (FRAME_CLASS { $c }, FRAME_TYPE { $t })
setup-check-layout-matches-motor = Check the layout matches the motor order diagram for this frame type; ArduTune's Motor test confirms order and direction.
setup-frame-type-y-x = FRAME_TYPE 19 is Y4, not an X quad
setup-y-has-two-motors = Y4 has two motors at the front and two stacked at the back. An earlier ArduTune offered 19 as "BetaFlight X reversed" by mistake: that is 18. Set the frame type that matches your quad (Motor test offers the switch), reboot, and test the motors again.
setup-all-motors-have-output = All { $n } motors have an output
setup-servon-function = SERVOn_FUNCTION 33…
setup-no-output-assigned = No output assigned to { $list }
setup-set-servon-function-outputs = Set SERVOn_FUNCTION on the outputs your ESCs are wired to: 33 for motor 1, 34 for motor 2 and so on.
setup-dshot-esc-protocol = DShot{ $v1 } ESC protocol
setup-no-esc-calibration-needed = No ESC calibration needed, and it allows RPM telemetry.
setup-analog-esc-protocol-pwm = Analog ESC protocol (PWM/OneShot)
setup-needs-esc-calibration-if = Needs ESC calibration. If your ESCs support DShot (most BLHeli_32/AM32/Bluejay ESCs do), DShot600 (MOT_PWM_TYPE = 6) is simpler and enables RPM telemetry.
setup-esc-protocol-mot-pwm = ESC protocol MOT_PWM_TYPE = { $v }
setup-armed-spin-below-minimum = Armed spin ({ $arm }) is not below minimum spin ({ $min })
setup-mot-spin-arm-must = MOT_SPIN_ARM must be lower than MOT_SPIN_MIN so motors idle slower when armed than the lowest flight throttle.
setup-frame-motors = Frame and motors
setup-flight-controller-must-know = The flight controller must know the frame layout and which output drives each motor.
setup-bidirectional-dshot-outputs = Bidirectional DShot on outputs { $v1 }
setup-each-esc-reports-motor = Each ESC reports its motor RPM: the best source for the harmonic notch. It needs a "-bdshot" firmware on some boards.
setup-serial-esc-telemetry = Serial ESC telemetry on { $v1 }
setup-escs-report-rpm-temperature = ESCs report RPM, temperature and current over a telemetry wire.
setup-no-esc-rpm-telemetry = No ESC RPM telemetry
setup-servo-blh-bdmask-set = SERVO_BLH_BDMASK is set but the ESC protocol isn't DShot: bidirectional DShot needs MOT_PWM_TYPE 4-7.
setup-without-rpm-notch-filter = Without RPM the notch filter follows throttle, which is less precise. With DShot ESCs, bidirectional DShot (SERVO_BLH_BDMASK) gives RPM on the same wire.
setup-motor-poles = Motor poles: { $v1 }
setup-must-match-your-motors = Must match your motors (count the magnets on the bell; 5" motors usually have 14), or every RPM reading is wrong.
setup-hover-throttle-mot-thst = the hover throttle (MOT_THST_HOVER)
setup-positive-value = a positive value
setup-harmonic-notch-doesn-t = The harmonic notch doesn't follow the motors: INS_HNTCH_REF is 0, so it stays at { $freq } Hz
setup-ref-turns-tracking-off = REF = 0 turns tracking off in every mode. Set INS_HNTCH_REF to { $how } and reboot.
setup-let-harmonic-notch-follow = Let the harmonic notch follow motor speed (takes effect after a reboot)
setup-harmonic-notch-follows-although = The harmonic notch follows { $v1 } although RPM telemetry is available
setup-ins-hntch-mode-makes = INS_HNTCH_MODE = 3 makes it track ESC RPM. Re-check the filters with a flight log afterwards.
setup-track-motor-rpm-from = Track motor RPM from ESC telemetry
setup-harmonic-notch-filter-off = Harmonic notch filter is off
setup-enable-ins-hntch-enable = Enable it (INS_HNTCH_ENABLE = 1, reboot) and set it up from a hover log with ArduTune's Noise and Filters analysis.
setup-esc-telemetry-rpm = ESC telemetry and RPM
setup-motor-rpm-lets-notch = Motor RPM lets the notch filter remove motor noise precisely, and ESC telemetry shows failing motors.
setup-receiver-signal-present = Receiver signal present
setup-no-receiver-signal = No receiver signal
setup-check-receiver-has-power = { $v1 } Check the receiver has power (often only with the battery connected), is bound (solid LED) and its TX goes to the RX pad of that port.
setup-receiver-input = Receiver input
setup-radio-isn-t-calibrated = The radio isn't calibrated
setup-rc-still-have-default = RC1-4 still have the default 1100-1900 range. Calibrate the radio in a ground station.
setup-radio-calibrated = Radio calibrated
setup-rssi-isn-t-read = RSSI isn't read from the CRSF/ELRS receiver
setup-rssi-type-receiver-protocol = RSSI_TYPE = 3 (receiver protocol) shows real link quality and lets a weak link be noticed.
setup-read-rssi-link-quality = Read RSSI and link quality from the CRSF/ELRS receiver
setup-rssi-off = RSSI is off
setup-set-rssi-type-match = Set RSSI_TYPE to match your receiver if it reports signal strength.
setup-crsf-passthrough-telemetry-yaapu = CRSF passthrough telemetry is on (for the Yaapu script)
setup-needs-generous-elrs-telemetry = It needs a generous ELRS telemetry ratio (1:2 to 1:8); otherwise the radio reports "sensor lost".
setup-flight-modes-channel = Flight modes on channel { $v1 }: { $v2 }
setup-includes-mode-flies-without = Includes a mode that flies without GPS.
setup-every-mode-needs-gps = Every mode needs GPS: add Stabilize or AltHold so you can fly (and arm) without a position fix.
setup-arm-switch-channel = arm switch on channel { $ch }
setup-arm-switch-channel-throttle = arm switch on channel { $ch }, or throttle down and yaw right
setup-ground-station-only = ground station only
setup-throttle-down-yaw-right = throttle down and yaw right
setup-high-now-gps-off = It is high now: the GPS is off.
setup-low-now-gps = It is low now: the GPS is on.
setup-gps-off-switch-channel = GPS off switch on channel { $ch }
setup-high-turns-gps-off = High turns the GPS off (RC{ $ch }_OPTION = 65). { $position }
setup-calibrated-reliable-radio-link = A calibrated, reliable radio link is the first safety system.
setup-receiver-rc-input-pad = Receiver on the RC input pad (no serial port set to RC input).
setup-receiver-serialn-protocol = Receiver on { $v1 } (SERIALn_PROTOCOL = 23).
setup-from-mot-bat-volt = from MOT_BAT_VOLT_MAX/MIN
setup-what-vehicle-does-own = What the vehicle does on its own when the radio, battery or position estimate fails.
setup-radio-failsafe-off = Radio failsafe is off
setup-if-radio-link-lost = If the radio link is lost, the vehicle keeps doing the last thing it was told. FS_THR_ENABLE = 1 returns home (or lands without GPS).
setup-return-home-land-when = Return home or land when the radio link is lost
setup-throttle-failsafe-value-below = Throttle failsafe value { $fs } is not below the lowest throttle { $min }
setup-fs-thr-value-must = FS_THR_VALUE must be at least 10 below RC3_MIN, or the failsafe triggers with the throttle down. Recalibrate the radio or lower FS_THR_VALUE.
setup-radio-failsafe = Radio failsafe is on
setup-ekf-failsafe-off = EKF failsafe is off
setup-fs-ekf-action-lands = FS_EKF_ACTION = 1 lands if the position estimate goes bad.
setup-crash-check-off = Crash check is off
setup-fs-crash-check-disarms = FS_CRASH_CHECK = 1 disarms after a crash so the motors stop.
setup-disarm-automatically-after-crash = Disarm automatically after a crash
setup-return-home = return home
setup-no-action-low-battery = No action on low battery
setup-low-battery-action-set = Low-battery action set but no threshold
setup-set-batt-fs-low = Set BATT_FS_LOW_ACT (2 = return home, 1 = land) and BATT_LOW_VOLT: about 3.5 V per cell for LiPo, 3.1 V for Li-ion, under load. Set MOT_BAT_VOLT_MAX/MIN for your pack and ArduTune can suggest values.
setup-low-battery-failsafe-set = Low-battery failsafe set
setup-battery-s = Battery: { $cells }S { $v1 } ({ $from })
setup-suggested-failsafes-pack-low = Suggested failsafes for this pack: low { $low } V ({ $low_cell } V per cell) → { $rtl_name }, critical { $crit } V ({ $crit_cell } V per cell) → land.
setup-isn-t-set = { $v1 } isn't set
setup-v-v-per-cell = { $v1 } = { $v2 } V is { $per_cell } V per cell: too low for the { $what } level on { $v3 }
setup-v-v-per-cell-2 = { $v1 } = { $v2 } V is { $per_cell } V per cell: it would trigger with a healthy pack
setup-v-v-per-cell-3 = { $v1 } V ({ $v2 } V per cell) is typical for the { $what } level.
setup-failsafe-v-per-cell = { $v1 } failsafe at { $v2 } V per cell
setup-level-v-v-per = { $v1 } level at { $v2 } V ({ $per_cell } V per cell)
setup-nothing-happens-level-warning = Nothing happens at the { $what } level ({ $v1 } = 0, warning only)
setup-makes-vehicle = { $v1 } = { $v2 } makes the vehicle { $name }.
setup-when-battery-reaches-level = { $v1 } when the battery reaches the { $what } level
setup-no-battery-monitor = No battery monitor
setup-battery-voltage-isn-t = Battery voltage isn't measured, so there is no low-battery failsafe. Most flight controllers use BATT_MONITOR = 4 (voltage and current).
setup-voltage-only = voltage only
setup-voltage-current = voltage and current
setup-solder-module = solder-on module
setup-esc-telemetry = ESC telemetry
setup-battery-monitor-batt-monitor = Battery monitor: { $kind } (BATT_MONITOR { $m })
setup-reads-v = It reads { $v } V
setup-connect-flight-battery-if = Connect the flight battery. If it is connected, the voltage pin or multiplier (BATT_VOLT_PIN, BATT_VOLT_MULT) is wrong.
setup-reads-v-2 = It reads { $v } V
setup-compare-voltmeter-battery-adjust = Compare with a voltmeter on the battery; adjust BATT_VOLT_MULT if they differ by more than 0.1 V.
setup-battery-capacity-set = Battery capacity not set
setup-set-batt-capacity-mah = Set BATT_CAPACITY (mAh) so remaining capacity is shown.
setup-battery-monitor = Battery monitor
setup-battery-voltage-drives-low = The battery voltage drives the low-battery failsafe and tells you when to land.
setup-calibrated-accelerometers-compass-give = Calibrated accelerometers and compass give a correct attitude and heading.
setup-accelerometer-calibrated = Accelerometer not calibrated
setup-calibrate-accelerometer-page-six = Calibrate it on the Accelerometer page (six positions), with the vehicle level for the first one.
setup-accelerometer-calibrated-2 = Accelerometer calibrated
setup-compass-disabled = Compass disabled
setup-fine-flying-without-gps = Fine for flying without GPS modes; Loiter, RTL and other GPS modes need a compass.
setup-sensors-calibration = Sensors and calibration
setup-no-compass-found = No compass found
setup-gps-modes-need-compass = GPS modes need a compass. Check the GPS/compass module's I2C wires (SDA, SCL).
setup-compass-used = Compass { $n } ({ $kind }) is not used
setup-compass-calibrated = Compass { $n } ({ $kind }) not calibrated
setup-calibrate-outdoors-battery-mounted = Calibrate outdoors with the battery mounted, away from metal (ArduTune's Compass and GPS page), then reboot.
setup-compass-has-large-offsets = Compass { $n } ({ $kind }) has large offsets ({ $size } of { $max } allowed)
setup-strong-magnetic-interference-near = Strong magnetic interference near it: move it away from power wires and metal, then recalibrate.
setup-compass-calibrated-2 = Compass { $n } ({ $kind }) calibrated
setup-orientation-compass-orient-check = Orientation COMPASS_ORIENT{ $s } = { $orient }: check it matches how the module is mounted (0 = arrow forward, flat).
setup-reported-unhealthy = Reported unhealthy: { $v1 }
setup-reboot-vehicle-still-recalibrate = Reboot with the vehicle still; recalibrate if it persists.
setup-sensors-calibration-2 = Sensors and calibration
setup-raw-gyro-logged-before = Raw gyro logged before and after the filters (INS_RAW_LOG_OPT = { $v1 })
setup-batch-sampler-logs-gyro = Batch sampler logs gyro before and after the filters (INS_LOG_BAT_MASK = { $bat_mask }, INS_LOG_BAT_OPT = { $bat_opt })
setup-batch-sampler-logs-only = The batch sampler logs only after the filters: the noise the filters remove can't be analysed
setup-high-rate-gyro-logging = High-rate gyro logging is off: no noise spectrum for filter tuning
setup-logging-off-log-backend = Logging is off (LOG_BACKEND_TYPE = 0)
setup-set-log-backend-type = Set LOG_BACKEND_TYPE = 1 to log to the SD card.
setup-logging-sd-card = Not logging to an SD card
setup-onboard-flash-mavlink-logging = Onboard flash or MAVLink logging is too small or slow for high-rate gyro logs. Use an SD card (LOG_BACKEND_TYPE = 1) if the board has a slot.
setup-logging-sd-card-fails = Logging to the SD card fails
setup-insert-sd-card-formatted = Insert an SD card formatted FAT32 (32 GB or smaller is safest) and reboot: the card is only detected at power-up. Try another card if it persists.
setup-logging-sd-card-2 = Logging to the SD card
setup-vehicle-reports-logging-healthy = The vehicle reports logging as healthy.
setup-log-bitmask-has-everything = LOG_BITMASK has everything PID tuning needs
setup-attitude-loop-rate-attitude = Attitude at loop rate (ATTITUDE_FAST), PID, IMU, motor outputs and throttle.
setup-log-bitmask-missing = LOG_BITMASK is missing { $v1 }
setup-without-these-step-response = Without these the step response and hover analysis can't run.
setup-enough-noise-spectrum-filter = Enough for the noise spectrum and filter simulation.
setup-needed-noise-filter-analysis = Needed for the noise and filter analysis.
setup-raw-imu-logging-batch = Raw IMU logging and the batch sampler are both on
setup-one-enough-both-make = One is enough; both make logs larger and can drop data.
setup-turn-high-rate-gyro = Turn high-rate gyro logging off when tuning is finished
setup-makes-large-logs-tens = It makes large logs (tens of MB per flight).
setup-logging-while-disarmed = Logging while disarmed is on
setup-useful-setup-fills-sd = Useful for setup; it fills the SD card faster.
setup-logging-tuning = Logging for tuning
setup-filter-pid-tuning-work = Filter and PID tuning work from flight logs: they need gyro data before and after the filters and fast attitude/PID logging.

## battery.rs
battery-pack-s-capacity-mah = The pack's capacity, { $mah } mAh: for the remaining-capacity estimate
battery-low-battery-failsafe-quarter = Low-battery failsafe with a quarter of the pack ({ $low } mAh) left, as well as by voltage
battery-critical-failsafe-pack-mah = Critical failsafe with 15% of the pack ({ $crit } mAh) left
battery-vehicle-has-no-batt = This vehicle has no BATT_VOLT_MULT: its battery monitor doesn't take a voltage multiplier.
battery-vehicle-reads-no-voltage = The vehicle reads no voltage: connect the flight battery first.
battery-v-measured-against-v = { $measured } V measured against { $reported } V read is too far off for a multiplier: check the cell count and the voltmeter.
battery-reads-v-where-voltmeter = Reads { $reported } V where the voltmeter shows { $measured } V
battery-reading-already-matches-voltmeter = The reading already matches the voltmeter.
battery-vehicle-has-no-batt-2 = This vehicle has no BATT_AMP_PERVLT: its battery monitor doesn't take a current scale.
battery-use-flight-least-few = Use a flight of at least a few hundred mAh: the vehicle's count and the charger's both need to be over 100 mAh.
battery-mah-charged-against-mah = { $charged } mAh charged against { $counted } mAh counted is too far off: check the current sensor's wiring and BATT_CURR_PIN.
battery-counted-mah-where-charger = Counted { $counted } mAh where the charger put back { $charged } mAh
battery-count-already-matches-charger = The count already matches the charger.

## logging.rs
logging-ardupilot-s-default-logging = ArduPilot's default logging, enough for everyday flights and crash diagnosis
logging-raw-gyro-logging-off = Raw gyro logging off: it makes logs many times larger
logging-batch-sampler-off-makes = Batch sampler off: it makes logs larger
logging-tuning-logs-fast-attitude = Tuning logs: fast attitude, PIDs and gyro before and after the filters. Logs are large, tens of MB per flight.
logging-normal-logs-pid-fast = Normal logs with the PID and fast attitude data, but no high-rate gyro: enough for PIDs, not for the noise and filter analysis.
logging-normal-logs-enough-everyday = Normal logs: enough for everyday flights and crash diagnosis, not for tuning.
logging-high-rate-gyro-logging = High-rate gyro logging is on, but parts tuning needs are missing.

## readiness.rs (logging parameters)

readiness-imu-raw-off = Turn off IMU_RAW logging, which conflicts with the batch sampler
readiness-add-logging = Add { $list } logging (needed for PID and hover analysis)
readiness-raw-log = Log the primary gyro before and after filtering (4.5+, H7 boards; on F4/F7 boards use INS_LOG_BAT_MASK=1 and INS_LOG_BAT_OPT=4 instead)
readiness-batch-off = Batch sampler off: raw IMU logging is used instead of the batch sampler
readiness-batch-first-imu = Batch-sample the first IMU for noise analysis
readiness-batch-pre-post = Sample gyro before and after filtering

## config.rs
config-set = Not set
config-x-props = X (props in)
config-h-x-props-out = H (X, props out)
config-betaflight-x-props = BetaFlight X (props in)
config-betaflight-x-reversed-props = BetaFlight X (props out)
config-props-front-motors-spin = Props in: the front motors spin towards each other at the top. Props out: away from each other. The motor test confirms it.
config-esc-protocol = ESC protocol
config-dshot-current-blheli-am = DShot600 for current BLHeli_32, AM32 and Bluejay ESCs; Normal PWM for older ones.
config-esc-firmware = ESC firmware
config-lets-ardupilot-reverse-motors = Lets ArduPilot reverse motors in software and read extended telemetry (EDT).
config-motor-outputs = On, motor outputs { $v1 }
config-bidirectional-dshot = Bidirectional DShot
config-escs-report-rpm-signal = The ESCs report RPM on the signal wire, so the noise filter follows the motor speed. Needs ESC firmware that supports it (Bluejay, BLHeli_32, AM32).
config-motor-poles = Motor poles
config-count-magnets-bell-most = Count the magnets in the bell: 14 on most 5-inch motors, 12 on many small ones, 24-28 on large ones. Wrong poles give wrong RPM.
config-spin-when-armed = Spin when armed
config-throttle-motors-idle-once = Throttle the motors idle at once armed. Must be below Spin minimum.
config-spin-minimum = Spin minimum
config-lowest-throttle-flight-high = Lowest throttle in flight: high enough that no motor stops or stutters. About 0.03 above Spin when armed.
config-esc-passthrough = ESC passthrough
config-motor-outputs-2 = On for the motor outputs
config-lets-esc-configuration-tools = Lets ESC configuration tools (AM32 Configurator, esc-configurator.com for Bluejay, BLHeliSuite32) talk to the ESCs through the flight controller. Needs DShot.
config-passthrough-connection = Passthrough connection
config-console-usb-port-telemetry = Console is the USB port. A telemetry radio's MAVLink channel only if you configure the ESCs over the radio.
config-board-orientation = Board orientation
config-how-flight-controller-mounted = How the flight controller is mounted: None when its arrow points forward and it's the right way up. Recalibrate the accelerometer after changing it.
config-battery-monitor = Battery monitor
config-analog-voltage-current-most = Analog Voltage and Current for most flight controllers with a current sensor.
config-escs-motors = ESCs and motors
config-esc-configuration = ESC configuration
config-frame-isn-t-set = The frame isn't set
config-choose-frame-layout-write = Choose the frame and its layout, write them and reboot. Nothing arms until it's set.
config-layout-y-quad = Layout Y4 on a quad
config-y-has-two-motors = Y4 has two motors at the front and two stacked at the back. For a quad with four arms choose X or BetaFlight X (props in), or H or BetaFlight X (props out).
config-only-motors-have-output = Only { $have } of { $n } motors have an output
config-set-servon-function-outputs = Set SERVOn_FUNCTION on the outputs your ESCs are wired to (33 for motor 1, 34 for motor 2…); the motor test then checks the order.
config-bidirectional-dshot-without-dshot = Bidirectional DShot is on without DShot
config-only-works-dshot-protocol = It only works with a DShot protocol: choose DShot300 or DShot600, or turn it off.
config-bidirectional-dshot-covers-outputs = Bidirectional DShot covers outputs { $v1 } but motors are on { $v2 }
config-every-motor-output-should = Every motor output should report RPM, or the noise filter follows only some motors.
config-esc-firmware-set = ESC firmware not set
config-set-ardupilot-can-reverse = With it set, ArduPilot can reverse motor directions in software (no re-soldering) and read extended telemetry.
config-esc-passthrough-without-dshot = ESC passthrough is on without DShot
config-esc-configuration-tools-only = ESC configuration tools only reach the ESCs when the flight controller drives them with DShot.
config-spin-when-armed-isn = Spin when armed ({ $arm }) isn't below Spin minimum ({ $min })
config-ardupilot-refuses-arm-keep = ArduPilot refuses to arm. Keep Spin minimum about 0.03 above Spin when armed.
config-no-battery-monitor = No battery monitor
config-without-there-s-no = Without it there's no battery voltage, no low-battery failsafe and no voltage compensation of the thrust. Most flight controllers measure voltage and current.
config-battery-capacity-set = Battery capacity not set
config-set-pack-s-capacity = Set the pack's capacity so the remaining percentage and the capacity failsafe work.

## serial.rs
serial-gps-receiver-ardupilot-finds = GPS receiver (ArduPilot finds its baud rate itself)
serial-expresslrs-receiver = ExpressLRS receiver
serial-crsf-kbaud-link-quality = CRSF at 420 kbaud, link quality as RSSI, no flight-mode messages to the radio
serial-tbs-crossfire-tracer-receiver = TBS Crossfire / Tracer receiver
serial-crsf-link-quality-rssi = CRSF, link quality as RSSI
serial-digital-video-osd = Digital video OSD
serial-dji-o-o-walksnail = DJI O3/O4, Walksnail or HDZero: MSP DisplayPort OSD
serial-esc-telemetry = ESC telemetry
serial-blheli-am-telemetry-wire = BLHeli/AM32 telemetry wire: RPM, current, temperature
serial-telemetry-radio = Telemetry radio
serial-sik-rfd-radio-mavlink = SiK or RFD900 radio: MAVLink at 57600
serial-mavlink = MAVLink 115200
serial-wifi-bridge-elrs-backpack = WiFi bridge, ELRS backpack or companion computer
serial-turn-port-off = Turn the port off
serial-receiver-signal = receiver: signal
serial-receiver-no-signal = receiver: no signal
serial-receiving-sending = receiving { $v1 }, sending { $v2 }
serial-receiver-rc-input = Receiver (RC input)
serial-rc-input = RC input
serial-displayport-osd = DisplayPort OSD
serial-dji-fpv = DJI FPV
serial-set = { $what } is set on { $v1 }
serial-only-one-port-can = Only one port can have it. Turn it off on the ports where nothing like it is connected.
serial-no-port-set-gps = No port is set for the GPS
serial-gps-turned-but-no = The GPS is turned on but no serial port listens to it. Choose the port it's wired to and set it up as GPS.
serial-gps = the GPS
serial-receiver = the receiver
serial-nothing-arrives-serial = Nothing arrives on SERIAL{ $v1 } ({ $what })
serial-serial-receives-no-data = SERIAL{ $v1 }{ $v2 } receives no data. Check { $what } has power and its TX wire goes to the flight controller's RX pad of this port (TX to RX, RX to TX), or that it isn't wired to another port.
serial-data-arrives-serial-which = Data arrives on SERIAL{ $v1 }, which is off
serial-something-sends-if-you = Something sends { $v1 } to it. If you connected a device there, set the port up for it.
serial-board-has-no-serial = This board has no SERIAL{ $n }.
serial-serial-usb-port-only = SERIAL0 is the USB port: it only does MAVLink.
serial-rc-input-from-receiver = RC input from the receiver
serial-displayport-osd-2 = DisplayPort OSD
serial-esc-telemetry-2 = ESC telemetry
serial-mavlink-telemetry-radio = MAVLink for the telemetry radio
serial-unknown-setup = Unknown setup "{ $id }".
serial-serial-already-has-set = SERIAL{ $other } already has it: set that port to something else (or Nothing) first.
serial-serial-does = SERIAL{ $n } does { $what }
serial-serial = SERIAL{ $n } at { $v1 }
serial-standard-wiring-inverted-tx = Standard wiring: not inverted, TX and RX not swapped
serial-turn-gps-type-detected = Turn the GPS on, type detected automatically
serial-signal-strength-from-receiver = Signal strength from the receiver's link quality
serial-expresslrs-kbaud-no-crsf = ExpressLRS: 420 kbaud, no CRSF mode messages
serial-osd-drawn-video-system = OSD drawn by the video system (MSP DisplayPort)

## gps.rs
gps-rtk-float = RTK float
gps-rtk-fixed = RTK fixed
gps-receiver-default = receiver default
gps-gps-off = The GPS is off ({ $v1 } = 0)
gps-without-gps-only-stabilize = Without GPS only Stabilize, AltHold and other modes that don't need a position work, and there's no return home. If it was turned off because of spoofing, turn it back on where the GPS can be trusted.
gps-turn-gps-type-detected = Turn the GPS on, type detected automatically (after a reboot)
gps-no-serial-port-set = No serial port is set for a GPS: set up the port the GPS is wired to as GPS (Serial ports), then reboot.
gps-nothing-answers-check-wiring = Nothing answers{ $v1 }. Check the wiring (GPS TX to the flight controller's RX, RX to TX, 5 V and ground) and that the GPS gets power: its LED usually blinks. ArduPilot finds the baud rate by itself.
gps-gps-isn-t-detected = GPS { $n } isn't detected
gps-gps-uses-only-one = GPS { $n } uses only one satellite system ({ $v1 } satellites)
gps-more-systems-galileo-beidou = More systems (Galileo, BeiDou, GLONASS) give more satellites and a steadier position. Leaving the choice to the receiver uses its default, which is several systems on current u-blox modules.
gps-use-receiver-s-default = Use the receiver's default satellite systems
gps-puts = {" "}and puts it at { $la }, { $lo }
gps-gps-says-vehicle-moves = The GPS says the vehicle moves at { $v1 } m/s while it stands still: spoofed or faulty
gps-gps-reports-m-s = The GPS reports { $v1 } m/s{ $at }. If that isn't where the vehicle is, the receiver gets fake satellite signals. The EKF tilts its attitude to explain the false speed, in every flight mode: don't fly like this. To fly here, turn the GPS off (below), reboot and fly Stabilize or AltHold, or put the GPS on a switch.
gps-gps-puts-vehicle-km = The GPS puts the vehicle { $km } km from where it was last seen
gps-gps-was-trusted-now = On { $v1 } the GPS was trusted at { $v2 }, { $v3 }; now it says { $la }, { $lo }. If you didn't travel there, the GPS is spoofed: turn it off or put it on a switch. If the vehicle really is here, say so and ArduTune remembers the new place.
gps-hdop-above-ardupilot-asks = HDOP { $v1 } is above the { $hdop_good } ArduPilot asks for
gps-arming-position-modes-loiter = Arming in position modes (Loiter, PosHold, RTL, Auto) is refused until it drops. Wait for more satellites, with a clear view of the sky.
gps-position-accuracy-m = Position accuracy is { $v1 } m
gps-position-modes-drift-inaccurate = Position modes drift with an inaccurate GPS. Give it a few minutes and a clear view of the sky.
gps-no-d-fix-after = No 3D fix after five minutes
gps-waiting-d-fix = Waiting for a 3D fix
gps-outdoors-clear-sky-fix = Outdoors with a clear sky a fix takes a minute or two. Check the GPS has a view of the sky (not under carbon or near the video transmitter), and that the right satellite systems are on.
gps-usually-under-minute-outdoors = Usually under a minute outdoors with a clear view of the sky; a cold start can take a few minutes. Indoors it won't get one.
gps-horizontal-position = Horizontal position
gps-ekf-reports-gps-glitch = The EKF reports a GPS glitch
gps-gps-position-jumped-away = The GPS position jumped away from where the EKF expected it, so the EKF stopped trusting it for now. Often multipath near buildings or interference; repeated glitches on a still vehicle point to spoofing or a bad antenna position.
gps-ekf-rejects-gps = The EKF rejects the GPS { $v1 }
gps-test-ratio-above-gps = Its test ratio is above 1: the GPS disagrees with what the other sensors say. On a still vehicle that means a bad or spoofed GPS.
gps-ardupilot-doesn-t-configure = ArduPilot doesn't configure the GPS (GPS_AUTO_CONFIG = 0)
gps-update-rate-satellite-systems = The update rate and satellite systems below then come from the receiver's own saved settings, not from these parameters.
gps-receiver-type = Receiver type
gps-satellite-systems = Satellite systems
gps-update-rate = Update rate
gps-antenna-offset-forward = Antenna offset forward
gps-antenna-offset-right = Antenna offset right
gps-antenna-offset-down = Antenna offset down
gps-ardupilot-configures-receiver = ArduPilot configures the receiver
gps-hdop-arm-position-modes = HDOP to arm in position modes
gps-two-gps = With two GPS
gps-main-gps = Main GPS

## motors.rs
motors-vehicle-has-no-frame = This vehicle has no FRAME_TYPE.
motors-ardutune-only-switches-between = ArduTune only switches between a layout and its reversed version (FRAME_TYPE { $now } has none as { $frame_type }).
motors-matches-motors-turn-other = { $name }: matches motors that turn the other way (takes effect after a reboot)
motors-spin-cw = clockwise
motors-spin-ccw = counter-clockwise
motors-front = front
motors-front-right = front right
motors-right = right
motors-back = back
motors-left = left
motors-back-right = back right
motors-back-left = back left
motors-front-left = front left
motors-set-frame-class-quad = Set FRAME_CLASS (1 = quad) and FRAME_TYPE first, then reboot.
motors-frame-type-y-two = FRAME_TYPE 19 is Y4: two motors at the front and two stacked at the back, mixed differently from an X. A quad with four arms flown like this can flip or spin on take-off. Earlier ArduTune versions offered 19 as "BetaFlight X reversed" by mistake: that is 18. Switch to the frame type that matches your quad, reboot, and run the motor test again.
motors-ardutune-knows-expected-motor = ArduTune knows the expected motor layout for quads only.
motors-expected-results-motor-tests = Expected results for { $n } motor tests.
motors-nothing-spun-test = Nothing spun for test { $v1 }
motors-check-battery-connected-escs = Check the battery is connected (ESCs need it), the ESC's signal wire and that the output has a motor function (SERVOn_FUNCTION). Then test again.
motors-result-names-motor-position = A result names a motor position that doesn't exist.
motors-two-tests-spun-motor = Two tests spun the { $v1 } motor
motors-each-test-spins-one = Each test spins one motor, so one of the answers is wrong. Run the tests again and watch closely.
motors-motor-has-no-output = Motor { $v1 } has no output assigned (SERVOn_FUNCTION { $v2 }).
motors-test-spun-motor-instead = Test { $v1 } spun the { $v2 } motor instead of the { $v3 } one
motors-output-wired-motor-should = Output { $output } is wired to the { $v1 } motor: it should drive motor { $v2 } (SERVO{ $output }_FUNCTION = { $v3 }).
motors-motor-spins-should-spin = The { $v1 } motor spins { $v2 }; it should spin { $v3 }
motors-reverse-software-output-servo = Reverse it in software (output { $output } in SERVO_BLH_RVMASK), or swap any two of its three motor wires.
motors-swap-any-two-three = Swap any two of its three motor wires, or reverse it in the ESC configurator.
motors-direction-motor-recorded = Direction of the { $v1 } motor not recorded
motors-output-drives-motor-motor = Output { $output } drives the motor at the motor { $motor } position
motors-every-motor-turns-other = Every motor turns the other way: this build is { $name }
motors-frame-type-so-ardupilot = FRAME_TYPE is { $v1 } ({ $v2 }), so ArduPilot would steer yaw backwards and the vehicle would spin on take-off. Set FRAME_TYPE = { $to } and reboot. If you meant the other direction, reverse all four motors instead and turn the propellers over.
motors-matches-way-motors-turn = { $name }: matches the way the motors turn (takes effect after a reboot)
motors-reverse-motor-output-takes = Reverse the motor on output { $list } (takes effect after a reboot)
motors-every-motor-right-place = Every motor is in the right place and spins the right way
motors-fit-propellers-match-each = Fit the propellers to match: each prop's leading edge (the higher side) leads in its motor's direction. A wrong prop pushes air up.
motors-ardutune-can-fix-software = ArduTune can fix this in software
motors-run-motor-test-again = { $names }. Run the motor test again afterwards to confirm.

## rc.rs
rc-pos-mode-switch = mode switch's mode
rc-pos-keep = no change
rc-pos-off = off
rc-pos-disarm = disarm
rc-pos-arm = arm
rc-pos-arm-airmode = arm, AirMode on
rc-pos-motors-allowed = motors allowed
rc-pos-motors-stopped = motors stopped
rc-pos-gps-on = GPS on
rc-pos-gps-off = GPS off
rc-pos-fence-off = fence off
rc-pos-fence-on = fence on
rc-pos-release = release
rc-pos-grab = grab
rc-pos-photo = take a photo
rc-pos-parachute-off = parachute off
rc-pos-parachute-armed = parachute armed
rc-pos-parachute-release = release parachute
rc-pos-sources-1 = sources set 1
rc-pos-sources-2 = sources set 2
rc-pos-sources-3 = sources set 3
rc-knob-s-lowest-value = The knob's lowest value has to be below its highest.
rc-firmware-has-no-transmitter = This firmware has no transmitter tuning (TUNE).
rc-channel-already-tuning-knob = Channel { $other } is already the tuning knob: remove it there first.
rc-knob-tunes = The knob tunes { $name }
rc-value-knob-all-way = Value with the knob all the way down
rc-value-knob-all-way-2 = Value with the knob all the way up
rc-flight-mode = Flight mode
rc-radio-failsafe-value-s = The radio failsafe value ({ $fs } µs) is not below the lowest throttle ({ $min } µs)
rc-failsafe-would-trigger-throttle = The failsafe would trigger with the throttle down. Set FS_THR_VALUE about 10 µs below RC throttle minimum, or recalibrate.
rc-radio-isn-t-calibrated = The radio isn't calibrated
rc-sticks-still-have-default = The sticks still have the default 1100-1900 µs range: calibrate the radio below.
rc-channel-didn-t-move = Channel { $v1 } didn't move through its range: move every stick to all its ends, then try again.
rc-channel-lowest = Channel { $ch } lowest
rc-channel-highest = Channel { $ch } highest
rc-channel-centre = Channel { $ch } centre
rc-radio-failsafe-below-new = Radio failsafe below the new lowest throttle

## switch.rs
switch-pos-up = up
switch-pos-down = down
switch-channel-doesn-t-exist = Channel { $ch } doesn't exist: ArduPilot reads channels 1-16.
switch-channel-stick-roll-pitch = Channel { $ch } is a stick (roll, pitch, throttle or yaw).
switch-channel-selects-flight-mode = Channel { $ch } selects the flight mode (FLTMODE_CH).
switch-vehicle-has-no-rc = This vehicle has no RC{ $ch }_OPTION.
switch-channel-already-does-rc = Channel { $ch } already does "{ $v1 }" (RC{ $ch }_OPTION = { $o }).
switch-no-radio-input-turn = No radio input: turn the transmitter on (and the receiver: many boards only power it from the battery).
switch-no-switch-moved-flip = No switch moved. Flip the switch from one end to the other a few times while ArduTune watches.
switch-choose-another-switch = { $why } Choose another switch.
switch-several-channels-moved-flip = Several channels moved ({ $v1 }): flip only the one switch.
switch-vehicle-has-no-rc-2 = This vehicle has no RC{ $ch }_OPTION.
switch-channel-no-longer-does = Channel { $ch } no longer does "{ $v1 }"
switch-channel-turns-gps-off = Channel { $ch } turns the GPS off when high, on when low
switch-channel = Channel { $ch }: { $v1 }
switch-two-positions-need-two = The two positions need two different channels.
switch-switch-channel-high = Switch { $pos } (channel { $ch } high): { $v1 }

## Extra single-word messages (config, gps, serial)
config-off = Off
config-capacity = Capacity
config-group-frame = Frame
config-group-board = Board
config-group-battery = Battery
gps-fix-none = no GPS
gps-fix-no-fix = no fix
gps-fix-2d = 2D fix
gps-fix-3d = 3D fix
gps-fix-other = fix
gps-ratio-velocity = Velocity
gps-ratio-height = Height
gps-ratio-compass = Compass
gps-group-general = General
serial-nothing = Nothing
serial-nothing-lower = nothing

## arming.rs
arming-no-rc-receiver-signal = No RC receiver signal
arming-power-receiver-many-boards = Power the receiver (many boards only power it from the battery), check it's bound (solid LED) and that its TX wire goes to the RX pad of the serial port set to RC input (SERIALn_PROTOCOL = 23).
arming-arming-which-needs-gps = Arming in { $v1 }, which needs a GPS position
arming-switch-stabilize-althold-arm = Switch to Stabilize or AltHold to arm without a GPS fix.
arming-most-likely-caused-false = Most likely caused by the false GPS data (see above): don't recalibrate anything for this. Once the GPS is right (or turned off) and the vehicle rebooted, check again. { $v1 }
arming-compass-reading-doesn-t = The compass reading doesn't match the Earth's field here
arming-two-attitude-estimates-disagree = The two attitude estimates disagree
arming-accelerometer-gyro-check-failed = Accelerometer or gyro check failed
arming-flight-controller-thinks-radio = The flight controller thinks a radio calibration is running
arming-radio-check-failed = Radio check failed
arming-logging-sd-card-failed = Logging to the SD card failed
arming-no-usable-gps-position = No usable GPS position
arming-battery-check-failed = Battery check failed
arming-safety-switch-4 = The safety switch is on
arming-motor-frame-setup-check = Motor or frame setup check failed
arming-throttle-check-failed = Throttle check failed
arming-compass-orient-so-gps = {" "}COMPASS_ORIENT is 0, so the GPS/compass arrow must point forward.
arming-compass-orient-check-matches = {" "}COMPASS_ORIENT is { $o }; check it matches how the compass is mounted.
arming-reboot-vehicle-level-still = Reboot with the vehicle level and still. A bad compass can also tilt the EKF's attitude, so fix any compass problem first. If it persists, calibrate the accelerometers.
arming-calibrate-accelerometers-vehicle-level = Calibrate the accelerometers (with the vehicle level for the level step) and reboot. "Inconsistent" errors that remain after that point to a faulty IMU or heavy vibration on the bench.
arming-close-any-ground-station = Close any ground station radio calibration page (Mission Planner, QGroundControl), then reboot the flight controller.
arming-calibrate-radio-ground-station = Calibrate the radio in a ground station and check the throttle failsafe value (FS_THR_VALUE) is below the lowest throttle your transmitter sends.
arming-insert-sd-card-formatted = Insert an SD card formatted FAT32 (32 GB or smaller is safest) and reboot: the card is only detected at power-up. If it still fails, try another card.
arming-connect-flight-battery-if = Connect the flight battery. If it is connected and charged, check the battery monitor (BATT_MONITOR, voltage calibration) and the arming voltage (BATT_ARM_VOLT).
arming-press-safety-switch-gps = Press the safety switch on the GPS until its LED is solid, or turn the switch off with BRD_SAFETY_DEFLT = 0 if there is none.
arming-check-frame-class-frame = Check FRAME_CLASS and FRAME_TYPE, the motor outputs (SERVOn_FUNCTION) and the ESC protocol (MOT_PWM_TYPE).
arming-put-throttle-stick-all = Put the throttle stick all the way down before arming.
arming-see-ardupilot-s-pre = See ArduPilot's pre-arm check documentation for this message.
arming-rtk-float = RTK float
arming-rtk-fixed = RTK fixed
arming-serial-baud = SERIAL{ $n } ({ $v1 } baud)
arming-towards = {" "}towards { $c }°
arming-puts-m-altitude = {" "}and puts it at { $lat }, { $lon }, { $alt } m altitude
arming-gps-says-vehicle-moving = The GPS says the vehicle is moving at { $speed } m/s while it stands still: spoofed or faulty GPS
arming-turn-gps-off-ekf = Turn the GPS off: the EKF stops using its false position and speed (after a reboot)
arming-land-when-radio-link = Land when the radio link is lost (return home needs GPS)
arming-land-battery-return-home = Land at { $what } battery (return home needs GPS)
arming-gps-turned-off-gps = The GPS is turned off (GPS1_TYPE = 0)
arming-set-gps-type-gps = Set GPS1_TYPE (GPS_TYPE before 4.6) to 1 (auto) and reboot.
arming-no-serial-port-set = No serial port is set up for a GPS
arming-find-which-serialn-your = Find which SERIALn your GPS is wired to (the board's documentation maps UART pads to SERIAL numbers), set SERIALn_PROTOCOL = 5 and reboot.
arming-check-can-wiring-can = Check the CAN wiring and that the CAN port is enabled for DroneCAN (CAN_P1_DRIVER = 1, CAN_D1_PROTOCOL = 1), then reboot.
arming-no-gps-detected = No GPS detected{ $on }
arming-on-ports = {" "}on { $ports }
arming-common-causes-indoors-under = Common causes: indoors or under a roof, the module just powered up (the first fix can take several minutes, longer after storage or a long trip), or interference from a video transmitter, USB 3 devices or the flight controller itself: try with the VTX off and the GPS raised away from other electronics.
arming-gps-connected-but-sees = The GPS is connected but sees no satellites
arming-go-outside-clear-view = Go outside with a clear view of the sky and wait a few minutes. { $interference }
arming-gps-sees-satellite-but = { $sats ->
    [one] The GPS sees { $sats } satellite but has no fix yet
   *[other] The GPS sees { $sats } satellites but has no fix yet
}
arming-wait-clear-view-sky = Wait with a clear view of the sky. { $interference }
arming-only-d-fix = Only a 2D fix
arming-d-fix-needs-more = A 3D fix needs more satellites. { $interference }
arming-fix-accurate-enough-yet = The fix is not accurate enough yet (HDOP { $v1 })
arming-ardupilot-wants-hdop-below = ArduPilot wants HDOP below { $v1 } (GPS_HDOP_GOOD). Wait a little longer with a clear sky view.
arming-gps-has-fix-but = The GPS has a fix but the position estimate isn't ready
arming-wait-minute-ekf-settle = Wait a minute for the EKF to settle. If a compass problem is listed, fix it first.
arming-throttle-input-s-below = Throttle input ({ $thr } µs) is below the failsafe value
arming-recalibrate-radio-lower-fs = Recalibrate the radio, or lower FS_THR_VALUE below your transmitter's lowest throttle.
arming-throttle-isn-t-bottom = The throttle isn't at the bottom ({ $thr } µs, minimum { $min })
arming-put-throttle-stick-all-2 = Put the throttle stick all the way down to arm. If it is down, recalibrate the radio.
arming-reported-unhealthy = Reported unhealthy: { $v1 }
arming-these-usually-match-problems = These usually match the problems above; fixing those clears them.
arming-now-switch-off-again = {" "}It is on now: switch it off and on again, because arming needs the change.
arming-off-now = {" "}It is off now.
arming-arm-switch-channel-flip = Arm switch on channel { $ch }: flip it from low to high.{ $position }
arming-sticks-throttle-down-yaw = Sticks: throttle down and yaw right for 2 s (disarm by switch or ground station).
arming-sticks-throttle-down-yaw-2 = Sticks: throttle down and yaw right for 2 s to arm, yaw left to disarm.
arming-no-arm-switch-stick = No arm switch or stick arming is set up: arm from a ground station.

## arming.rs sensors
arming-sensor-gyro = gyro
arming-sensor-accelerometer = accelerometer
arming-sensor-compass = compass
arming-sensor-barometer = barometer
arming-sensor-gps = GPS
arming-sensor-motors = motor outputs
arming-sensor-rc = RC receiver
arming-sensor-gyro2 = second gyro
arming-sensor-accel2 = second accelerometer
arming-sensor-compass2 = second compass
arming-sensor-ahrs = attitude estimate (AHRS)
arming-sensor-logging = logging
arming-sensor-battery = battery
arming-sensor-proximity = proximity sensor

## Compass calibration advice (link crate)
compass-advice-fit = The readings didn't fit a clean sphere: usually metal or current-carrying wires nearby, or the vehicle wasn't turned through every direction. Move away from steel, desks and cars and try again, slowly.
compass-advice-radius = The measured field strength is wrong for your location: strong interference (battery leads, motors, steel nearby) or a faulty compass. Calibrate away from metal; if it persists, move the compass away from power wiring.
compass-advice-orientation = The compass seems mounted at a different angle than COMPASS_ORIENT says. Check the GPS/compass module's arrow points forward, or let ArduPilot detect it (COMPASS_AUTO_ROT = 2) and calibrate again.
compass-advice-offsets = The offsets are too large: something magnetic sits close to the compass. Move the compass away from the battery, power leads and motors.
compass-advice-scaling = The axes scale very differently: usually interference during the calibration. Try again away from metal.
compass-advice-large-offsets = Calibrated, but the offsets are large (over 600): a magnetic part or power wire sits close to the compass and may disturb it in flight as current changes.

## autotune.rs
autotune-vehicle-has-starting-values = The vehicle has the starting values for { $v1 }-inch props.
autotune-value-s-differ-from = { $v1 } value(s) differ from the starting values for { $v2 }-inch props.
autotune-enter-prop-size-compare = Enter the prop size to compare with the starting values.
autotune-starting-values = Starting values
autotune-noise-filter = Noise filter
autotune-harmonic-notch-filter = The harmonic notch filter is on.
autotune-fly-hover-open-log = Fly a hover, open its log and set the harmonic notch from it (Filters).
autotune-optional-quick-first-tune = Optional: a quick first tune of the rate gains while hovering, before AutoTune.
autotune-hover-mode-loiter-althold = A hover mode (Loiter or AltHold) and AutoTune are on switches: ready to fly the tune.
autotune-put-loiter-althold-autotune = Put Loiter or AltHold, and AutoTune, on switches (checks below).
autotune-check-result = Check the result
autotune-open-autotune-flight-s = Open the AutoTune flight's log: what was saved, and the step response before and after (PIDs).
autotune-neither-loiter-nor-althold = Neither Loiter nor AltHold is on the flight mode switch
autotune-autotune-started-from-hover = AutoTune is started from a hover that holds its height. From Loiter (or PosHold) it also holds position, so it doesn't drift with the wind while it twitches; AltHold works without GPS. Set a mode switch position to one of them (RC channels page).
autotune-loiter-isn-t-flight = Loiter isn't on the flight mode switch
autotune-started-from-althold-autotune = Started from AltHold, AutoTune doesn't hold position: it drifts with the wind and every correction pauses it, which makes the tune longer. Started from Loiter (or PosHold) with a good GPS fix, it holds position itself.
autotune-autotune-isn-t-switch = AutoTune isn't on a switch
autotune-put-autotune-two-three = Put AutoTune on a two- or three-position switch: high starts the tune, low stops it and brings back the old gains.
autotune-harmonic-notch-filter-off = The harmonic notch filter is off
autotune-autotune-pushes-gains-high = AutoTune pushes the gains as high as the noise allows. Without the notch, motor noise limits them, or the tune oscillates. Set it from a hover log first.
autotune-battery-voltage-compensation-off = Battery voltage compensation is off
autotune-without-gains-autotune-finds = Without it the gains AutoTune finds on a full pack are too strong on an empty one. Initial tune sets MOT_BAT_VOLT_MAX and MOT_BAT_VOLT_MIN from the pack.
autotune-thrust-curve-doesn-t = The thrust curve doesn't match the prop size
autotune-wrong-mot-thst-expo = A wrong MOT_THST_EXPO makes the motors respond unevenly across the throttle range, which AutoTune can't tune around. Initial tune sets it.
autotune-spin-minimum-very-low = Spin minimum is very low
autotune-autotune-s-twitches-drop = AutoTune's twitches drop some motors to minimum; below about 0.05 they can stall or desync. Raise MOT_SPIN_MIN (Frame and hardware).
autotune-hz-props-inches-more = 10 Hz for props of 13 inches and more (ArduPilot's AutoTune advice)
autotune-rate-filters-above-hz = Rate filters are above 10 Hz for large props
autotune-ardupilot-s-autotune-page = ArduPilot's AutoTune page asks for 10 Hz roll and pitch target and D filters on props of 13 inches and more.
autotune-hovers-near-bottom-throttle = It hovers near the bottom of the throttle range
autotune-learned-hover-throttle-mot = The learned hover throttle is { $v1 } (MOT_THST_HOVER). AutoTune's twitches then drive some motors to the minimum, where they respond slowly or stop, and the controller has little room left. Heavier batteries, smaller props or lower-KV motors bring the hover up; at least make sure MOT_SPIN_MIN keeps every motor turning firmly.
autotune-switch-tuning-logs-autotune = Switch to tuning logs for the AutoTune flight
autotune-them-log-shows-step = With them, the log shows the step response before and after, and the noise, so the tune can be checked. Switch back to normal logs when tuning is finished.
autotune-large-more-flexible-frame = 0.075 for a large, more flexible frame
autotune-ardupilot-s-default = ArduPilot's default 0.1
autotune-roll-pitch-yaw = Roll, pitch and yaw
autotune-large-props-gentler-autotune = Large props: a gentler AutoTune (0.075), and the tune may need more than one pack. If a pack doesn't last the whole tune, tune one axis per flight: set Axes to Roll, fly and save, then Pitch, then Yaw.
autotune-ardupilot-s-defaults-suit = ArduPilot's defaults suit this size: full aggressiveness and all three axes in one flight (about 5-10 minutes of twitching).
autotune-enter-prop-size-settings = Enter the prop size for settings that suit the vehicle.
autotune-softer-response-if-tune = Softer response if the tune feels too stiff (keep the high value on small aerobatic quads)
autotune-softer-yaw-if-feels = Softer yaw if it feels too stiff
autotune-yaw-i-tenth-yaw = Yaw I at a tenth of yaw P
autotune-less-pitch-overshoot-althold = Less pitch overshoot in AltHold on large props, after a good tune
autotune-turn-quiktune = Turn QuikTune on
autotune-tune-roll-pitch-yaw = Tune roll, pitch and yaw
autotune-turn-lua-scripting-after = Turn Lua scripting on (after a reboot), to run the QuikTune script

## compare.rs
compare-after-filter-changes = {" "}after the filter changes
compare-after-filters = after the filters
compare-gyro-noise = Gyro noise { $what }: { $a } → { $b } deg/s ({ $p }%){ $why }.
compare-vibration = Vibration: { $a } → { $b } m/s² ({ $p }%).
compare-axis-roll = roll
compare-axis-pitch = pitch
compare-axis-yaw = yaw
compare-axis-roll-cap = Roll
compare-axis-pitch-cap = Pitch
compare-axis-yaw-cap = Yaw
compare-before-filters = before the filters
compare-after-gain-changes = {" "}after the { $v1 } gain changes
compare-overshoot = { $v1 } overshoot: { $a }% → { $b }%{ $why }.
compare-delay-ms = { $v1 } delay: { $a } → { $b } ms{ $v2 }.
compare-rise-time-ms = { $v1 } rise time: { $a } → { $b } ms{ $why }.
compare-now-oscillates-hz = { $v1 } now oscillates at { $f } Hz{ $why }.
compare-oscillation-hz-gone = The { $v1 } oscillation at { $f } Hz is gone{ $why }.
compare-hover-throttle-different-pack = Hover throttle: { $v1 }% → { $v2 }% (a different pack, payload or props, or the battery's charge).
compare-motor-balance-outputs-apart = Motor balance: outputs { $a }% → { $b }% apart (a moved battery or payload shifts it).
compare-flight-includes-autotune-step = This flight includes AutoTune; its step response comes from the parts flown outside AutoTune.
compare-no-clear-difference-from = No clear difference from the reference flight.
compare-pick-least-two-flights = Pick at least two flights to compare.

## Flight history (app)
history-not-a-log = { $path } is not a log in ArduTune's logs folder.
history-unknown-fc = Unknown flight controller

## plot.rs
plot-noise-title = Gyro noise spectrum (all axes, { $selection })
plot-peak-motor = { $n }× motor
plot-peak-fixed = fixed
plot-peak-control = control band
plot-peak-label = { $f } Hz { $what }
plot-tradeoff-title = Trade-off: delay at { $hz } Hz vs noise left above 45 Hz
plot-incl-autotune = {" "}(incl. AutoTune)
plot-overshoot = { $label }: overshoot { $pct }%{ $note }
plot-after-filters = after filters
plot-before-filters = before filters
plot-flight = { $label } ({ $what })
plot-flight-reference = { $label }, reference ({ $what })
plot-frequency = Frequency (Hz)
plot-before = Before filters
plot-after = After filters
plot-motor-harmonic = Motor harmonic (notched)
plot-spectrogram = Spectrogram before filters (line: motor speed)
plot-time-s = Time (s)
plot-time-ms = Time (ms)
plot-rate-target = Rate / target
plot-power = Power (dB)
plot-db = dB re (°/s)²/Hz
plot-delay = Delay (degrees of phase)
plot-noise-rms = Noise (°/s RMS)
plot-filters-title = Gyro noise through the filters (all axes)
plot-pid-title = Rate-loop step response (response to a unit step in target rate)
plot-noise-overlay-title = Gyro noise by flight (dashed lines: each flight's notch)
plot-steps-overlay-title = Step response by flight
plot-recorded = Recorded noise (before filters)
plot-logged-after = Logged after filters
plot-sim-current = Simulated: current settings
plot-sim-recommended = Simulated: recommended
plot-sim-quieter = Simulated: quieter
plot-current = Current
plot-recommended = Recommended
plot-quieter = Quieter
plot-axis-roll = roll
plot-axis-pitch = pitch
plot-axis-yaw = yaw

## readiness.rs
readiness-log = not in log
readiness-copter-firmware-detected = Copter firmware detected.
readiness-firmware-older-than-some = Firmware older than 4.3: some filter and logging options are missing. Updating is recommended.
readiness-firmware-vehicle-type-unknown = Firmware { $v1 }.{ $v2 }.{ $v3 } (vehicle type unknown)
readiness-could-confirm-arducopter-log = Could not confirm this is an ArduCopter log; results assume a multicopter.
readiness-copter-log = Not a Copter log: { $v1 }
readiness-ardutune-targets-multicopters-checks = ArduTune targets multicopters; checks may not apply to this vehicle.
readiness-firmware-version-found = Firmware version not found
readiness-log-has-no-firmware = The log has no firmware banner (MSG) or VER message; parameter advice may not match your version.
readiness-flight-found = Flight not found
readiness-no-arming-events-motor = No arming events or motor output found; analysing the whole log as if it were flight.
readiness-armed-s-period-s = Armed for { $flight_s } s in { $v1 } period(s)
readiness-motors-running-s-period = Motors running for { $flight_s } s in { $v1 } period(s)
readiness-enough-flight-time-analyse = Enough flight time to analyse.
readiness-short-flight-aim-least = Short flight: aim for at least 60 s in the air.
readiness-arming-isn-t-recorded = Arming isn't recorded in this log, so flight was found from motor output. { $detail }
readiness-messages-were-dropped-while = { $dropped } messages were dropped while logging (SD card too slow or log rate too high)
readiness-corrupt-bytes-skipped = { $v1 } corrupt bytes skipped
readiness-messages-unreadable-formats = { $v1 } messages with unreadable formats
readiness-corrupt-messages-dropped = { $v1 } corrupt messages dropped
readiness-file-ends-mid-message = the file ends mid-message
readiness-log-intact = Log is intact
readiness-messages-read = { $v1 } messages read.
readiness-log-has-gaps-damage = Log has gaps or damage
readiness-no-vibration-data-vibe = No vibration data (VIBE)
readiness-enable-imu-bit-log = Enable the IMU bit in LOG_BITMASK. Vibration must be checked before tuning.
readiness-vibration-data-empty = Vibration data empty
readiness-vibe-has-no-samples = VIBE has no samples during flight.
readiness-vibration-within-limits = Vibration is within limits.
readiness-vibration-elevated-check-prop = Vibration is elevated: check prop balance and flight controller mounting before tuning.
readiness-vibration-too-high-tune = Vibration is too high to tune reliably: fix props, motors or mounting first.
readiness-vibration-m-s-th = Vibration { $level } m/s² ({ $axis }, 95th percentile)
readiness-clipping-checked = Clipping not checked
readiness-no-vibe-data = No VIBE data.
readiness-clipping-checked-2 = Clipping not checked
readiness-no-clip-counter-vibe = No clip counter in VIBE.
readiness-no-accelerometer-clipping = No accelerometer clipping
readiness-accelerometer-clipped-times = Accelerometer clipped { $n } times
readiness-accelerometer-hit-limit-vibration = The accelerometer hit its limit: vibration spikes or hard landings. Fix before tuning.
readiness-raw-gyro-logging = Raw gyro logging at { $v1 }
readiness-pre-post-filter-gyro = Pre- and post-filter gyro data present: ready for noise analysis and filter verification.
readiness-pre-filter-gyro-only = Pre-filter gyro only. Set INS_RAW_LOG_OPT bit 3 to also log post-filter data for verifying filters.
readiness-pre-post-filter-batches = Pre- and post-filter batches present.
readiness-only-post-filter-batches = Only post-filter batches: fine for verifying filters, but noise analysis needs pre-filter data (INS_LOG_BAT_OPT=4).
readiness-pre-filter-batches-only = Pre-filter batches only. INS_LOG_BAT_OPT=4 adds post-filter data for verifying filters.
readiness-batch-sampler-logged-no = Batch sampler logged no gyro data
readiness-set-ins-log-bat = Set INS_LOG_BAT_MASK=1.
readiness-batch-sampled-gyro-batches = Batch-sampled gyro: { $gyro_batches } batches at { $v1 }
readiness-no-high-rate-gyro = No high-rate gyro data
readiness-noise-analysis-needs-raw = Noise analysis needs raw IMU logging (INS_RAW_LOG_OPT) or the batch sampler (INS_LOG_BAT_MASK). See the recommended parameters.
readiness-sample-rate-too-low = Sample rate is too low: noise above { $v1 } Hz is invisible or aliased.
readiness-only-noise-below-hz = Only noise below { $v1 } Hz can be seen. { $note }
readiness-altitude-held-no-manoeuvres = altitude held, no manoeuvres
readiness-steady-throttle = steady throttle
readiness-hover-checked-no-ctun = Hover not checked (no CTUN data)
readiness-enable-ctun-bit-log = Enable the CTUN bit in LOG_BITMASK so steady hover can be found.
readiness-s-steady-hover = { $hover_s } s of steady hover ({ $method })
readiness-enough-steady-hover-clean = Enough steady hover for a clean noise spectrum.
readiness-some-hover-found-s = Some hover found; 30-60 s of hands-off hover gives a cleaner spectrum.
readiness-no-steady-hover-found = No steady hover found. Hover hands-off for 30-60 s in AltHold.
readiness-esc-rpm-telemetry-available = ESC RPM telemetry available
readiness-best-source-harmonic-notch = Best source for the harmonic notch (INS_HNTCH_MODE=3, ESC telemetry): tracks each motor.
readiness-rpm-sensor-available = RPM sensor available
readiness-harmonic-notch-can-track = Harmonic notch can track motor speed (INS_HNTCH_MODE=2, RPM sensor).
readiness-no-motor-rpm-data = No motor RPM data
readiness-notch-will-follow-throttle = The notch will follow throttle (INS_HNTCH_MODE=1). Bidirectional DShot ESCs give RPM tracking, which filters noise more precisely.
readiness-mode-hz-bandwidth-hz = { $prefix }: mode { $v1 }, { $v2 } Hz, bandwidth { $v3 } Hz, ref { $v4 }
readiness-gyro-low-pass-ins = {" "}Gyro low-pass INS_GYRO_FILTER = { $v1 } Hz.
readiness-no-harmonic-notch-enabled = No harmonic notch enabled
readiness-current-filters-low-pass = Current filters: low-pass only.{ $lpf }
readiness-harmonic-notch-enabled = Harmonic notch enabled
readiness-rate-pid-messages-missing = Rate PID messages missing (PIDR/PIDP/PIDY)
readiness-enable-pid-attitude-fast = Enable the PID and ATTITUDE_FAST bits in LOG_BITMASK.
readiness-rate-pids-logged-hz = Rate PIDs logged at { $rate } Hz
readiness-fast-enough-step-response = Fast enough for step-response analysis.
readiness-rate-pids-logged-only = Rate PIDs logged at only { $rate } Hz
readiness-step-response-analysis-needs = Step-response analysis needs loop-rate PID logging: enable ATTITUDE_FAST in LOG_BITMASK.
readiness-no-rate-target-logged = No { $name } rate target logged
readiness-sharp-inputs = { $snaps } sharp { $name } inputs
readiness-enough-stick-inputs-estimate = Enough stick inputs to estimate the step response.
readiness-do-least-quick-stick = Do at least { $v1 } quick { $name } stick snaps (centre, full deflection, back).
readiness-load-recommended-parameters-reboot = Load the recommended parameters and reboot the flight controller.
readiness-check-props-motors-undamaged = Check props and motors are undamaged and tight; use a fully charged battery.
readiness-take-off-althold-climb = Take off in AltHold and climb to 3-5 m, clear of obstacles.
readiness-hover-hands-off-s = Hover hands-off for 30-60 s (for the noise spectrum).
readiness-stick-snaps-one-axis = Stick snaps, one axis at a time: quickly push roll to full and back to centre, wait 1 s, then the other way. Repeat 5+ times, then do the same for pitch and yaw.
readiness-land-disarm-download-latest = Land, disarm, and download the latest .bin log from the flight controller.
readiness-when-tuning-finished-set = When tuning is finished, set INS_RAW_LOG_OPT=0 / INS_LOG_BAT_MASK=0 again: high-rate gyro logging makes very large logs.

## noise.rs
noise-log-has-no-high = this log has no high-rate gyro data; run `ardutune check` for the logging parameters to set
noise-notch-covers = {" "}The notch covers it.
noise-notch-doesn-t-cover = {" "}The notch doesn't cover it: add harmonic { $k } to { $v1 }_HMNCS.
noise-no-notch-covers-turn = {" "}No notch covers it: turn the harmonic notch on (INS_HNTCH_ENABLE).
noise-peak-hz-blade-pass = The peak at { $v1 } Hz is the blade-pass frequency: { $blades }-blade props pass { $blades } times per turn, so it's motor harmonic { $k }.{ $coverage }
noise-no-gyro-batches-were = no gyro batches were logged while flying
noise-steady-flight-batches = steady flight ({ $v1 } of { $v2 } batches)
noise-too-little-steady-flight = Too little steady flight; spectra include manoeuvres.
noise-whole-flight-batches = whole flight ({ $v1 } batches)
noise-no-motor-rpm-data = No motor RPM data, so peaks can't be matched to motor speed.
noise-only-post-filter-data = Only post-filter data was logged; peaks are found in filtered noise.
noise-gyro-batches-too-short = gyro batches are too short to analyse
noise-unknown-amount = an unknown amount
noise-strong-motion-hz-db = Strong { $v1 } motion at { $v2 } Hz ({ $v3 } dB above the floor). It is too close to the control loop for filters to remove without adding delay (they take off { $v4 }), so it is likely real movement: an oscillation, prop wash or a flexible frame. Check it in PID tuning.
noise-strong-vibration-motors-own = Strong { $v1 } vibration at the motors' own speed ({ $v2 } Hz, { $v3 } dB above the floor): a once-per-revolution shake, usually an unbalanced prop (two-blade props especially), a bent shaft or a loose prop adapter or motor bell. Balance the props and check the motors; filters only hide it.
noise-enable-harmonic-notch-ins = enable the harmonic notch (INS_HNTCH_ENABLE)
noise-add-harmonic-hmncs = add harmonic { $harmonic } to { $v1 }_HMNCS
noise-motor-harmonic-hz-targeted = Motor harmonic { $harmonic } at { $v1 } Hz is not targeted by a notch and the filters only remove { $v2 }: { $target }.
noise-notch-covers-motor-harmonic = The notch covers motor harmonic { $harmonic } at { $v1 } Hz but only removes { $v2 }: its centre or bandwidth may not match.
noise-fixed-frequency-noise-hz = Fixed-frequency noise at { $v1 } Hz on { $v2 } that doesn't follow motor speed: a frame or mount resonance. Filters remove { $v3 }; a static notch (INS_HNTC2 in mode 0) can target it.
noise-ref-esc-telemetry-mode = { $name }_REF is { $r }: in ESC telemetry mode REF multiplies the motors' frequency, so the notch aims at { $r2 } × the motors, or sits at its floor ({ $name }_FREQ × FM_RAT), instead of on them. Set { $name }_REF to 1 (a value below 1 is what throttle mode uses, the hover throttle).
noise-can-t-reach-motors = { $name } can't reach the motors: it never goes below { $name }_FREQ × { $name }_FM_RAT = { $min } Hz, but the slowest motor runs at { $slowest } Hz in steady flight, so the notch sits above the motor noise. Set { $name }_FREQ to about { $low } Hz (a little below the slowest motor); the Filters page proposes it.
noise-motor-rpm = motor { $m } { $v1 } RPM
noise-motors-run-quite-different = Motors run at quite different speeds in steady flight ({ $v1 }; { $v2 }% spread). The fast ones are working harder: the centre of gravity may be off, a motor or prop may be weaker, or a motor may be twisted (yaw imbalance).
noise-fixed-frequency = fixed frequency
noise-rpm-sensor = RPM sensor
noise-esc-telemetry = ESC telemetry
noise-flight-fft = in-flight FFT
noise-second-rpm-sensor = second RPM sensor

## filters.rs
filters-rpm-sensor = RPM sensor
filters-esc-telemetry-per-motor = ESC telemetry, per motor
filters-esc-telemetry = ESC telemetry
filters-flight-fft = in-flight FFT
filters-notch-harmonics-bandwidth-hz = notch { $mode }, harmonics { $v1 }, bandwidth { $v2 } Hz at { $v3 } Hz
filters-low-pass-hz = low-pass { $v1 } Hz
filters-no-notch = no notch
filters-log-only-has-post = this log only has post-filter gyro data; simulating filters needs the noise before them (INS_LOG_BAT_OPT=4 or INS_RAW_LOG_OPT=9)
filters-gyro-batches-too-short = gyro batches are too short to analyse
filters-double-triple-notches-simulated = Double and triple notches are simulated as single notches, so their effect is underestimated.
filters-simulation-your-current-settings = The simulation of your current settings doesn't match the logged filtered data well, so treat the recommendation with care.
filters-no-harmonic-notch-enabled = No harmonic notch is enabled; the search includes an ESC-telemetry notch.
filters-no-harmonic-notch-no = No harmonic notch and no motor RPM data: only the low-pass filter is searched. Bidirectional DShot (ESC RPM telemetry) would allow a notch that tracks the motors.
filters-ref-esc-telemetry-mode = { $p }_REF is { $r }: in ESC telemetry mode REF multiplies the motors' frequency, so the notch aims at { $r } × the motors (or sits at its floor, { $p }_FREQ × FM_RAT). It should be 1; the candidates use 1.
filters-ref-so-notch-doesn = { $v1 }_REF is 0, so the notch doesn't track: it stays at { $v2 } Hz. Tracking modes need REF = 1 (RPM, ESC telemetry) or the hover throttle (throttle mode); the suggested settings include it.
filters-freq-fm-rat-hz = { $v1 }_FREQ × FM_RAT ({ $v2 } Hz) is above the slowest motor at hover ({ $v3 } Hz): the notch can't go down to the motors and misses them. The candidates use { $v4 } Hz instead.

## pid.rs
pid-log-has-no-rate = this log has no RATE messages; enable ATTITUDE_FAST in LOG_BITMASK
pid-rate-has-no-timestamps = RATE has no timestamps
pid-too-few-rate-messages = too few RATE messages
pid-rate-logged-only-hz = RATE is logged at only { $fs } Hz; step-response analysis needs loop-rate logging (ATTITUDE_FAST in LOG_BITMASK)
pid-turn-slew-limiter-automatically = Turn the { $v1 } slew limiter on: it automatically cuts P and D if the loop starts to oscillate, a safety net ArduPilot recommends.
pid-some-axes-had-too = Some axes had too little normal flight with stick inputs, so their step response includes AutoTune periods, where AutoTune keeps changing the gains. Gain suggestions are skipped for those axes; fly a test with stick snaps in AltHold for a clean measurement.
pid-autotune-only-finished-other = AutoTune only finished { $v1 }; the other axes keep their current gains if you apply its results.
pid-enough-sharp-inputs-measure = Not enough sharp { $axis } inputs to measure the step response; fly stick snaps on this axis.
pid-includes-autotune-periods = {" "}(includes AutoTune periods)
pid-response-overshoots-loop-under = The { $axis } response overshoots by { $v1 }%{ $caveat }: the loop is under-damped.
pid-rate-settles-target-tracking = The { $axis } rate settles at { $v1 }% of the target{ $caveat }: tracking is weak (I or FF low).
pid-response-slow-rise-time = The { $axis } response is slow (rise time { $v1 } ms) with no overshoot{ $caveat }: there is room for more P.
pid-visible-measured-rate-so = visible in the measured rate, so the vehicle is really moving
pid-error-only = in the error only
pid-rate-error-has-hz = The { $axis } rate error has a { $v1 } Hz oscillation ({ $v2 } °/s RMS, { $real }).
pid-most-d-term-above = Most of the { $axis } D term is above 40 Hz ({ $v1 }%): D is mostly amplifying noise. Improve gyro filtering or lower ATC_RAT_{ $v2 }_D / ATC_RAT_{ $v3 }_FLTD.
pid-output-was-limit-time = The { $axis } output was at its limit { $v1 }% of the time: the vehicle may lack control authority.
pid-slew-limiter-atc-rat = The { $axis } slew limiter (ATC_RAT_{ $v1 }_SMAX) is off.
pid-overshoots-less-p-damps = { $axis } overshoots { $v1 }%: less P damps it
pid-rings-hz-less-d = { $axis } rings at { $v1 } Hz: less D
pid-slow-no-overshoot-more = { $axis } is slow with no overshoot: more P sharpens it
pid-settles-short-target-more = { $axis } settles short of the target: more I
pid-found-autotune = { $v1 } { $what } found by AutoTune
pid-angle-p-3 = angle P
pid-max-acceleration = max acceleration
pid-max-acceleration-2 = max acceleration

## diagnose.rs
diagnose-motors = Motors { $v1 } and { $last }
diagnose-no-motor = No motor
diagnose-attitude-starts-diverge-from = Attitude starts to diverge from the target
diagnose-peak-rotation-s = Peak rotation { $v1 } °/s
diagnose-log-ends-s-after = Log ends { $v1 } s after control was lost, consistent with impact or power loss
diagnose-log-ends-while-flying = Log ends while flying, with motors running
diagnose-lost-control-s = Lost control at { $onset } s
diagnose-log-ends-flight-s = Log ends in flight at { $onset } s
diagnose-no-clear-cause-found = {"."} No clear cause found in the log
diagnose-most-likely-cause = {"."} Most likely cause: { $v1 }
diagnose-attitude-out-control-roll = Attitude out of control: roll { $r }°, pitch { $p }°
diagnose-esc-telemetry-stops = { $who }: ESC telemetry stops
diagnose-s-before-control-was = { $v1 } s before control was lost
diagnose-s-after-control-was = { $v1 } s after control was lost
diagnose-sent-no-esc-telemetry = { $who } sent no ESC telemetry after { $first } s ({ $lead }).
diagnose-kept-reporting-until-s = { $v1 } kept reporting until { $esc_end } s, so the telemetry link itself was working.
diagnose-they-stopped-within-same = They stopped within the same 50 ms, which points to a shared cause.
diagnose-several-escs-dropping-out = Several ESCs dropping out together usually share a cause: one half or the power feed of a 4-in-1 ESC, a connector or ground, the DShot output group they are on, or motor wires chafed through by the bells and shorting against each other or a carbon frame (look for bare copper; such a short is often intermittent and gone on the bench). Inspect that wiring and solder joints, and bench-test the motors at full throttle with props off. Lowering AutoTune aggressiveness (AUTOTUNE_AGGR) and ATC_ACCEL_*_MAX (ATC_ACC_*_MAX from 4.7) reduces current spikes while testing.
diagnose-esc-stops-reporting-has = An ESC that stops reporting has usually reset, desynced or lost its signal. Check the ESC, its motor and connectors, and the motor wires for insulation worn through by the bell; desyncs show up under hard acceleration, so test with full-throttle punches.
diagnose-stopped-responding-esc-telemetry = { $who } stopped responding (ESC telemetry lost { $lead })
diagnose-ardupilot-detected-loss-thrust = ArduPilot detected a loss of thrust
diagnose-s-number-motor-hit = { $t } s: "{ $m }" (the number is the motor that hit full output).
diagnose-check-motor-prop-esc = Check that motor, its prop and ESC; also check the vehicle isn't overloaded.
diagnose-motor-slowed-rpm-while = Motor { $m } slowed to { $min } RPM while the others ran near { $typical }
diagnose-window-s-around-onset = Window { $v1 }-{ $v2 } s around the onset.
diagnose-motor-lost-thrust-check = Motor { $m } lost thrust: check for a desync, loose prop, failing motor or ESC.
diagnose-rate-control-was-oscillating = { $v1 } rate control was oscillating before the loss
diagnose-rate-error-rms-s = { $v1 } rate error RMS { $pre_rms } °/s in the 2 s before, against { $base_rms } °/s earlier in the flight.
diagnose-gains-too-high-too = Gains too high or too little filtering. If AutoTune was running, the step it was testing pushed the gains past stability: restart AutoTune with lower AUTOTUNE_AGGR, or tune manually.
diagnose-flight-controller-supply-dropped = Flight controller supply dropped to { $min } V
diagnose-powr-vcc-below-v = POWR.Vcc below 4.5 V can reset sensors and outputs.
diagnose-check-bec-power-module = Check the BEC / power module and its wiring.
diagnose-battery-sagged-v-before = Battery sagged to { $min_before } V{ $v1 } before the loss
diagnose-low-voltage-under-load = Low voltage under load can reset ESCs or leave too little thrust.
diagnose-use-healthier-higher-c = Use a healthier or higher-C battery; check connectors and battery wiring.
diagnose-battery-held-v-up = Battery: it held { $start }-{ $min_before } V{ $v1 } up to the event
diagnose-battery-sags-v = Battery sags to { $min_after } V{ $v1 }
diagnose-sag-v-came-after = ; the sag to { $min_after } V came after, from the motors at full output
diagnose-vibration-reached-m-s = Vibration reached { $worst } m/s² before the loss
diagnose-above-m-s-attitude = Above 60 m/s² the attitude estimate can fail.
diagnose-look-damaged-prop-loose = Look for a damaged prop, loose motor or broken soft-mount.
diagnose-vibration-most-m-s = Vibration: at most { $worst } m/s² in the 5 s before.
diagnose-ekf-s-estimate-was = The EKF's { $what } estimate was struggling (XKF4.{ $field } averaged { $mean })
diagnose-ekf-innovation-ratios-above = EKF innovation ratios above 1 mean sensors disagree with the estimate.
diagnose-check-gps-compass-vibration = Check GPS, compass and vibration.
diagnose-navigation-estimate-ekf-innovations = Navigation estimate: EKF innovations averaged below 1 in the 5 s before (highest: { $what }, { $mean }).
diagnose-compass-disagrees-other-sensors = The compass disagrees with the other sensors much of the time, usually magnetic interference from power wires, the ESC or motors. Move the compass away from them (or use an external one), run compass/motor interference calibration or MagFit, and check COMPASS_ORIENT.
diagnose-check-sensor-behind-estimate = Check the sensor behind this estimate (GPS for velocity/position, baro for height) and vibration.
diagnose-ekf-s-innovations-were = The EKF's { $what } innovations were high through the flight (XKF4.{ $field } 95th percentile { $p95 }, peaks { $max })
diagnose-values-above-mean-sensor = Values above 1 mean the sensor and the estimate disagree.
diagnose-full-output-around-onset = { $v1 } at full output around the onset.
diagnose-minimum-output = { $v1 } at minimum output.
diagnose-attitude-kept-diverging-anyway = The attitude kept diverging anyway, so thrust or control authority was missing.
diagnose-controller-ran-out-authority = Controller ran out of authority: motor outputs hit their limits
diagnose-without-esc-telemetry-confirm = Without ESC telemetry to confirm, suspect a motor, prop or ESC on the side that couldn't hold.
diagnose-motor-esc-telemetry-error = Motor { $m }: ESC telemetry error rate { $mean }% (peaks { $max }%)
diagnose-other-motors-average = Other motors average { $typical }%.

## views.rs
views-unknown-analysis = unknown analysis { $other }

## Analysis extras
filters-mode-fixed = fixed
filters-mode-throttle = throttle
filters-mode-other = other
pid-rate-term = rate { $field }
readiness-unknown-rate = unknown rate
readiness-rate-hz = { $r } Hz
diagnose-motor-one = Motor { $n }
diagnose-message = Message: { $m }
diagnose-in-mode = {" "}in { $m }
readiness-firmware = Firmware: { $v }
noise-mode-name = { $name } (mode { $mode })
diagnose-ekf-velocity = velocity
diagnose-ekf-position = position
diagnose-ekf-height = height
diagnose-ekf-compass = compass

## App and web backends
app-not-connected = Not connected to a vehicle.
app-no-log = The vehicle has no log { $id }.
app-no-prop = No prop size given.
app-no-rc-cal = No radio calibration captured.
app-no-motor-results = No motor test results given.
app-no-readings = No readings given.
app-no-param-file = No parameter file given.
app-open-log = Open a log first.
app-run-analysis = Run the { $what } analysis first.
app-no-chip-build = This flight controller doesn't report a chip ID, so ArduTune can't remember its build.
app-no-chip-position = This flight controller doesn't report a chip ID, so ArduTune can't remember its position.
app-no-gps-position = No GPS position yet.
app-no-compass-cal = No compass calibration is running.
app-no-accel-cal = No accelerometer calibration is running.
app-nothing-to-write = Nothing to write.
app-no-fw-file = No firmware file given.
app-no-board-name = The vehicle didn't report its board name, so ArduTune can't pick its firmware.
app-external-flash = This firmware also needs external flash, which ArduTune can't write yet.
app-board-mismatch = This firmware is for board ID { $fw } ({ $name }) but the flight controller is board ID { $fc }. It would not run, so ArduTune won't flash it.
app-no-fw-prepared = No firmware prepared.
app-armed-flash = The vehicle is armed; disarm before flashing.
app-newest-open = The newest log is still open on the vehicle: reboot it (Connection page), connect again, then delete it.
app-manual-backup = Manual backup
app-same-accel = Its accelerometer calibration is identical to the connected vehicle's.
app-no-chip = The connected flight controller doesn't report a chip ID.
app-backup-owned = This backup already belongs to a vehicle.
app-backups-folder = Only files in the backups folder can be changed here.
app-give-name = Give the vehicle a name.
app-name-long = Keep the name under 40 characters.
app-name-taken = Another vehicle is already called "{ $name }".
app-not-file = Not a file.
app-fc-short = Flight controller …{ $id }
app-another-board = another board

## The PIDs page

gains-on = On
gains-group-filters = Gyro filters
gains-group-notch2 = Second harmonic notch
gains-group-feel = Stick feel
gains-gyro-lowpass = Gyro low-pass
gains-gyro-lowpass-help = Lower removes more noise but adds delay, which limits how high P and D can go.
gains-notch = Harmonic notch
gains-notch-help = Removes the motors' noise at their speed. After turning it on, save and restart the drone to see its settings here.
gains-notch-follows = Notch follows
gains-follow-nothing = nothing, fixed frequency
gains-follow-throttle = throttle
gains-follow-rpm2 = second RPM sensor
gains-notch-freq = Base frequency
gains-notch-freq-help = With ESC telemetry, the lowest frequency the notch goes to. With throttle, the motors' frequency in a hover.
gains-notch-bw = Notch bandwidth
gains-notch-bw-help = Wider removes more around the motors' frequency but adds delay. Usually half the base frequency.
gains-notch-harmonics = Harmonics
gains-notch-harmonics-help = Multiples of the motors' speed to filter. Each one adds delay and processor load.
gains-input-tc = Stick response time
gains-input-tc-help = How quickly the drone follows a stick movement: 0.05 is very crisp, 0.15 medium, 0.5 very soft.
gains-no-notch = The harmonic notch filter is off.
gains-no-notch-detail = Motor noise reaches the PIDs. Record a hover and let Filters in Logs work out the settings.
gains-no-rpm = The notch follows ESC telemetry, but no motor speed arrives.
gains-no-rpm-detail = Turn on bidirectional DShot under Frame and hardware, or connect the ESCs' telemetry wire. Until then the notch stays at its base frequency.
