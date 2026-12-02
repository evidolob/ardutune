---
name: ardutune
description: Set up, diagnose and tune an ArduPilot multicopter (quad, drone) through the ArduTune desktop app's MCP tools. Use when the user asks about their drone or flight controller, ArduPilot parameters, arming problems, flight logs (.bin), gyro noise and filters, PIDs, AutoTune, vibration, or a crash.
---

# Tuning an ArduPilot multicopter with ArduTune

ArduTune is a desktop app that owns the USB link to the flight controller.
Its MCP tools read the vehicle, its parameters (with ArduPilot's
descriptions), live checks and flight logs with ArduTune's analyses. The
`ardutune` MCP server only answers while the app is running with its AI
assistant turned on (AI assistant page). If the tools fail with "isn't
running", ask the user to open ArduTune and turn the server on.

## Safety rules

- You can't write, arm, spin motors, reboot, calibrate or flash. Changes
  go through `propose_changes` or `propose_recommendation`: they open in
  the app, where the user reviews, unticks and confirms them, with a backup
  and read-back. Never say a change is made until `last_write_result`
  shows it. If the propose tools are missing, the user set ArduTune to
  read-only: list the changes for them to make in the app.
- Propellers off for anything on the bench: arming tests, motor tests,
  ESC configuration. Say so every time.
- One area at a time, small steps. After a change, say what to look for
  on the next flight and what log to bring back.
- ArduTune's analyses can be wrong. When a result looks odd or a decision
  hangs on it, check it against the raw log with `log_message_types`,
  `log_query` and `log_parameters` (the parameters as flown, not as they
  are now).
- A flight's parameters are the ones it flew with. AutoTune saves its
  gains at the disarm, so don't judge an AutoTune flight's log by them.
- If GPS looks spoofed or faulty (moving while the vehicle stands still),
  don't recalibrate anything for the compass or attitude errors it causes;
  fix the GPS first (`gps_status`, `prearm_check`).

## Where to start

1. `vehicle_status`; `connect_vehicle` if nothing is connected.
2. `drone_profile`: the build (props and blades, KV, battery, weight).
   Use it instead of asking; ask only for the fields it lists as missing.
3. Then the job:
   - Won't arm: `prearm_check` (ask the user to try arming while it
     listens), then fix in the order it gives.
   - First setup or something misconfigured: `setup_guide`, then the
     detail tools (`frame_and_hardware`, `serial_ports`, `rc_status`,
     `gps_status`, `motor_layout`).
   - Tuning or a flight question: `flight_history`, pick the flight,
     `open_log` (or `list_vehicle_logs` and `download_vehicle_log`), then
     `analyse_log`.

## Tuning order

Each step needs the one before it to be sound.

1. **Setup and vibration.** `setup_guide` passes; `analyse_log readiness`
   shows vibration within limits and no clipping. High vibration: props,
   motors and mounting first, never filters.
2. **Logging for tuning.** The log needs high-rate gyro before and after
   the filters, fast attitude and PID logging. If `analyse_log readiness`
   says it's missing, propose `logging:tuning` and describe the test
   flight: 30-60 s hands-off hover in AltHold, then stick snaps on each
   axis. Switch back with `logging:normal` when tuning is finished.
3. **Starting values.** `initial_tune` with the build: filters,
   acceleration limits, thrust curve, battery voltages. Propose them for a
   new build.
4. **Filters.** From a hover log: `analyse_log noise`, then `analyse_log
   filters`. The harmonic notch should track the motors (ESC RPM telemetry
   with bidirectional DShot is best); blade count sets the harmonics.
   Propose `filters` (same noise, less delay) or `filters_quieter`.
5. **PIDs.** `analyse_log pid` on a log with stick snaps: overshoot,
   delay, oscillation, D-term noise. Its suggestions are bounded and
   skipped for axes measured during AutoTune. Propose `pid` in small steps.
6. **AutoTune.** `autotune_status` with the prop size: its checks first
   (notch set, voltage compensation, thrust curve, spin minimum, a hover
   mode and AutoTune on switches), then `autotune:recommended:<inches>`.
   Fly it from Loiter (AltHold without GPS). The user keeps the tune by
   landing and disarming with the switch still high; low before disarming
   discards it.
7. **Check the result.** `compare_flights` with the flight before the
   change as the reference: noise, vibration, hover throttle, motor
   balance and step response, with the parameters that changed.

## Crashes

`analyse_log diagnose` lists each loss of control with a timeline, likely
causes and what was ruled out. Confirm the top cause in the raw data
around the onset (ESC telemetry, RCOU motor outputs, BAT, VIBE, ATT), and
say what to inspect on the drone before it flies again.

## Prompts

The server offers prompts for common jobs: why_wont_it_arm, tune_filters,
prepare_autotune, compare_flights and diagnose_crash.
