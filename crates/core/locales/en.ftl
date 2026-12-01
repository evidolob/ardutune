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
