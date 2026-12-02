mod mcp;
mod vehicle;

use std::path::{Path, PathBuf};

use anyhow::{Context, Result};
use ardutune_core::arming;
use ardutune_core::diagnose::{diagnose, Confidence, Diagnosis, Finding};
use ardutune_core::filters::{self, Change, Evaluation, FilterReport};
use ardutune_core::noise::{self, NoiseReport, PeakClass, Source};
use ardutune_core::params::format_value;
use ardutune_core::pid::{self, PidReport};
use ardutune_core::plot;
use ardutune_core::readiness::{Area, Status};
use ardutune_core::synth::{sample_flight, Preset};
use ardutune_core::{assess, Log, Report};
use ardutune_link::mock::{MockState, MockVehicle};
use clap::{Parser, Subcommand, ValueEnum};

use vehicle::{ApplyOptions, Wanted};

#[derive(Parser)]
#[command(name = "ardutune", version, about = "Diagnose and tune ArduPilot multicopters from flight logs")]
struct Cli {
    /// Vehicle connection: `auto` (USB), `serial:<port>:<baud>`, `udpin:0.0.0.0:14550`, `tcpout:<host>:<port>`
    #[arg(long, global = true, default_value = "auto", env = "ARDUTUNE_CONN")]
    conn: String,
    #[command(subcommand)]
    cmd: Cmd,
}

#[derive(Subcommand)]
enum Cmd {
    /// Summarise a log: firmware, duration and message types
    Info {
        log: PathBuf,
        /// Also list each message's fields
        #[arg(long)]
        fields: bool,
    },
    /// Check whether a log has the data needed for filter and PID tuning
    Check {
        log: PathBuf,
        /// Print the report as JSON
        #[arg(long)]
        json: bool,
        /// Write recommended logging parameters to this .param file
        #[arg(long, value_name = "FILE")]
        param_out: Option<PathBuf>,
        /// Write the recommended parameters to the connected vehicle
        #[arg(long)]
        apply: bool,
        #[command(flatten)]
        apply_opts: ApplyArgs,
    },
    /// Find losses of control or crashes in a log and explain their likely cause
    Diagnose {
        log: PathBuf,
        /// Print the diagnosis as JSON
        #[arg(long)]
        json: bool,
    },
    /// Analyse gyro noise: spectrum before/after filters, noise peaks, notch coverage
    Noise {
        log: PathBuf,
        /// Print the analysis as JSON (includes full spectra and spectrogram)
        #[arg(long)]
        json: bool,
        /// Write a plot of the spectrum and spectrogram to this SVG file
        #[arg(long, value_name = "FILE")]
        svg: Option<PathBuf>,
    },
    /// Simulate gyro filter settings on a log's noise and recommend better ones
    Filters {
        log: PathBuf,
        /// Report filter delay at this frequency (Hz)
        #[arg(long, default_value_t = filters::DEFAULT_LAG_REF_HZ)]
        lag_at: f64,
        /// Print the result as JSON
        #[arg(long)]
        json: bool,
        /// Write a plot of the spectra and the noise/delay trade-off to this SVG file
        #[arg(long, value_name = "FILE")]
        svg: Option<PathBuf>,
        /// Write the chosen settings to the connected vehicle
        #[arg(long)]
        apply: bool,
        /// Which settings to apply
        #[arg(long, value_enum, default_value_t = FilterPick::Recommended)]
        pick: FilterPick,
        #[command(flatten)]
        apply_opts: ApplyArgs,
    },
    /// Compare flights side by side against a reference: parameter changes, what changed, overlays
    Compare {
        /// Two or more logs, usually of one drone
        #[arg(required = true, num_args = 2..)]
        logs: Vec<PathBuf>,
        /// Which log is the reference (1 = the first)
        #[arg(long, default_value_t = 1)]
        reference: usize,
        /// Write the noise and step-response overlays as SVG files into this folder
        #[arg(long, value_name = "DIR")]
        svg: Option<PathBuf>,
        /// Print the comparison as JSON
        #[arg(long)]
        json: bool,
    },
    /// Analyse rate-loop PIDs: step response, oscillation, PID terms, AutoTune results
    Pid {
        log: PathBuf,
        /// Print the analysis as JSON
        #[arg(long)]
        json: bool,
        /// Write a plot of the step responses to this SVG file
        #[arg(long, value_name = "FILE")]
        svg: Option<PathBuf>,
        /// Write the chosen gains to the connected vehicle
        #[arg(long)]
        apply: bool,
        /// Which gains to apply
        #[arg(long, value_enum, default_value_t = PidPick::Suggestions)]
        pick: PidPick,
        #[command(flatten)]
        apply_opts: ApplyArgs,
    },
    /// Explain why the vehicle won't arm: pre-arm failures, GPS state and setup
    Prearm {
        /// Seconds to listen for status messages
        #[arg(long, default_value_t = 5.0)]
        listen: f64,
        /// Also print what the vehicle sent, unprocessed
        #[arg(long)]
        raw: bool,
    },
    /// Check the vehicle's setup step by step: frame, ESC telemetry, radio,
    /// failsafes, battery, sensors, logging for tuning
    Setup {
        /// Print the result as JSON
        #[arg(long)]
        json: bool,
    },
    /// Starting values for a new build from its prop size and battery, as
    /// ArduPilot's initial tune parameters calculator gives them
    Tune {
        /// Prop diameter in inches
        #[arg(long, value_name = "INCHES")]
        prop: f64,
        /// Battery cell count (default: from MOT_BAT_VOLT_MAX)
        #[arg(long)]
        cells: Option<u32>,
        /// Battery type (default: from MOT_BAT_VOLT_MAX/MIN)
        #[arg(long, value_enum)]
        battery: Option<Battery>,
        /// Write the values to the vehicle
        #[arg(long)]
        apply: bool,
        #[command(flatten)]
        apply_opts: ApplyArgs,
    },
    /// Motor order and direction test: spins each motor in turn (props off!),
    /// asks what you saw and suggests the fix
    Motors {
        /// Throttle percent while a motor spins
        #[arg(long, default_value_t = 7.0)]
        throttle: f32,
        #[command(flatten)]
        apply_opts: ApplyArgs,
    },
    /// Calibrate the compass(es): turn the vehicle through every direction
    /// until it finishes
    Compass,
    /// Show the vehicle's firmware, check for newer releases, or flash firmware
    Firmware {
        /// Check firmware.ardupilot.org for newer releases for this board (needs internet)
        #[arg(long)]
        check: bool,
        /// Flash this .apj file
        #[arg(long, value_name = "FILE", conflicts_with = "install")]
        flash: Option<PathBuf>,
        /// Download and flash a release: stable, beta or latest
        #[arg(long, value_name = "CHANNEL")]
        install: Option<String>,
    },
    /// Why a vehicle standing level reports a tilt: attitude estimates,
    /// raw accelerometer tilt and the parameters that define level
    Level {
        /// Seconds to average over
        #[arg(long, default_value_t = 4.0)]
        listen: f64,
        /// Instead, print attitude, GPS and EKF health every second for this
        /// many seconds (to see when the estimate goes wrong)
        #[arg(long, value_name = "SECONDS")]
        watch: Option<u32>,
    },
    /// Reboot the flight controller (only while disarmed)
    Reboot,
    /// List serial ports and which look like flight controllers
    Ports,
    /// Connect to the vehicle and show what it is
    Connect,
    /// Save all of the vehicle's parameters to a .param file
    Params {
        /// Where to save it (default: a new file in Documents/ArduTune/backups)
        #[arg(short, long, value_name = "FILE")]
        out: Option<PathBuf>,
        /// Instead, list the parameters that differ from their defaults
        #[arg(long)]
        changed: bool,
    },
    /// Write parameters from a .param file to the vehicle (also restores backups)
    Apply {
        file: PathBuf,
        #[command(flatten)]
        apply_opts: ApplyArgs,
    },
    /// List or download logs stored on the flight controller
    Logs {
        #[command(subcommand)]
        cmd: LogsCmd,
    },
    /// Write a synthetic sample log, to try ArduTune without a real flight
    Sample {
        out: PathBuf,
        #[arg(long, value_enum, default_value_t = SamplePreset::Ready)]
        preset: SamplePreset,
    },
    /// MCP server on stdin/stdout for AI assistants that launch local servers
    /// (Claude Desktop). Forwards to the ArduTune app's AI assistant server:
    /// the app must be running with it turned on.
    Mcp {
        /// The app's AI assistant server, as its AI assistant page shows it.
        #[arg(long, env = "ARDUTUNE_MCP_URL", default_value = mcp::DEFAULT_URL)]
        url: String,
        /// The token from the app's AI assistant page.
        #[arg(long, env = "ARDUTUNE_MCP_TOKEN", hide_env_values = true)]
        token: Option<String>,
    },
    /// Run a simulated vehicle, to try the connection commands without hardware
    #[command(hide = true)]
    MockVehicle {
        #[arg(long, default_value = "udpin:127.0.0.1:14550")]
        listen: String,
    },
}

#[derive(Subcommand)]
enum LogsCmd {
    /// List logs on the flight controller
    List,
    /// Download a log (the latest by default)
    Download {
        /// Log id from `ardutune logs list`
        #[arg(long)]
        id: Option<u16>,
        #[arg(short, long, value_name = "FILE")]
        out: Option<PathBuf>,
        /// Run the readiness check on the downloaded log
        #[arg(long)]
        check: bool,
    },
    /// Delete one log from the flight controller
    Delete {
        /// Log id from `ardutune logs list`
        #[arg(long)]
        id: u16,
    },
    /// Erase every log on the flight controller
    Erase,
    /// List the log files on the SD card (over MAVLink FTP)
    Files,
}

#[derive(clap::Args)]
struct ApplyArgs {
    /// Don't ask for confirmation (and don't reboot unless --reboot)
    #[arg(long)]
    yes: bool,
    /// Reboot the flight controller after writing
    #[arg(long)]
    reboot: bool,
}

impl From<&ApplyArgs> for ApplyOptions {
    fn from(a: &ApplyArgs) -> Self {
        Self { yes: a.yes, reboot: a.reboot }
    }
}

#[derive(Clone, Copy, ValueEnum)]
enum Battery {
    Lipo,
    LipoHv,
    Liion,
}

impl From<Battery> for ardutune_core::setup::Chemistry {
    fn from(b: Battery) -> Self {
        match b {
            Battery::Lipo => Self::LiPo,
            Battery::LipoHv => Self::LiPoHv,
            Battery::Liion => Self::LiIon,
        }
    }
}

#[derive(Clone, Copy, ValueEnum)]
enum FilterPick {
    /// Same noise, less delay
    Recommended,
    /// Less noise, same delay
    Quieter,
}

#[derive(Clone, Copy, ValueEnum)]
enum PidPick {
    /// The cautious changes from this analysis
    Suggestions,
    /// Gains a finished AutoTune found but didn't save
    Autotune,
}

#[derive(Clone, Copy, ValueEnum)]
enum SamplePreset {
    /// Logging set up for tuning, with hover and stick snaps
    Ready,
    /// Copter default logging: not enough data for tuning
    Default,
}

fn main() -> Result<()> {
    let cli = Cli::parse();
    match cli.cmd {
        Cmd::Info { log, fields } => info(&open(&log)?, fields),
        Cmd::Check { log, json, param_out, apply, apply_opts } => {
            let report = assess(&open(&log)?);
            if json {
                println!("{}", serde_json::to_string_pretty(&report)?);
            } else {
                print_report(&report);
            }
            if let Some(path) = param_out {
                if report.recommended_params.is_empty() {
                    eprintln!("No parameter changes needed; {} not written.", path.display());
                } else {
                    std::fs::write(&path, report.param_file()).with_context(|| format!("writing {}", path.display()))?;
                    eprintln!("Wrote {} parameter change(s) to {}", report.recommended_params.len(), path.display());
                }
            }
            if apply {
                apply_recommendations(&cli.conn, &report, &(&apply_opts).into())?;
            }
        }
        Cmd::Diagnose { log, json } => {
            let d = diagnose(&open(&log)?);
            if json {
                println!("{}", serde_json::to_string_pretty(&d)?);
            } else {
                print_diagnosis(&d);
            }
        }
        Cmd::Noise { log, json, svg } => {
            let r = noise::analyse(&open(&log)?).map_err(anyhow::Error::msg)?;
            if json {
                println!("{}", serde_json::to_string_pretty(&r)?);
            } else {
                print_noise(&r);
            }
            if let Some(path) = svg {
                std::fs::write(&path, plot::render(&r)).with_context(|| format!("writing {}", path.display()))?;
                eprintln!("Wrote plot to {}", path.display());
            }
        }
        Cmd::Filters { log, lag_at, json, svg, apply, pick, apply_opts } => {
            let r = filters::simulate(&open(&log)?, lag_at).map_err(anyhow::Error::msg)?;
            if json {
                println!("{}", serde_json::to_string_pretty(&r)?);
            } else {
                print_filters(&r);
            }
            if let Some(path) = svg {
                std::fs::write(&path, plot::render_filters(&r)).with_context(|| format!("writing {}", path.display()))?;
                eprintln!("Wrote plot to {}", path.display());
            }
            if apply {
                let (changes, what) = match pick {
                    FilterPick::Recommended => (&r.changes, "recommended"),
                    FilterPick::Quieter => (&r.quieter_changes, "quieter"),
                };
                if changes.is_empty() {
                    println!("\nNo {what} settings to apply.");
                } else {
                    println!("\nApplying the {what} filter settings.");
                    let mut link = vehicle::connect(&cli.conn)?;
                    let params = vehicle::fetch_params(&mut link)?;
                    let wanted: Vec<Wanted> = changes.iter().map(|c| Wanted { name: c.name.clone(), value: c.value, reason: None }).collect();
                    vehicle::apply(&mut link, &params, &wanted, &(&apply_opts).into())?;
                }
            }
        }
        Cmd::Compare { logs, reference, svg, json } => compare_logs(&logs, reference, svg.as_deref(), json)?,
        Cmd::Pid { log, json, svg, apply, pick, apply_opts } => {
            let r = pid::analyse(&open(&log)?).map_err(anyhow::Error::msg)?;
            if json {
                println!("{}", serde_json::to_string_pretty(&r)?);
            } else {
                print_pid(&r);
            }
            if let Some(path) = svg {
                std::fs::write(&path, plot::render_pid(&r)).with_context(|| format!("writing {}", path.display()))?;
                eprintln!("Wrote plot to {}", path.display());
            }
            if apply {
                let (chosen, what) = match pick {
                    PidPick::Suggestions => (&r.suggestions, "suggested"),
                    PidPick::Autotune => (&r.autotune, "AutoTune"),
                };
                if chosen.is_empty() {
                    println!("\nNo {what} gains to apply.");
                } else {
                    println!("\nApplying the {what} gains.");
                    let mut link = vehicle::connect(&cli.conn)?;
                    let params = vehicle::fetch_params(&mut link)?;
                    let wanted: Vec<Wanted> = chosen.iter().map(|s| Wanted { name: s.name.clone(), value: s.value, reason: Some(s.reason.clone()) }).collect();
                    vehicle::apply(&mut link, &params, &wanted, &(&apply_opts).into())?;
                }
            }
        }
        Cmd::Prearm { listen, raw } => {
            let mut link = vehicle::connect(&cli.conn)?;
            let params = vehicle::fetch_params(&mut link)?;
            eprintln!("Running pre-arm checks and listening for {listen:.0} s: try arming now to see why it refuses.");
            eprintln!("Remove the propellers first if you are indoors or on the bench: if it arms, the motors spin.");
            let status = link.arming_status(std::time::Duration::from_secs_f64(listen))?;
            if raw {
                println!("{status:#?}");
            }
            let report = arming::assess(&status.snapshot(), |n| params.get(n).map(|p| p.value as f64));
            print_arming(&report);
        }
        Cmd::Setup { json } => {
            let mut link = vehicle::connect(&cli.conn)?;
            let params = vehicle::fetch_params(&mut link)?;
            let status = link.arming_status(std::time::Duration::from_secs(3))?;
            let guide = ardutune_core::setup::assess(|n| params.get(n).map(|p| p.value as f64), &status.setup_live());
            if json {
                println!("{}", serde_json::to_string_pretty(&guide)?);
            } else {
                print_setup(&guide);
            }
        }
        Cmd::Tune { prop, cells, battery, apply, apply_opts } => {
            let mut link = vehicle::connect(&cli.conn)?;
            let params = vehicle::fetch_params(&mut link)?;
            let t = ardutune_core::tune::initial_tune(|n| params.get(n).map(|p| p.value as f64), prop, cells, battery.map(Into::into))
                .map_err(anyhow::Error::msg)?;
            println!("Starting values for {}\" props, {}S {}:", format_value(t.prop_in), t.cells, t.chemistry.name());
            if t.looks_tuned {
                println!("Note: the roll or pitch rate gains differ from the defaults, so this vehicle looks tuned; these values would replace settings a tune may have chosen.");
            }
            let wanted: Vec<vehicle::Wanted> =
                t.changes.iter().map(|c| vehicle::Wanted { name: c.name.clone(), value: c.value, reason: Some(c.reason.clone()) }).collect();
            if apply {
                vehicle::apply(&mut link, &params, &wanted, &(&apply_opts).into())?;
            } else if wanted.is_empty() {
                println!("  The vehicle already has these values.");
            } else {
                for c in &t.changes {
                    println!("  {:<18} {} -> {}  {}", c.name, c.current.map(format_value).unwrap_or_default(), format_value(c.value), c.reason);
                }
                println!("Write them with --apply.");
            }
            println!("After the first hover:");
            for a in &t.after {
                println!("  - {a}");
            }
        }
        Cmd::Compass => compass_cal(&cli.conn)?,
        Cmd::Motors { throttle, apply_opts } => motor_test(&cli.conn, throttle, &(&apply_opts).into())?,
        Cmd::Firmware { check, flash, install } => firmware(&cli.conn, check, flash.as_deref(), install.as_deref())?,
        Cmd::Level { watch: Some(secs), .. } => {
            let mut link = vehicle::connect(&cli.conn)?;
            println!("  t   EKF roll/pitch   DCM roll/pitch   GPS fix/sats/speed   EKF vel/pos/mag ratio");
            for t in 0..secs {
                let l = link.level_status(std::time::Duration::from_secs(1))?;
                let rp = |a: Option<(f32, f32)>| a.map_or("      –      ".to_owned(), |(r, p)| format!("{r:+6.1} {p:+6.1}"));
                let gps = l.gps.map_or("–".to_owned(), |(f, n, v)| format!("{f}/{n}/{v:.2} m/s"));
                let ekf = l.ekf.map_or("–".to_owned(), |[v, p, m]| format!("{v:.2}/{p:.2}/{m:.2}"));
                println!("{t:>3}   {}    {}    {gps:<18}   {ekf}", rp(l.attitude), rp(l.ahrs2));
                for m in &l.messages {
                    println!("      vehicle: {m}");
                }
            }
        }
        Cmd::Level { listen, .. } => {
            let mut link = vehicle::connect(&cli.conn)?;
            let params = vehicle::fetch_params(&mut link)?;
            let l = link.level_status(std::time::Duration::from_secs_f64(listen))?;
            // Right side down is positive roll, nose up positive pitch.
            if let Some((r, p)) = l.attitude {
                println!("Attitude (EKF):  roll {r:+.1}°  pitch {p:+.1}°");
            }
            if let Some((r, p)) = l.ahrs2 {
                println!("Attitude (DCM):  roll {r:+.1}°  pitch {p:+.1}°");
            }
            for (i, [x, y, z]) in &l.accels {
                // At rest the accelerometer reads -1 g along body down.
                let roll = (-y).atan2(-z).to_degrees();
                let pitch = x.atan2((y * y + z * z).sqrt()).to_degrees();
                let g = (x * x + y * y + z * z).sqrt() / 1000.0;
                println!("Accelerometer {}: x {x:+.0} y {y:+.0} z {z:+.0} mG ({g:.3} g) -> roll {roll:+.1}°  pitch {pitch:+.1}°", i + 1);
            }
            if let (Some((fix, sats, speed)), Some((lat, lon, alt, cog))) = (l.gps, l.gps_position) {
                println!("GPS: fix {fix}, {sats} satellites, speed {speed:.2} m/s, course {cog:.0}°, position {lat:.5}, {lon:.5}, altitude {alt:.0} m");
            }
            for (i, [x, y, z]) in &l.mags {
                let total = (x * x + y * y + z * z).sqrt();
                let heading = (-y).atan2(*x).to_degrees().rem_euclid(360.0);
                println!("Compass {}: x {x:+.0} y {y:+.0} z {z:+.0} mGauss, strength {total:.0}, heading if level {heading:.0}°", i + 1);
            }
            let mut names: Vec<&String> = params
                .keys()
                .filter(|n| {
                    n.starts_with("AHRS_TRIM")
                        || n.starts_with("AHRS_ORIENT")
                        || n.starts_with("INS_ACCOFFS")
                        || n.starts_with("INS_ACCSCAL")
                        || n.as_str() == "AHRS_EKF_TYPE"
                        || n.starts_with("COMPASS_")
                        || n.starts_with("EK3_SRC1_YAW")
                        || n.starts_with("EK3_MAG")
                })
                .collect();
            names.sort();
            println!();
            for n in names {
                println!("  {n:<16} {}", format_value(params[n].value as f64));
            }
        }
        Cmd::Reboot => {
            vehicle::connect(&cli.conn)?.reboot()?;
            println!("Rebooting. Reconnect in a few seconds.");
        }
        Cmd::Ports => vehicle::print_ports(),
        Cmd::Connect => {
            let mut link = vehicle::connect(&cli.conn)?;
            let params = vehicle::fetch_params(&mut link)?;
            println!("{} parameters", params.len());
        }
        Cmd::Params { changed: true, .. } => {
            let mut link = vehicle::connect(&cli.conn)?;
            let start = std::time::Instant::now();
            let params = link.param_defaults()?.context("this firmware doesn't offer parameter defaults")?;
            eprintln!("Read {} parameters with defaults in {:.1} s", params.len(), start.elapsed().as_secs_f64());
            for p in params.iter().filter(|p| p.default.is_some_and(|d| d != p.value)) {
                let what = ardutune_core::paramdoc::doc(&p.name).map_or("", |d| d.name.as_str());
                println!("{:<18} {:>12}  (default {:>10})  {what}", p.name, format_value(p.value as f64), format_value(p.default.unwrap_or(0.0) as f64));
            }
        }
        Cmd::Params { out, .. } => {
            let mut link = vehicle::connect(&cli.conn)?;
            let params = vehicle::fetch_params(&mut link)?;
            let path = vehicle::save_params(&mut link, &params, out.as_deref())?;
            println!("Saved {} parameters to {}", params.len(), path.display());
        }
        Cmd::Apply { file, apply_opts } => vehicle::apply_file(&cli.conn, &file, &(&apply_opts).into())?,
        Cmd::Logs { cmd: LogsCmd::List } => {
            let mut link = vehicle::connect(&cli.conn)?;
            vehicle::print_logs(&link.list_logs()?);
        }
        Cmd::Logs { cmd: LogsCmd::Download { id, out, check } } => {
            let mut link = vehicle::connect(&cli.conn)?;
            let path = vehicle::download(&mut link, id, out.as_deref())?;
            if check {
                println!();
                print_report(&assess(&open(&path)?));
            }
        }
        Cmd::Logs { cmd: LogsCmd::Delete { id } } => {
            let mut link = vehicle::delete_log(&cli.conn, id)?;
            println!("Deleted log {id}. Logs now on the vehicle:");
            vehicle::print_logs(&link.list_logs()?);
        }
        Cmd::Logs { cmd: LogsCmd::Erase } => {
            let mut link = vehicle::connect(&cli.conn)?;
            link.erase_all_logs()?;
            println!("All logs erased.");
        }
        Cmd::Logs { cmd: LogsCmd::Files } => {
            let mut link = vehicle::connect(&cli.conn)?;
            let (dir, _) = link.log_files()?;
            println!("{dir}:");
            for e in link.list_dir(dir)? {
                match e {
                    ardutune_link::ftp::Entry::File { name, size } => println!("  {name:<16} {size:>10} bytes"),
                    ardutune_link::ftp::Entry::Dir(name) => println!("  {name}/"),
                    ardutune_link::ftp::Entry::Skip => {}
                }
            }
        }
        Cmd::Sample { out, preset } => {
            let preset = match preset {
                SamplePreset::Ready => Preset::Ready,
                SamplePreset::Default => Preset::DefaultLogging,
            };
            let bytes = sample_flight(preset);
            std::fs::write(&out, &bytes).with_context(|| format!("writing {}", out.display()))?;
            println!("Wrote {} ({:.1} MB)", out.display(), bytes.len() as f64 / 1e6);
        }
        Cmd::Mcp { url, token } => mcp::run(&url, token)?,
        Cmd::MockVehicle { listen } => mock_vehicle(&listen)?,
    }
    Ok(())
}

/// Recomputes the report's recommendations against the vehicle's current
/// parameters (they may have changed since the flight) and applies them.
fn apply_recommendations(conn: &str, report: &Report, opts: &ApplyOptions) -> Result<()> {
    println!();
    let mut link = vehicle::connect(conn)?;
    let params = vehicle::fetch_params(&mut link)?;
    let wanted: Vec<Wanted> = report
        .recommendations_for(|n| params.get(n).map(|p| p.value as f64))
        .into_iter()
        .map(|c| Wanted { name: c.name, value: c.value, reason: Some(c.reason) })
        .collect();
    vehicle::apply(&mut link, &params, &wanted, opts)
}

fn compare_logs(logs: &[PathBuf], reference: usize, svg: Option<&std::path::Path>, json: bool) -> Result<()> {
    use ardutune_core::compare;
    let flights: Vec<compare::Flight> = logs
        .iter()
        .map(|p| {
            eprintln!("Analysing {} ...", p.display());
            open(p).map(|log| compare::analyse(&log, p.file_stem().map_or_else(|| p.display().to_string(), |s| s.to_string_lossy().into_owned())))
        })
        .collect::<Result<_>>()?;
    let c = compare::compare(&flights, reference.saturating_sub(1)).map_err(anyhow::Error::msg)?;
    if json {
        println!("{}", serde_json::to_string(&c)?);
        return Ok(());
    }
    let opt = |v: Option<f64>, digits: usize| v.map_or_else(|| "-".to_owned(), |x| format!("{x:.digits$}"));
    println!("{:<34} {:>7} {:>6} {:>10} {:>9} {:>7} {:>7}", "Flight", "flight", "vibe", "noise post", "hover Hz", "hover%", "motors");
    for (i, k) in c.cards.iter().enumerate() {
        let mark = if i == c.reference { "*" } else { " " };
        println!(
            "{mark}{:<33} {:>6.0}s {:>6} {:>10} {:>9} {:>7} {:>6}%",
            k.label,
            k.flight_s,
            opt(k.vibration, 0),
            opt(k.noise_post.or(k.noise_pre), 1),
            opt(k.hover_hz, 0),
            opt(k.hover_throttle.map(|h| h * 100.0), 0),
            opt(k.motor_spread_pct, 0)
        );
    }
    for a in &c.against {
        println!("\n{} against the reference:", c.cards[a.index].label);
        for (name, before, after) in &a.changes {
            let v = |x: &Option<f64>| x.map_or_else(|| "unset".to_owned(), ardutune_core::params::format_value);
            println!("  {name:<20} {} -> {}", v(before), v(after));
        }
        for f in &a.findings {
            println!("  - {f}");
        }
    }
    if let Some(dir) = svg {
        std::fs::create_dir_all(dir)?;
        if let Some(s) = &c.noise_svg {
            std::fs::write(dir.join("compare-noise.svg"), s)?;
        }
        if let Some(s) = &c.steps_svg {
            std::fs::write(dir.join("compare-steps.svg"), s)?;
        }
        println!("\nOverlays written to {}", dir.display());
    }
    Ok(())
}

fn mock_vehicle(listen: &str) -> Result<()> {
    let client = listen.replacen("udpin", "udpout", 1).replacen("tcpin", "tcpout", 1);
    let logs = vec![sample_flight(Preset::DefaultLogging), sample_flight(Preset::Ready)];
    let _mock = MockVehicle::start_on(listen, &client, MockState::quad(logs))?;
    println!("Simulated quad listening on {listen}. Try:");
    println!("  ardutune --conn {client} logs list");
    println!("Press Ctrl-C to stop.");
    loop {
        std::thread::park();
    }
}

fn open(path: &Path) -> Result<Log> {
    Log::open(path).with_context(|| format!("reading {}", path.display()))
}

fn info(log: &Log, fields: bool) {
    match log.firmware() {
        Some(fw) if !fw.text.is_empty() => println!("Firmware: {}", fw.text),
        Some(fw) => println!("Firmware: {}.{}.{}", fw.major, fw.minor, fw.patch),
        None => println!("Firmware: unknown"),
    }
    if let Some(span) = log.time_span() {
        println!("Duration: {:.1} s", span.duration());
    }
    let (flight, source) = log.flight();
    println!("Flight:   {:.1} s in {} period(s), from {source:?}", ardutune_core::log::total_duration(&flight), flight.len());
    println!("Params:   {}", log.params().len());
    let s = &log.stats;
    println!("Messages: {} ({} skipped bytes, {} corrupt dropped, truncated: {})", s.messages, s.skipped_bytes, s.bad_timestamps, s.truncated);
    println!();
    for t in log.tables().filter(|t| !t.is_empty()) {
        if fields {
            println!("{:<6} {:>9}  {}", t.name, t.len(), t.labels.join(", "));
        } else {
            println!("{:<6} {:>9}", t.name, t.len());
        }
    }
}

fn print_pid(r: &PidReport) {
    println!("ArduTune rate-loop PID analysis");
    println!("Rate data at {:.0} Hz.", r.sample_rate_hz);
    let opt = |v: Option<f64>| v.map_or("-".to_owned(), format_value);
    for a in &r.axes {
        let g = &a.gains;
        println!(
            "\n{} — P {} I {} D {} FF {}, D filter {}, angle P {}",
            a.axis.to_uppercase(),
            opt(g.p),
            opt(g.i),
            opt(g.d),
            opt(g.ff),
            g.fltd.map_or("-".to_owned(), |f| if f == 0.0 { "off".to_owned() } else { format!("{} Hz", format_value(f)) }),
            opt(g.angle_p)
        );
        match &a.step {
            Some(s) => {
                let ms = |v: Option<f64>| v.map_or("-".to_owned(), |v| format!("{v:.0} ms"));
                let caveat = if a.includes_autotune { ", includes AutoTune periods" } else { "" };
                println!(
                    "  Step response ({} windows{caveat}): overshoot {:.0}%, rise {}, delay {}, settles in {}, reaches {:.0}% of target",
                    s.windows,
                    s.overshoot_pct,
                    ms(s.rise_ms),
                    ms(s.delay_ms),
                    ms(s.settling_ms),
                    s.steady_state * 100.0
                );
            }
            None => println!("  Step response: not enough inputs on this axis."),
        }
        for f in &a.findings {
            println!("  - {f}");
        }
    }
    if !r.suggestions.is_empty() {
        println!("\nSuggested changes (apply with --apply):");
        for s in &r.suggestions {
            println!("  {:<38} {}", s.describe(), s.reason);
        }
    }
    if !r.autotune.is_empty() {
        println!("\nAutoTune finished these but they weren't saved (apply with --apply --pick autotune):");
        for s in &r.autotune {
            println!("  {}", s.describe());
        }
    }
    for n in &r.notes {
        println!("\nNote: {n}");
    }
    println!("\nChange gains in small steps and test-hover after each change. Fix the filters (ardutune filters) before tuning PIDs.");
}

fn print_filters(r: &FilterReport) {
    println!("ArduTune gyro filter simulator");
    println!("Recorded noise: {:.0} Hz gyro data; delay measured at {:.0} Hz.", r.sample_rate_hz, r.lag_ref_hz);
    match &r.validation {
        Some(v) => println!(
            "Check: simulating your current filters reproduces the logged filtered gyro within {:.1} dB ({:.0}-{:.0} Hz).",
            v.rms_error_db, v.band_hz.0, v.band_hz.1
        ),
        None => println!("Check: no logged post-filter data to compare the simulation against."),
    }

    println!("\n  {:<13} {:>12}  {:>16}  Settings", "", "Noise >45 Hz", "Delay");
    let row =
        |label: &str, e: &Evaluation| println!("  {label:<13} {:>8.2} °/s  {:>5.0}° {:>5.1} ms  {}", e.noise_rms, e.lag_deg, e.delay_ms, e.settings.describe());
    row("Current", &r.current);
    if let Some(e) = &r.recommended {
        row("Recommended", e);
    }
    if let Some(e) = &r.quieter {
        row("Quieter", e);
    }

    let print_changes = |title: &str, changes: &[Change]| {
        if changes.is_empty() {
            return;
        }
        println!("\n{title}");
        for c in changes {
            let now = c.current.map_or("unset".to_owned(), format_value);
            println!("  {:<17} {now} -> {}", c.name, format_value(c.value));
        }
    };
    match &r.recommended {
        Some(_) => print_changes("Recommended changes (same noise, less delay; apply with --apply):", &r.changes),
        None => println!("\nYour current filters are already a good balance: nothing gives the same noise with clearly less delay."),
    }
    print_changes("Quieter option (less noise, same delay; apply with --apply --pick quieter):", &r.quieter_changes);

    if r.frontier.len() > 2 {
        println!("\nOther trade-offs, from least delay to least noise:");
        let n = r.frontier.len();
        let picks: Vec<usize> = (0..6).map(|i| i * (n - 1) / 5).collect::<Vec<_>>();
        let mut last = usize::MAX;
        for i in picks {
            if i == last {
                continue;
            }
            last = i;
            let e = &r.frontier[i];
            println!("  {:>6.2} °/s  {:>5.0}° {:>5.1} ms  {}", e.noise_rms, e.lag_deg, e.delay_ms, e.settings.describe());
        }
    }
    for n in &r.notes {
        println!("\nNote: {n}");
    }
    println!(
        "\nFilters change how the attitude loop responds. After changing them, hover carefully first, watch for \
         oscillation (lower the rate D or P if it appears) and check motor temperatures after a short flight."
    );
}

fn print_noise(r: &NoiseReport) {
    println!("ArduTune gyro noise analysis");
    let source = match r.source {
        Source::BatchSampler => "batch sampler",
        Source::RawImu => "raw IMU logging",
    };
    println!("Data: {source} at {:.0} Hz, {}", r.sample_rate_hz, r.selection);
    if let (Some(m), Some((lo, hi))) = (r.hover_motor_hz, r.hover_motor_range_hz) {
        let each: Vec<String> = r.hover_motor_hz_by_motor.iter().map(|(n, f)| format!("{n}: {f:.0}")).collect();
        println!("Motor speed: {m:.1} Hz on average ({lo:.0}-{hi:.0} Hz; per motor {})", each.join(", "));
    }
    match r.noise_rms_post {
        Some(post) => println!(
            "Gyro noise above {:.0} Hz: {:.1} °/s before filters, {post:.1} °/s after ({:.0} dB less)",
            noise::MIN_NOISE_HZ,
            r.noise_rms_pre,
            20.0 * (r.noise_rms_pre / post.max(1e-9)).log10()
        ),
        None => println!("Gyro noise above {:.0} Hz: {:.1} °/s", noise::MIN_NOISE_HZ, r.noise_rms_pre),
    }

    println!("\nNoise peaks");
    if r.peaks.is_empty() {
        println!("  None stand out.");
    } else {
        println!("  {:>7}  {:>9}  {:>6}  {:<5}  {:<26}  {:>14}  Notched", "Freq", "Above flr", "Level", "Axis", "What", "Filters remove");
    }
    for p in &r.peaks {
        let what = match p.class {
            PeakClass::MotorHarmonic { harmonic, tracks_rpm } => format!(
                "motor harmonic {harmonic}{}",
                match tracks_rpm {
                    Some(true) => " (tracks)",
                    _ => "",
                }
            ),
            PeakClass::FixedFrequency => "fixed frequency".to_owned(),
            PeakClass::ControlBand => "control-band motion".to_owned(),
            PeakClass::Unknown => "unclassified".to_owned(),
        };
        let removed = p.filter_reduction_db.map_or("-".to_owned(), |d| format!("{d:.0} dB"));
        let notched = match p.notch_covered {
            Some(true) => "yes",
            Some(false) => "no",
            None => "-",
        };
        println!("  {:>4.0} Hz  {:>6.0} dB  {:>3.0} dB  {:<5}  {what:<26}  {removed:>14}  {notched}", p.freq_hz, p.prominence_db, p.level_db, p.axis);
    }

    println!("\nHarmonic notch");
    if r.notches.is_empty() {
        println!("  None enabled.");
    }
    for n in &r.notches {
        let centre = n.hover_center_hz.map_or("?".to_owned(), |c| format!("{c:.0} Hz"));
        let bw = n.bandwidth_hz.map_or("?".to_owned(), |b| format!("{b:.0} Hz"));
        let h: Vec<String> = n.harmonics.iter().map(u32::to_string).collect();
        println!("  {}: {}, centre ≈ {centre} at hover, bandwidth {bw}, harmonics {}", n.name, n.mode, h.join(", "));
    }

    if !r.findings.is_empty() {
        println!("\nFindings");
        for f in &r.findings {
            println!("  - {f}");
        }
    }
    for n in &r.notes {
        println!("\nNote: {n}");
    }
}

fn firmware(conn: &str, check: bool, flash: Option<&Path>, install: Option<&str>) -> Result<()> {
    use ardutune_link::firmware::{self, Apj, Channel, Stage};
    let mut link = vehicle::connect(conn)?;
    let info = link.firmware_info()?;
    println!("Firmware: {}", info.description.as_deref().unwrap_or("unknown"));
    if let Some(v) = &info.version {
        println!("Version:  {v}{}", info.git_hash.as_ref().map_or(String::new(), |h| format!(" ({h})")));
    }
    println!("Board:    {}{}", info.board.as_deref().unwrap_or("unknown"), info.board_id.map_or(String::new(), |id| format!(", board ID {id}")));
    if info.board.is_none() {
        for line in &info.banner {
            println!("  banner: {line}");
        }
    }

    if check {
        let board = info.board.as_deref().context("the vehicle didn't report its board name")?;
        println!("\nReleases for {board} on {}:", firmware::SERVER);
        for (channel, result) in firmware::available(board) {
            let line = match result {
                Ok(Some(v)) => {
                    let newer = info.version.as_ref().is_some_and(|cur| v.is_newer_than(cur));
                    format!("{v}{}", if newer { "  (newer)" } else { "" })
                }
                Ok(None) => "no build for this board".to_owned(),
                Err(e) => format!("couldn't check: {e}"),
            };
            println!("  {:<7} {line}", channel.dir());
        }
    }

    let (bytes, what) = match (flash, install) {
        (Some(path), _) => (std::fs::read(path).with_context(|| format!("reading {}", path.display()))?, path.display().to_string()),
        (None, Some(ch)) => {
            let channel = Channel::from_dir(ch).context("channel must be stable, beta or latest")?;
            let board = info.board.as_deref().context("the vehicle didn't report its board name")?;
            eprintln!("Downloading {} firmware for {board} ...", channel.dir());
            (firmware::download(channel, board).map_err(anyhow::Error::msg)?, format!("{} {board}", channel.dir()))
        }
        (None, None) => return Ok(()),
    };
    let apj = Apj::parse(&bytes).map_err(anyhow::Error::msg)?;
    if let Some(id) = info.board_id {
        if id != apj.board_id {
            anyhow::bail!("{what} is for board ID {} but this flight controller is board ID {id}; nothing written", apj.board_id);
        }
    }
    println!(
        "\nFirmware to flash: {what} ({} bytes, board ID {}{})",
        apj.image.len(),
        apj.board_id,
        apj.git_identity.as_deref().map_or(String::new(), |g| format!(", {g}"))
    );
    println!("Keep USB connected until it finishes. Parameters are normally kept, but back them up first: ardutune params");
    if !vehicle::confirm("Reboot into the bootloader and flash it now?", false)? {
        println!("Nothing written.");
        return Ok(());
    }
    link.reboot_to_bootloader()?;
    eprintln!("Waiting for the bootloader ...");
    let mut last = 0;
    let port = ardutune_link::flash_firmware(&apj, &mut |stage| match stage {
        Stage::Erasing => eprintln!("Erasing ..."),
        Stage::Programming { done, total } => {
            let pct = done * 100 / total.max(1);
            if pct >= last + 5 || done == total {
                last = pct;
                eprint!("\rProgramming {pct:>3}%");
            }
        }
        Stage::Verifying => eprintln!("\nVerifying ..."),
        Stage::Rebooting => eprintln!("Rebooting into the new firmware ..."),
    })
    .map_err(anyhow::Error::msg)?;
    println!("Flashed and verified via {port}. Reconnect in a few seconds and check the parameters.");
    Ok(())
}

fn compass_cal(conn: &str) -> Result<()> {
    use std::io::Write;
    let mut link = vehicle::connect(conn)?;
    println!("Away from steel, turn the vehicle slowly so each side points down in turn, then through the angles in between.");
    link.compass_cal_start()?;
    let mut cal = ardutune_link::CompassCal::default();
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(300);
    while !cal.finished() {
        if std::time::Instant::now() > deadline {
            link.compass_cal_finish(false)?;
            anyhow::bail!("the calibration didn't finish in 5 minutes; cancelled");
        }
        link.compass_cal_poll(&mut cal, std::time::Duration::from_millis(500))?;
        let bars: Vec<String> = cal.compasses.iter().map(|c| format!("compass {}: {:>3}% {}", c.id + 1, c.percent, c.status)).collect();
        print!("\r{}   ", bars.join("   "));
        std::io::stdout().flush()?;
    }
    println!();
    for c in &cal.compasses {
        let fit = c.fitness.map(|f| format!(", fitness {f:.1}")).unwrap_or_default();
        let ofs = c.offsets.map(|o| format!(", offsets {:.0} {:.0} {:.0}", o[0], o[1], o[2])).unwrap_or_default();
        println!("Compass {}: {}{fit}{ofs}", c.id + 1, c.status);
        if let Some(a) = &c.advice {
            println!("  {a}");
        }
    }
    if cal.compasses.iter().all(|c| c.ok) {
        if !cal.compasses.iter().all(|c| c.autosaved) {
            link.compass_cal_finish(true)?;
        }
        println!("Saved. Reboot the flight controller (`ardutune reboot`) to use the new calibration.");
    } else {
        println!("Nothing was saved. Try again.");
    }
    Ok(())
}

fn motor_test(conn: &str, throttle: f32, opts: &vehicle::ApplyOptions) -> Result<()> {
    use ardutune_core::motors::{self, Observation, Spin};
    let mut link = vehicle::connect(conn)?;
    let params = vehicle::fetch_params(&mut link)?;
    let p = |n: &str| params.get(n).map(|p| p.value as f64);
    let layout = motors::layout(p).map_err(anyhow::Error::msg)?;
    println!("{}: motors in test order (clockwise from the front right)", layout.frame);
    for pos in &layout.positions {
        match pos.spin {
            Some(s) => println!("  {}  {:<12} motor {} should spin {}", pos.letter, pos.name, pos.motor, s.name()),
            None => println!("  {}", pos.letter),
        }
    }
    println!("\nREMOVE ALL PROPELLERS. Connect the flight battery; the motors really spin.");
    if !vehicle::confirm("Are the propellers off?", false)? {
        return Ok(());
    }
    let mut seen = Vec::new();
    for (i, pos) in layout.positions.iter().enumerate() {
        vehicle::ask(&format!("\nPress Enter to spin test {} ({}).", pos.letter, if pos.name.is_empty() { "?" } else { &pos.name }))?;
        link.motor_test(i as u8 + 1, throttle, 2.0)?;
        if !layout.known {
            continue;
        }
        let names: Vec<String> = layout.positions.iter().enumerate().map(|(j, q)| format!("{} = {}", j + 1, q.name)).collect();
        let spun = loop {
            let a = vehicle::ask(&format!("Which motor spun? ({}, 0 = nothing)", names.join(", ")))?;
            match a.parse::<usize>() {
                Ok(0) => break None,
                Ok(n) if n <= layout.positions.len() => break Some(n - 1),
                _ => println!("Type a number."),
            }
        };
        let spin = if spun.is_some() {
            loop {
                match vehicle::ask("Direction seen from above? (cw / ccw)")?.as_str() {
                    "cw" => break Some(Spin::Cw),
                    "ccw" => break Some(Spin::Ccw),
                    _ => println!("Type cw or ccw."),
                }
            }
        } else {
            None
        };
        seen.push(Observation { spun, spin });
    }
    if !layout.known {
        println!("\nCompare with the motor order diagram for your frame in the ArduPilot documentation.");
        return Ok(());
    }
    let v = motors::check(p, &seen).map_err(anyhow::Error::msg)?;
    println!();
    for it in &v.items {
        println!("{} {}", if v.ok { "OK " } else { "-> " }, it.title);
        if !it.detail.is_empty() {
            println!("    {}", it.detail);
        }
    }
    if !v.changes.is_empty() {
        let wanted: Vec<vehicle::Wanted> =
            v.changes.iter().map(|c| vehicle::Wanted { name: c.name.clone(), value: c.value, reason: Some(c.reason.clone()) }).collect();
        vehicle::apply(&mut link, &params, &wanted, opts)?;
        if v.needs_reboot {
            println!("Reboot (`ardutune reboot`) for direction changes to take effect, then test again.");
        }
    }
    Ok(())
}

fn print_setup(g: &ardutune_core::setup::Guide) {
    println!("ArduTune setup guide");
    let tag = |s: Status| match s {
        Status::Fail => "FAIL",
        Status::Warn => "WARN",
        Status::Info => "INFO",
        Status::Pass => "PASS",
    };
    for (i, step) in g.steps.iter().enumerate() {
        println!("\n{}. {} [{}]", i + 1, step.title, tag(step.status));
        for it in &step.items {
            println!("  [{}] {}", tag(it.status), it.title);
            if !it.detail.is_empty() {
                println!("         {}", it.detail);
            }
        }
        if !step.changes.is_empty() {
            println!("  Suggested changes:");
            for c in &step.changes {
                let now = c.current.map_or("unset".to_owned(), format_value);
                println!("    {:<18} {now} -> {}   {}", c.name, format_value(c.value), c.reason);
            }
        }
    }
}

fn print_arming(r: &arming::Report) {
    println!("ArduTune pre-arm check");
    let gps: Vec<String> = r
        .gps
        .iter()
        .map(|g| {
            let mut t = g.fix.to_owned();
            if let Some(n) = g.satellites {
                t += &format!(", {n} satellites");
            }
            if let (Some(h), true) = (g.hdop, g.fix != "no GPS") {
                t += &format!(", HDOP {h:.2}");
            }
            if let Some(v) = g.speed.filter(|v| *v > 0.5) {
                t += &format!(", moving {v:.1} m/s");
            }
            t
        })
        .collect();
    println!("Mode: {}", r.mode.as_deref().unwrap_or("unknown"));
    println!("GPS:  {}", if gps.is_empty() { "no data".to_owned() } else { gps.join("; ") });
    if r.armed {
        println!("\nThe vehicle is armed.");
    } else {
        println!("\nReady to arm: {}", if r.ready { "yes" } else { "no" });
    }
    if !r.problems.is_empty() {
        println!("\nProblems, in the order to fix them");
    }
    for p in &r.problems {
        let tag = match p.status {
            Status::Fail => "FAIL",
            Status::Warn => "WARN",
            Status::Info => "INFO",
            Status::Pass => "PASS",
        };
        println!("  [{tag}] {}: {}", p.area, p.title);
        for m in &p.messages {
            println!("         Vehicle says: {m}");
        }
        if !p.advice.is_empty() {
            println!("         What to do: {}", p.advice);
        }
        if !p.changes.is_empty() {
            println!("         Suggested changes (write them from the app's Pre-arm check):");
            for c in &p.changes {
                let now = c.current.map_or("unset".to_owned(), format_value);
                println!("           {:<16} {now} -> {}   {}", c.name, format_value(c.value), c.reason);
            }
        }
    }
    println!("\nHow to arm this vehicle");
    for h in &r.how_to_arm {
        println!("  - {h}");
    }
}

fn print_finding(prefix: &str, f: &Finding) {
    let tag = match f.confidence {
        Confidence::High => "HIGH",
        Confidence::Medium => "MEDIUM",
        Confidence::Low => "LOW",
    };
    println!("  {prefix}[{tag}] {}", f.title);
    for e in &f.evidence {
        println!("       - {e}");
    }
    if let Some(a) = &f.advice {
        println!("       What to do: {a}");
    }
}

fn print_diagnosis(d: &Diagnosis) {
    println!("ArduTune incident diagnosis");
    if d.incidents.is_empty() {
        println!("\nNo loss of control or crash found in this log.");
    }
    for (n, inc) in d.incidents.iter().enumerate() {
        println!("\nIncident {}: {}", n + 1, inc.summary);
        println!("\n  Timeline");
        for e in &inc.timeline {
            println!("    {:>8.2} s  {}", e.time_s, e.text);
        }
        if !inc.findings.is_empty() {
            println!("\n  Likely causes, most likely first");
            for (i, f) in inc.findings.iter().enumerate() {
                print_finding(&format!("{}. ", i + 1), f);
            }
        }
        if !inc.ruled_out.is_empty() {
            println!("\n  Ruled out");
            for r in &inc.ruled_out {
                println!("    - {r}");
            }
        }
    }
    if !d.warnings.is_empty() {
        println!("\nOther problems in this flight");
        for w in &d.warnings {
            print_finding("", w);
        }
    }
}

fn print_report(r: &Report) {
    println!("ArduTune log readiness");
    println!("Firmware: {}", r.firmware.as_deref().unwrap_or("unknown"));
    println!("Log {:.0} s, flight {:.0} s", r.log_duration_s, r.flight_duration_s);

    for (area, heading) in [(Area::General, "General"), (Area::Vibration, "Vibration"), (Area::Filters, "Filters"), (Area::Pid, "PID")] {
        println!("\n{heading}");
        for c in r.checks.iter().filter(|c| c.area == area) {
            let tag = match c.status {
                Status::Pass => "PASS",
                Status::Info => "INFO",
                Status::Warn => "WARN",
                Status::Fail => "FAIL",
            };
            println!("  [{tag}] {}", c.title);
            if !c.detail.is_empty() {
                println!("         {}", c.detail);
            }
        }
    }

    let yes_no = |b: bool| if b { "yes" } else { "no" };
    println!("\nReady for filter tuning: {}", yes_no(r.filter_ready));
    println!("Ready for PID tuning:    {}", yes_no(r.pid_ready));

    if !r.recommended_params.is_empty() {
        println!("\nParameters to set before the next flight (write them with --apply)");
        for p in &r.recommended_params {
            let current = p.current.map_or("not in log".to_owned(), format_value);
            println!("  {} = {}  (now {current})\n      {}", p.name, format_value(p.value), p.reason);
        }
    }

    if r.flight_plan.is_empty() {
        return;
    }
    println!("\nNext test flight");
    for (i, step) in r.flight_plan.iter().enumerate() {
        println!("  {}. {step}", i + 1);
    }
}
