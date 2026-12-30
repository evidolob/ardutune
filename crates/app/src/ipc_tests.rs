//! The commands end to end through Tauri's IPC layer (mock runtime), with a
//! simulated vehicle on the other end of the MAVLink link.

use std::path::Path;

use ardutune_core::synth::{sample_flight, Preset};
use ardutune_link::mock::{MockState, MockVehicle};
use serde_json::{json, Value};
use tauri::test::{get_ipc_response, mock_builder, INVOKE_KEY};
use tauri::webview::{InvokeRequest, WebviewWindowBuilder};

/// The app's own origin: app commands are only reachable from it.
#[cfg(any(windows, target_os = "android"))]
const APP_URL: &str = "http://tauri.localhost";
#[cfg(not(any(windows, target_os = "android")))]
const APP_URL: &str = "tauri://localhost";

fn invoke(webview: &tauri::WebviewWindow<tauri::test::MockRuntime>, cmd: &str, args: Value) -> Result<Value, String> {
    get_ipc_response(
        webview,
        InvokeRequest {
            cmd: cmd.into(),
            callback: tauri::ipc::CallbackFn(0),
            error: tauri::ipc::CallbackFn(1),
            url: APP_URL.parse().unwrap(),
            body: tauri::ipc::InvokeBody::Json(args),
            headers: Default::default(),
            invoke_key: INVOKE_KEY.to_string(),
        },
    )
    .map(|body| body.deserialize::<Value>().unwrap())
    .map_err(|e| e.as_str().map_or(e.to_string(), str::to_owned))
}

/// One HTTP POST to the AI assistant server: (status code, JSON body).
fn mcp_post(port: u16, token: &str, body: &Value) -> (u16, Value) {
    use std::io::{Read, Write};
    let mut s = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
    let body = body.to_string();
    write!(s, "POST /mcp HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer {token}\r\nContent-Type: application/json\r\nAccept: application/json, text/event-stream\r\nContent-Length: {}\r\n\r\n{body}", body.len()).unwrap();
    let mut out = String::new();
    s.read_to_string(&mut out).unwrap();
    let code = out.split_whitespace().nth(1).and_then(|c| c.parse().ok()).unwrap_or(0);
    let json = out.split_once("\r\n\r\n").map(|(_, b)| b).filter(|b| !b.is_empty()).and_then(|b| serde_json::from_str(b).ok()).unwrap_or(Value::Null);
    (code, json)
}

#[test]
fn analyse_connect_download_write_and_reboot() {
    let data = std::env::temp_dir().join(format!("ardutune-ipc-test-{}", std::process::id()));
    std::env::set_var("ARDUTUNE_DATA_DIR", &data);
    let mock = MockVehicle::start(MockState::quad(vec![sample_flight(Preset::DefaultLogging), sample_flight(Preset::Ready)])).unwrap();

    let app = crate::setup(mock_builder()).build(tauri::generate_context!()).unwrap();
    let webview = WebviewWindowBuilder::new(&app, "main", Default::default()).build().unwrap();
    let call = |cmd: &str, args: Value| invoke(&webview, cmd, args);

    // A log that is ready for tuning: every analysis runs.
    let overview = call("open_sample", json!({})).unwrap();
    assert_eq!(overview["readiness"]["filter_ready"], json!(true));
    for kind in ["diagnose", "noise", "filters", "pid"] {
        let v = call("analysis", json!({ "kind": kind })).unwrap_or_else(|e| panic!("{kind}: {e}"));
        assert!(v["report"].is_object(), "{kind}");
        assert_eq!(v["svg"].is_string(), kind != "diagnose", "{kind}");
    }
    let filters = call("analysis", json!({ "kind": "filters" })).unwrap();
    assert!(filters["report"]["current"]["description"].as_str().unwrap().contains("low-pass"));
    assert!(filters["report"]["current"].get("spectrum_db").is_none(), "plot data is left out");

    assert_eq!(call("prepare_changes", json!({ "source": "pid" })).unwrap_err(), "Not connected to a vehicle.");

    mock.state().params.insert("STAT_BOOTCNT".into(), (12.0, ardutune_link::ParamType::MAV_PARAM_TYPE_INT16));
    let info = call("connect", json!({ "address": mock.client_address() })).unwrap();
    assert_eq!(info["params"].as_u64().unwrap() as usize, mock.state().params.len());
    assert_eq!(info["armed"], json!(false));

    // Nothing blocks arming on the simulated quad, then a compass problem.
    let report = call("arming_check", json!({ "listen_s": 1.0 })).unwrap();
    assert_eq!(report["ready"], json!(true), "{report}");
    mock.state().prearm_failures = vec!["Check mag field (xy diff:262>100)".into()];
    let report = call("arming_check", json!({ "listen_s": 1.0 })).unwrap();
    assert_eq!(report["ready"], json!(false));
    assert_eq!(report["problems"][0]["area"], "Compass");
    // A GPS that says the vehicle moves while it stands still: spoofing,
    // which also explains the compass failure.
    mock.state().gps_motion = (55.99, -12.03831, -77.05871);
    std::thread::sleep(std::time::Duration::from_millis(300));
    let report = call("arming_check", json!({ "listen_s": 1.0 })).unwrap();
    assert!(report["problems"][0]["title"].as_str().unwrap().contains("spoofed"), "{report}");
    assert_eq!(report["problems"][1]["status"], "warn", "compass failure put down to the GPS");
    assert!(report["gps"][0]["speed"].as_f64().unwrap() > 55.0);
    // Its fixes: GPS off and failsafes that land, written like any change.
    let plan = call("prepare_changes", json!({ "source": "prearm:GPS", "label": "turning the GPS off" })).unwrap();
    let names: Vec<&str> = plan["rows"].as_array().unwrap().iter().map(|r| r["name"].as_str().unwrap()).collect();
    assert_eq!(names, ["GPS1_TYPE", "FS_THR_ENABLE", "BATT_FS_LOW_ACT"], "{plan}");

    // Or GPS on a switch: the channel the pilot flips is found and checked.
    let flipper = {
        let state = mock.shared();
        std::thread::spawn(move || {
            for i in 0..12 {
                state.lock().unwrap().rc[6] = if i % 2 == 0 { 2011 } else { 999 };
                std::thread::sleep(std::time::Duration::from_millis(150));
            }
        })
    };
    let ch = call("detect_switch", json!({ "listenS": 1.5, "option": 65.0 })).unwrap();
    flipper.join().unwrap();
    assert_eq!(ch, json!(7));
    let plan = call("prepare_changes", json!({ "source": "switch:7:65", "label": "GPS off switch" })).unwrap();
    assert_eq!((plan["rows"][0]["name"].clone(), plan["rows"][0]["value"].clone()), (json!("RC7_OPTION"), json!(65.0)));
    assert!(call("prepare_changes", json!({ "source": "switch:5:65", "label": "x" })).unwrap_err().contains("already does"));
    mock.state().rc[6] = 1000;

    // RC channels: live values and what each does; a function removed;
    // radio calibration from captured ranges.
    let rc = call("rc_status", json!({})).unwrap();
    let chans = rc["view"]["channels"].as_array().unwrap();
    // The drone's reaction, with an edit that isn't written yet, and the check.
    let pitch = chans[1]["value"].as_u64().unwrap() as u16;
    mock.state().rc[1] = 1900;
    std::thread::sleep(std::time::Duration::from_millis(400));
    let args = |staged: Value| json!({ "staged": staged, "check": { "wanted": "pitch_forward", "start": [1500, 1500, 1000, 1500] } });
    let plain = call("rc_status", args(json!(null))).unwrap();
    assert!(plain["reaction"]["pitch_to"].as_f64().unwrap() > 10.0 && plain["check"]["result"] == "reversed", "{plain}");
    let reversed = call("rc_status", args(json!([["RC2_REVERSED", 1.0]]))).unwrap();
    assert!(reversed["reaction"]["pitch_to"].as_f64().unwrap() < -10.0 && reversed["check"]["result"] == "ok", "{reversed}");
    assert_ne!(plain["signature"], reversed["signature"]);
    mock.state().rc[1] = pitch;
    assert_eq!((chans[2]["role"].clone(), chans[2]["value"].clone()), (json!("Throttle"), json!(1000)), "{rc}");
    assert_eq!(chans[4]["kind"], "switch");
    assert_eq!(chans[5]["kind"], "mode");
    assert_eq!(chans[8]["value"], Value::Null, "channel 9 isn't received");
    // Live status: gathered from what every page reads, all values on request,
    // and still there while a task holds the link.
    std::thread::sleep(std::time::Duration::from_millis(400));
    let bar = call("live_status", json!({ "level": "bar" })).unwrap();
    assert!(bar["status"]["sensors"].is_array() && bar["status"]["lost"].is_u64(), "{bar}");
    assert_eq!(
        (bar["status"]["mode"].clone(), bar["status"]["gps_fix"].is_null(), bar["values"].as_array().unwrap().len()),
        (json!("Stabilize"), false, 0),
        "{bar}"
    );
    let live = call("live_status", json!({ "level": "full", "cells": 4 })).unwrap();
    let value = |id: &str| live["values"].as_array().unwrap().iter().find(|v| v["id"] == id).and_then(|v| v["value"].as_f64());
    assert!((value("pitch").unwrap() - 2.86).abs() < 0.01 && value("vibe-z") == Some(8.25), "{live}");
    assert!((value("cell-voltage").unwrap() * 4.0 - value("voltage").unwrap()).abs() < 1e-6);
    let raw = live["raw"].as_array().unwrap().iter().find(|m| m["name"] == "VIBRATION").unwrap().clone();
    assert!(raw["fields"].as_array().unwrap().contains(&json!(["vibration_z", "8.25"])), "{raw}");
    {
        let state = tauri::Manager::state::<crate::AppState>(&app);
        let _task = crate::lock(&state.vehicle);
        assert_eq!(call("live_status", json!({ "level": "full" })).unwrap()["status"]["mode"], "Stabilize");
    }
    // The texts of the pre-arm check are kept, and only new ones are sent again.
    let texts = live["texts"].as_array().unwrap();
    assert!(texts.iter().any(|t| t["text"].as_str().unwrap().starts_with("PreArm")), "{texts:?}");
    let last = texts.last().unwrap()["n"].clone();
    assert!(call("live_status", json!({ "level": "bar", "since": last })).unwrap()["texts"].as_array().unwrap().is_empty());

    let choices = call("rc_choices", json!({})).unwrap();
    assert!(choices["options"].as_array().unwrap().iter().any(|o| o[1] == "GPS Disable"));
    let plan = call("prepare_changes", json!({ "source": "switch:5:0", "label": "remove arm switch" })).unwrap();
    assert_eq!((plan["rows"][0]["name"].clone(), plan["rows"][0]["value"].clone()), (json!("RC5_OPTION"), json!(0.0)));
    let captured = json!([[1, 990, 2010, 1500], [2, 990, 2010, 1500], [3, 990, 2010, 990], [4, 990, 2010, 1500]]);
    let plan = call("prepare_changes", json!({ "source": "rc_calibration", "label": "radio calibration", "inputs": { "captured": captured } })).unwrap();
    let rows = plan["rows"].as_array().unwrap();
    assert!(rows.iter().any(|r| r["name"] == "RC1_MIN" && r["value"] == json!(990.0)), "{plan}");
    assert!(rows.iter().any(|r| r["name"] == "RC3_TRIM" && r["value"] == json!(990.0)), "throttle trim at the bottom");
    assert!(rc["view"]["notes"].as_array().unwrap().iter().any(|n| n["title"] == "The radio isn't calibrated"));
    mock.state().gps_motion = (0.02, 50.4501, 30.5234);
    mock.state().prearm_failures.clear();

    // The AI assistant (MCP): off until turned on; with the token it reads
    // the vehicle and proposes changes, which wait for the app's review.
    assert_eq!(call("mcp_status", json!({})).unwrap()["running"], json!(false));
    let st = call("mcp_set_enabled", json!({ "enabled": true })).unwrap();
    let url = st["url"].as_str().unwrap().to_owned();
    let port: u16 = url.trim_start_matches("http://127.0.0.1:").trim_end_matches("/mcp").parse().unwrap();
    let token = st["token"].as_str().unwrap().to_owned();
    assert_eq!(mcp_post(port, "wrong", &json!({ "jsonrpc": "2.0", "id": 1, "method": "ping" })).0, 401);
    let (code, init) = mcp_post(
        port,
        &token,
        &json!({ "jsonrpc": "2.0", "id": 1, "method": "initialize", "params": { "protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": { "name": "test", "version": "1" } } }),
    );
    assert_eq!((code, init["result"]["serverInfo"]["name"].clone()), (200, json!("ardutune")), "{init}");
    assert_eq!(mcp_post(port, &token, &json!({ "jsonrpc": "2.0", "method": "notifications/initialized" })).0, 202);
    let (_, list) = mcp_post(port, &token, &json!({ "jsonrpc": "2.0", "id": 2, "method": "tools/list" }));
    let names: Vec<&str> = list["result"]["tools"].as_array().unwrap().iter().map(|t| t["name"].as_str().unwrap()).collect();
    assert!(
        names.contains(&"propose_changes") && names.contains(&"analyse_log") && !names.iter().any(|n| n.contains("motor_test") || n.contains("reboot")),
        "{names:?}"
    );
    let tool = |id: u64, name: &str, args: Value| {
        mcp_post(port, &token, &json!({ "jsonrpc": "2.0", "id": id, "method": "tools/call", "params": { "name": name, "arguments": args } })).1
    };
    let status = tool(3, "vehicle_status", json!({}));
    assert_eq!(status["result"]["isError"], json!(false), "{status}");
    let params = tool(4, "get_parameters", json!({ "names": ["SERIAL4_PROTOCOL"] }));
    let text = params["result"]["content"][0]["text"].as_str().unwrap();
    assert!(text.contains("SERIAL4_PROTOCOL") && text.contains("\"matched\": 1"), "{text}");
    let proposal = tool(
        5,
        "propose_changes",
        json!({ "title": "ESC telemetry on SERIAL4", "changes": [{ "name": "SERIAL4_PROTOCOL", "value": 16, "reason": "ESC telemetry wire on SERIAL4" }] }),
    );
    let text = proposal["result"]["content"][0]["text"].as_str().unwrap();
    assert!(text.contains("shown_for_review") && text.contains("ESC telemetry wire on SERIAL4"), "{text}");
    assert_eq!(mock.state().params["SERIAL4_PROTOCOL"].0, -1.0, "nothing written by the proposal itself");
    let written = call("apply_changes", json!({})).unwrap();
    assert_eq!(written["results"][0]["value"], json!(16.0), "{written}");
    let last = tool(6, "last_write_result", json!({}));
    assert!(last["result"]["content"][0]["text"].as_str().unwrap().contains("SERIAL4_PROTOCOL"), "{last}");
    let raw = tool(8, "log_query", json!({ "type": "RATE", "fields": ["R"], "max_rows": 5 }));
    let text = raw["result"]["content"][0]["text"].as_str().unwrap();
    assert!(text.contains("\"time_s\"") && text.contains("\"every_nth\""), "{text}");
    let types = tool(9, "log_message_types", json!({}));
    assert!(types["result"]["content"][0]["text"].as_str().unwrap().contains("\"RATE\""));
    let unknown = tool(7, "motor_test", json!({}));
    assert_eq!(unknown["result"]["isError"], json!(true));
    assert_eq!(call("mcp_status", json!({})).unwrap()["activity"].as_array().unwrap().len(), 7);
    // Prompts for common jobs, and resources to read.
    assert!(init["result"]["capabilities"]["prompts"].is_object() && init["result"]["capabilities"]["resources"].is_object(), "{init}");
    let (_, prompts) = mcp_post(port, &token, &json!({ "jsonrpc": "2.0", "id": 10, "method": "prompts/list" }));
    assert!(prompts["result"]["prompts"].as_array().unwrap().iter().any(|p| p["name"] == "why_wont_it_arm"), "{prompts}");
    let (_, arm) = mcp_post(
        port,
        &token,
        &json!({ "jsonrpc": "2.0", "id": 11, "method": "prompts/get", "params": { "name": "tune_filters", "arguments": { "log": "/l/log_9.bin" } } }),
    );
    let text = arm["result"]["messages"][0]["content"]["text"].as_str().unwrap();
    assert!(text.contains("/l/log_9.bin") && text.contains("analyse_log filters") && text.contains("propose_recommendation"), "{text}");
    let (_, res) = mcp_post(
        port,
        &token,
        &json!({ "jsonrpc": "2.0", "id": 12, "method": "resources/read", "params": { "uri": "ardutune://parameter/SERIAL4_PROTOCOL" } }),
    );
    let text = res["result"]["contents"][0]["text"].as_str().unwrap();
    assert!(text.contains("\"value\": 16.0") && text.contains("\"doc\""), "{text}");
    let (_, missing) = mcp_post(port, &token, &json!({ "jsonrpc": "2.0", "id": 13, "method": "resources/read", "params": { "uri": "ardutune://nothing" } }));
    assert!(missing["error"].is_object(), "{missing}");
    // Read-only: no propose tools listed, and calling one is refused.
    call("mcp_set_read_only", json!({ "readOnly": true })).unwrap();
    let (_, list) = mcp_post(port, &token, &json!({ "jsonrpc": "2.0", "id": 14, "method": "tools/list" }));
    let names: Vec<&str> = list["result"]["tools"].as_array().unwrap().iter().map(|t| t["name"].as_str().unwrap()).collect();
    assert!(!names.contains(&"propose_changes") && names.contains(&"analyse_log"), "{names:?}");
    let refused = tool(15, "propose_changes", json!({ "title": "x", "changes": [{ "name": "SERIAL4_PROTOCOL", "value": 16 }] }));
    assert_eq!(refused["result"]["isError"], json!(true), "{refused}");
    assert!(call("mcp_status", json!({})).unwrap()["read_only"] == json!(true));
    call("mcp_set_read_only", json!({ "readOnly": false })).unwrap();
    call("mcp_set_enabled", json!({ "enabled": false })).unwrap();
    assert!(std::net::TcpStream::connect(("127.0.0.1", port)).is_err() || call("mcp_status", json!({})).unwrap()["running"] == json!(false));
    call("prepare_changes", json!({ "source": "edits", "label": "undo", "values": [["SERIAL4_PROTOCOL", -1.0]] })).unwrap();
    call("apply_changes", json!({})).unwrap();

    // AutoTune: checks for a 15-inch, settings for its size, writable.
    let at = call("autotune_status", json!({ "propIn": 15.0 })).unwrap();
    assert_eq!(at["recommended"][0]["name"], json!("AUTOTUNE_AGGR"), "{at}");
    assert_eq!(at["steps"].as_array().unwrap().len(), 5);
    let plan = call("prepare_changes", json!({ "source": "autotune:recommended:15", "label": "AutoTune settings" })).unwrap();
    assert!(plan["rows"].as_array().unwrap().iter().any(|r| r["name"] == "AUTOTUNE_AGGR" && r["value"] == json!(0.075)), "{plan}");

    // Basic configuration: settings by group, no problems on the simulated quad.
    let cfg = call("vehicle_config", json!({})).unwrap();
    assert_eq!(cfg["groups"][0]["title"], json!("Frame"), "{cfg}");
    assert_eq!(cfg["motor_mask"], json!(15));
    assert!(cfg["checks"].as_array().unwrap().is_empty(), "{cfg}");

    // OSD: the simulated quad has HD goggles on SERIAL2 and nothing to fix; a
    // starting layout is written and read back.
    let osd = call("osd_page", json!({})).unwrap();
    assert_eq!(osd["kind"], "displayport", "{osd}");
    assert_eq!(osd["values"]["OSD1_ALTITUDE_X"], json!(46.0));
    assert!(osd["checks"].as_array().unwrap().is_empty(), "{osd}");
    call("prepare_changes", json!({ "source": "osd:layout:1:minimal:53:20", "label": "writing an OSD layout" })).unwrap();
    call("apply_changes", json!({ "backup": false })).unwrap();
    let osd = call("osd_page", json!({})).unwrap();
    assert_eq!((&osd["values"]["OSD1_ALTITUDE_EN"], &osd["values"]["OSD1_BAT_VOLT_X"]), (&json!(0.0), &json!(46.0)), "{osd}");

    // PIDs: the gains per axis; an edited one is written and read back.
    let gains = call("vehicle_gains", json!({})).unwrap();
    let p = &gains["axes"][0]["rate"][0];
    assert_eq!((&p["name"], &p["range"]), (&json!("ATC_RAT_RLL_P"), &json!([0.0, 0.35])), "{gains}");
    call("prepare_changes", json!({ "source": "edits", "label": "PIDs", "values": [["ATC_RAT_RLL_P", 0.125]] })).unwrap();
    call("apply_changes", json!({})).unwrap();
    assert_eq!(call("vehicle_gains", json!({})).unwrap()["axes"][0]["rate"][0]["value"], json!(0.125));
    call("prepare_changes", json!({ "source": "edits", "label": "undo", "values": [["ATC_RAT_RLL_P", 0.135]] })).unwrap();
    call("apply_changes", json!({})).unwrap();

    // Serial ports: names and traffic from @SYS/uarts.txt, live GPS and
    // receiver; a common setup proposed for a port.
    let ports = call("serial_status", json!({})).unwrap();
    let row = |n: u64| ports["ports"].as_array().unwrap().iter().find(|p| p["n"] == json!(n)).unwrap().clone();
    assert_eq!((row(3)["hw"].clone(), row(3)["live"].clone()), (json!("USART3"), json!("GPS 1: 3D fix")), "{ports}");
    assert_eq!((row(6)["live"].clone(), row(6)["setup"].clone()), (json!("receiver: signal"), json!("elrs")), "RC_OPTIONS has the 420 kbaud bit");
    assert_eq!(row(2)["setup"], json!("osd"));
    assert!(ports["checks"].as_array().unwrap().is_empty(), "{ports}");
    let plan = call("prepare_changes", json!({ "source": "serial:4:esc", "label": "ESC telemetry" })).unwrap();
    assert!(plan["rows"].as_array().unwrap().iter().any(|r| r["name"] == "SERIAL4_PROTOCOL" && r["value"] == json!(16.0)), "{plan}");
    assert!(call("prepare_changes", json!({ "source": "serial:4:elrs", "label": "x" })).unwrap_err().contains("SERIAL6 already has it"));
    // With SERIAL6 turned off in the save bar the receiver can move there. It
    // is only worked out: what was prepared before is still what gets written.
    let moved = call("prepare_changes", json!({ "source": "serial:4:elrs", "staged": [["SERIAL6_PROTOCOL", -1.0]] })).unwrap();
    let row = |plan: &Value, n: &str| plan["rows"].as_array().unwrap().iter().find(|r| r["name"] == n).cloned();
    assert_eq!(row(&moved, "SERIAL4_PROTOCOL").unwrap()["reboot"], json!(true), "{moved}");
    let back = call("prepare_changes", json!({ "source": "serial:6:elrs", "staged": [["SERIAL6_PROTOCOL", -1.0]] })).unwrap();
    assert!(
        row(&back, "SERIAL6_PROTOCOL").is_none() && back["unchanged"].as_array().unwrap().contains(&json!("SERIAL6_PROTOCOL")),
        "the drone already has it: {back}"
    );
    let written = call("apply_changes", json!({ "names": ["SERIAL4_PROTOCOL", "SERIAL6_PROTOCOL"] })).unwrap();
    assert_eq!(written["results"][0]["value"], json!(16.0), "the ESC telemetry prepared above: {written}");
    call("prepare_changes", json!({ "source": "edits", "label": "undo", "values": [["SERIAL4_PROTOCOL", -1.0]] })).unwrap();
    call("apply_changes", json!({})).unwrap();

    // GPS page: a healthy GPS on SERIAL3 whose position is remembered; then a
    // spoofed one far away, with GPS off offered and the place accepted.
    let page = call("gps_status", json!({})).unwrap();
    assert_eq!((page["units"][0]["fix"].clone(), page["units"][0]["port"].clone()), (json!("3D fix"), json!("SERIAL3")), "{page}");
    assert_eq!(page["units"][0]["h_acc"], json!(1.4));
    assert_eq!(page["ekf"]["using_gps"], json!(true));
    assert!(page["trusted"].as_bool().unwrap() && page["checks"].as_array().unwrap().is_empty(), "{page}");
    let drones = call("list_drones", json!({})).unwrap();
    assert!(drones.to_string().contains("\"last_position\""), "{drones}");
    mock.state().gps_motion = (55.99, -12.03831, -77.05871);
    let page = call("gps_status", json!({})).unwrap();
    assert!(page["checks"][0]["title"].as_str().unwrap().contains("56 m/s"), "{page}");
    assert!(page["checks"][1]["title"].as_str().unwrap().contains("km from where it was last seen"), "{page}");
    let plan = call("prepare_changes", json!({ "source": "gps:0", "label": "GPS off" })).unwrap();
    assert!(plan["rows"].as_array().unwrap().iter().any(|r| r["name"] == "GPS1_TYPE" && r["value"] == json!(0.0)), "{plan}");
    call("gps_accept_position", json!({})).unwrap();
    mock.state().gps_motion = (0.02, -12.03831, -77.05871);
    let page = call("gps_status", json!({})).unwrap();
    assert!(page["checks"].as_array().unwrap().is_empty(), "accepted: {page}");
    mock.state().gps_motion = (0.02, 50.4501, 30.5234);
    call("gps_accept_position", json!({})).ok();

    // The setup guide covers every step and proposes logging changes for the
    // simulated quad's default logging; they can be written like any other.
    let guide = call("setup_guide", json!({})).unwrap();
    let steps = guide["steps"].as_array().unwrap();
    assert_eq!(steps.len(), 7);
    let logging = steps.iter().find(|s| s["id"] == "logging").unwrap();
    assert!(!logging["changes"].as_array().unwrap().is_empty(), "{logging}");
    let plan = call("prepare_changes", json!({ "source": "setup:logging", "label": "writing logging for tuning" })).unwrap();
    assert!(!plan["rows"].as_array().unwrap().is_empty());

    // Logging presets: the simulated quad has ArduPilot's default (normal)
    // logging; switching to tuning logs is written and read back, AutoTune
    // then no longer asks for it, and normal logs undo it.
    let logs = call("logging_status", json!({})).unwrap();
    assert_eq!(logs["mode"], "normal", "{logs}");
    assert!(logs["normal"].as_array().unwrap().is_empty(), "{logs}");
    let at = call("autotune_status", json!({ "prop_in": 9.0 })).unwrap();
    assert!(at["checks"].as_array().unwrap().iter().any(|c| c["id"] == "logging"), "{at}");
    call("prepare_changes", json!({ "source": "logging:tuning", "label": "writing tuning logs" })).unwrap();
    let applied = call("apply_changes", json!({ "backup": false })).unwrap();
    assert!(applied["results"].as_array().unwrap().iter().all(|r| r["error"].is_null()), "{applied}");
    assert_eq!(call("logging_status", json!({})).unwrap()["mode"], "tuning");
    let at = call("autotune_status", json!({ "prop_in": 9.0 })).unwrap();
    assert!(at["checks"].as_array().unwrap().iter().all(|c| c["id"] != "logging"), "{at}");
    call("prepare_changes", json!({ "source": "logging:normal", "label": "writing normal logs" })).unwrap();
    call("apply_changes", json!({ "backup": false })).unwrap();
    assert_eq!(call("logging_status", json!({})).unwrap()["mode"], "normal");

    // Battery and failsafes: a live reading, the pack, and sensor calibration
    // planned like any write.
    let page = call("battery_page", json!({})).unwrap();
    assert_eq!(page["live"]["volts"], json!(16.12), "{page}");
    assert_eq!((page["live"]["amps"].clone(), page["live"]["consumed_mah"].clone()), (json!(1.5), json!(230.0)));
    assert!(page["failsafe_items"].as_array().is_some_and(|i| !i.is_empty()), "{page}");
    call("prepare_changes", json!({ "source": "battery", "label": "writing battery and failsafe settings" })).unwrap();
    let volts = call("prepare_changes", json!({ "source": "battery_volts", "label": "voltage calibration", "inputs": { "readings": [16.12, 16.5] } }));
    match volts {
        Ok(plan) => assert_eq!(plan["rows"][0]["name"], "BATT_VOLT_MULT", "{plan}"),
        Err(e) => assert!(e.contains("BATT_VOLT_MULT"), "{e}"),
    }

    // Accelerometer: the six positions the vehicle asks for, confirmed one by
    // one, then level; the parameters are read again after each.
    let before = call("accel_status", json!({})).unwrap();
    assert!(before["offsets"].is_array(), "{before}");
    call("accel_cal_start", json!({})).unwrap();
    let mut asked = Vec::new();
    for _ in 0..30 {
        let cal = call("accel_cal_poll", json!({})).unwrap();
        if !cal["done"].is_null() {
            assert_eq!(cal["done"], json!(true), "{cal}");
            break;
        }
        if let Some(pos) = cal["position"].as_u64().filter(|p| !asked.contains(p)) {
            asked.push(pos);
            call("accel_cal_place", json!({ "position": pos })).unwrap();
        }
    }
    assert_eq!(asked, [1, 2, 3, 4, 5, 6]);
    assert!(call("accel_cal_poll", json!({})).unwrap_err().contains("No accelerometer calibration"), "finished");
    let level = call("accel_level", json!({})).unwrap();
    assert!(level["calibrated"].is_boolean() || level["calibrated"].is_null(), "{level}");
    call("accel_level", json!({ "simple": true })).unwrap();
    assert_eq!(mock.state().accel_cals, ["full", "level", "simple"]);

    // Drone profile: seeded from the vehicle, saved per drone (it survives
    // as part of drones.json), validated, and its implied changes planned
    // like any write.
    let v = call("drone_profile", json!({})).unwrap();
    assert!(v["missing"].as_array().unwrap().iter().any(|m| m == "prop size"), "{v}");
    let mut profile = v["profile"].clone();
    profile["prop_in"] = json!(9.0);
    profile["blades"] = json!(3);
    profile["cells"] = json!(6);
    profile["chemistry"] = json!("li_ion");
    profile["capacity_mah"] = json!(5200.0);
    let saved = call("save_drone_profile", json!({ "profile": profile })).unwrap();
    assert_eq!((saved["profile"]["prop_in"].clone(), saved["profile"]["blades"].clone()), (json!(9.0), json!(3)));
    assert!(saved["profile"]["updated"].is_string(), "{saved}");
    assert_eq!(call("drone_profile", json!({})).unwrap()["profile"]["blades"], json!(3), "stored");
    let plan = call("prepare_changes", json!({ "source": "profile", "label": "writing the build" })).unwrap();
    let rows = plan["rows"].as_array().unwrap();
    assert!(rows.iter().any(|r| r["name"] == "BATT_CAPACITY" && r["value"] == json!(5200.0)), "the new pack: {plan}");
    // A second save that changes the props keeps the first build, dated.
    let mut two = saved["profile"].clone();
    two["blades"] = json!(2);
    call("save_drone_profile", json!({ "profile": two })).unwrap();
    let drones: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(data.join("drones.json")).unwrap()).unwrap();
    let kept = &drones[0]["earlier_builds"];
    assert_eq!((kept.as_array().map(|a| a.len()), kept[0]["blades"].clone()), (Some(1), json!(3)), "{drones}");
    let mut bad = saved["profile"].clone();
    bad["prop_in"] = json!(80.0);
    assert!(call("save_drone_profile", json!({ "profile": bad })).unwrap_err().contains("Prop size"));

    // Initial tune from prop size: calculated, then planned like any write.
    let pack = call("vehicle_pack", json!({})).unwrap();
    assert!(pack["cells"].as_u64().unwrap() >= 1, "{pack}");
    let tune = json!({ "prop_in": 9.0, "cells": 4, "chemistry": "li_po" });
    let result = call("initial_tune", json!({ "tune": tune })).unwrap();
    let gyro = result["changes"].as_array().unwrap().iter().find(|c| c["name"] == "INS_GYRO_FILTER").map(|c| c["value"].clone());
    assert!(gyro.is_none() || gyro == Some(json!(46.0)), "{result}");
    let plan = call("prepare_changes", json!({ "source": "initial_tune", "label": "writing initial tune", "inputs": { "tune": tune } })).unwrap();
    assert_eq!(plan["rows"].as_array().unwrap().len(), result["changes"].as_array().unwrap().len());
    assert!(call("initial_tune", json!({ "tune": { "prop_in": 0.0 } })).unwrap_err().contains("Prop size"));

    // Motor test: the expected layout, a spin, and a reversed back-left
    // motor fixed through SERVO_BLH_RVMASK.
    let layout = call("motor_layout", json!({})).unwrap();
    assert_eq!(layout["positions"][0]["name"], "front right", "{layout}");
    call("motor_test", json!({ "seq": 1, "throttle": 7.0, "seconds": 0.5 })).unwrap();
    assert_eq!(mock.state().motor_tests, vec![(1, 7.0, 0.5)]);
    std::thread::sleep(std::time::Duration::from_millis(700)); // the spin ends
    let seen = json!([{ "spun": 0, "spin": "ccw" }, { "spun": 1, "spin": "cw" }, { "spun": 2, "spin": "cw" }, { "spun": 3, "spin": "cw" }]);
    let verdict = call("motor_check", json!({ "observations": seen })).unwrap();
    assert_eq!(verdict["ok"], json!(false));
    assert_eq!(verdict["changes"][0]["name"], "SERVO_BLH_RVMASK", "{verdict}");
    let plan = call("prepare_changes", json!({ "source": "motors", "label": "writing motor fixes", "inputs": { "observations": seen } })).unwrap();
    assert_eq!(plan["rows"][0]["value"], json!(4.0), "{plan}");
    // Props out: the reversed layout is one change of frame type.
    assert_eq!(layout["reversed"][0], json!(18));
    let plan = call("prepare_changes", json!({ "source": "frame:18", "label": "props out" })).unwrap();
    assert_eq!((plan["rows"][0]["name"].clone(), plan["rows"][0]["value"].clone()), (json!("FRAME_TYPE"), json!(18.0)));

    // Compass calibration: started, followed to the end, saved.
    assert!(call("compass_cal_poll", json!({})).unwrap_err().contains("No compass calibration"));
    call("compass_cal_start", json!({})).unwrap();
    let mut cal = Value::Null;
    for _ in 0..20 {
        cal = call("compass_cal_poll", json!({})).unwrap();
        if cal["compasses"].as_array().is_some_and(|c| !c.is_empty() && c.iter().all(|c| c["done"] == json!(true))) {
            break;
        }
    }
    assert_eq!(cal["compasses"][0]["status"], "success", "{cal}");
    assert_eq!(cal["compasses"][0]["autosaved"], json!(true));
    call("compass_cal_finish", json!({ "accept": false })).unwrap();
    assert_eq!(mock.state().mag_cal_cancels, 1);

    // The full parameter list: values, defaults, docs; edits are planned
    // with warnings for suspicious values, then written like anything else.
    let table = call("param_table", json!({})).unwrap();
    let rows = table["rows"].as_array().unwrap();
    assert_eq!(rows.len(), mock.state().params.len());
    assert_eq!(table["has_defaults"], json!(true));
    let mode = rows.iter().find(|r| r["name"] == "INS_HNTCH_MODE").unwrap();
    assert!(mode["doc"]["values"].as_array().unwrap().len() >= 4, "{mode}");
    let edits = json!([["ATC_RAT_RLL_P", 2.0], ["ATC_RAT_RLL_D", 0.004]]);
    let plan = call("prepare_changes", json!({ "source": "edits", "label": "writing parameter edits", "values": edits })).unwrap();
    let rows = plan["rows"].as_array().unwrap();
    let rll = rows.iter().find(|r| r["name"] == "ATC_RAT_RLL_P").unwrap();
    assert!(rll["reason"].as_str().unwrap().contains("outside the documented range"), "{plan}");
    let result = call("apply_changes", json!({ "names": ["ATC_RAT_RLL_D"] })).unwrap();
    assert_eq!(result["backup"], Value::Null, "no backup unless asked");
    assert!((mock.state().params["ATC_RAT_RLL_D"].0 - 0.004).abs() < 1e-6);

    // Firmware: what it runs, and firmware files checked against the board.
    let info = call("firmware_info", json!({})).unwrap();
    assert_eq!((info["version"].as_str(), info["board_id"].as_u64()), (Some("4.7.0-dev"), Some(1048)), "{info}");
    let good = data.join("good.apj");
    std::fs::create_dir_all(&data).unwrap();
    std::fs::write(&good, ardutune_link::firmware::make_apj(1048, &[1, 2, 3, 4, 5], "KakuteH7-bdshot")).unwrap();
    let prepared = call("firmware_prepare", json!({ "source": "file", "path": good })).unwrap();
    assert_eq!(prepared["matches_board"], json!(true));
    let wrong = data.join("wrong.apj");
    std::fs::write(&wrong, ardutune_link::firmware::make_apj(9, &[1, 2, 3, 4], "OtherBoard")).unwrap();
    let err = call("firmware_prepare", json!({ "source": "file", "path": wrong })).unwrap_err();
    assert!(err.contains("board ID 9"), "{err}");

    // Download the vehicle's log (default logging: not enough for tuning) and open it.
    let logs = call("list_vehicle_logs", json!({})).unwrap();
    assert!(logs.as_array().unwrap().iter().all(|l| l["downloaded"].is_null()), "nothing downloaded yet: {logs}");
    let id = logs[0]["id"].clone();
    let path = call("download_vehicle_log", json!({ "id": id })).unwrap();
    let path = path.as_str().unwrap();
    assert!(Path::new(path).starts_with(data.join("logs")));
    assert!(path.ends_with("_boot11_kakuteh7-bdshot-353533.bin"), "named by power-up and vehicle: {path}");
    // The list now points at the copy, and only for that log.
    let logs = call("list_vehicle_logs", json!({})).unwrap();
    let marked: Vec<_> = logs.as_array().unwrap().iter().filter(|l| !l["downloaded"].is_null()).collect();
    assert_eq!(marked.len(), 1, "{logs}");
    assert_eq!((marked[0]["id"].clone(), marked[0]["downloaded"].as_str()), (id.clone(), Some(path)));
    let overview = call("open_log", json!({ "path": path })).unwrap();
    assert_eq!(overview["readiness"]["filter_ready"], json!(false));
    assert_eq!(overview["vehicle"]["label"], "KakuteH7-bdshot …353533");

    // Flight history: the log is filed under the connected vehicle, from
    // the flight controller ID in its banner; an imported log joins it.
    let groups = call("flight_history", json!({})).unwrap();
    assert_eq!(groups.as_array().unwrap().len(), 1, "{groups}");
    assert_eq!((groups[0]["connected"].clone(), groups[0]["flights"].as_array().unwrap().len()), (json!(true), 1));
    assert!(groups[0]["flights"][0]["summary"]["flight_s"].as_f64().unwrap() > 10.0);
    let sample = std::env::temp_dir().join(format!("ardutune-import-{}.bin", std::process::id()));
    std::fs::write(&sample, sample_flight(Preset::Ready)).unwrap();
    let imported = call("import_log", json!({ "path": sample })).unwrap();
    assert!(Path::new(imported.as_str().unwrap()).starts_with(data.join("logs")));
    let groups = call("flight_history", json!({})).unwrap();
    let flights = groups[0]["flights"].as_array().unwrap();
    assert_eq!(flights.len(), 2, "{groups}");
    // Ordered by power-up count, not by clock or file time: the imported
    // (later boot) flight is newest, numbered 2.
    assert_eq!((flights[0]["number"].clone(), flights[0]["summary"]["boot_count"].clone()), (json!(2), json!(12)));
    assert_eq!(flights[0]["when"], Value::Null, "no GPS fix, no date");
    assert!(data.join("logs").join(".ardutune-summaries.json").is_file(), "summaries are cached");
    // Only logs of the folder can be deleted, and nothing goes when one of them can't.
    assert!(call("delete_logs", json!({ "paths": [imported, sample] })).is_err(), "a file elsewhere stays");
    assert!(call("delete_logs", json!({ "paths": [data.join("logs").join(".ardutune-summaries.json")] })).is_err());
    assert!(sample.is_file() && Path::new(imported.as_str().unwrap()).is_file());
    call("delete_logs", json!({ "paths": [imported] })).unwrap();
    assert!(!Path::new(imported.as_str().unwrap()).exists());
    assert_eq!(call("flight_history", json!({})).unwrap()[0]["flights"].as_array().unwrap().len(), 1);
    let _ = std::fs::remove_file(&sample);
    assert_eq!(call("prepare_changes", json!({ "source": "pid" })).unwrap_err(), "Run the PID analysis first.", "results of the previous log are gone");

    // Write the logging recommendations: planned against live values, backed up, verified.
    let plan = call("prepare_changes", json!({ "source": "readiness" })).unwrap();
    let rows = plan["rows"].as_array().unwrap();
    assert!(rows.iter().any(|r| r["name"] == "INS_RAW_LOG_OPT"), "{plan}");
    let result = call("apply_changes", json!({ "backup": true })).unwrap();
    let results = result["results"].as_array().unwrap();
    assert_eq!(results.len(), rows.len());
    assert!(results.iter().all(|r| r["error"].is_null()), "{result}");
    assert!(Path::new(result["backup"].as_str().unwrap()).is_file());
    assert_eq!(mock.state().params["INS_RAW_LOG_OPT"].0, 9.0);
    assert_eq!(call("apply_changes", json!({})).unwrap_err(), "Nothing to write.");

    // Already applied: planning again finds nothing to change.
    let plan = call("prepare_changes", json!({ "source": "readiness" })).unwrap();
    assert!(plan["rows"].as_array().unwrap().is_empty(), "{plan}");

    // Delete the downloaded log, then erase what's left.
    let mock_logs = mock.state().logs.len();
    let newest = mock_logs as u16;
    let err = call("delete_vehicle_log", json!({ "id": newest })).unwrap_err();
    assert!(err.contains("newest log"), "{err}");
    let left = call("delete_vehicle_log", json!({ "id": newest, "rebootFirst": true })).unwrap();
    assert_eq!(left.as_array().unwrap().len(), mock_logs - 1);
    assert_eq!(mock.state().reboots, 1);
    assert_eq!(call("vehicle_status", json!({})).unwrap()["system_id"], json!(1), "still connected after the reboot");
    assert_eq!(call("erase_vehicle_logs", json!({})).unwrap(), json!([]));

    // Back up, change two values elsewhere, then restore just one of them.
    call("backup_params", json!({ "note": "Before maiden flight" })).unwrap();
    let backups = call("list_backups", json!({})).unwrap();
    let manual = backups.as_array().unwrap().iter().find(|b| b["reason"] == "Before maiden flight").unwrap().clone();
    assert!(backups.as_array().unwrap().iter().any(|b| b["reason"].as_str().unwrap().starts_with("Before writing")));
    {
        let mut st = mock.state();
        st.params.get_mut("ATC_RAT_RLL_SMAX").unwrap().0 = 30.0;
        st.params.get_mut("ATC_RAT_PIT_SMAX").unwrap().0 = 30.0;
        st.params.get_mut("STAT_BOOTCNT").unwrap().0 = 13.0;
    }
    call("backup_params", json!({})).unwrap(); // re-reads the vehicle
    let plan = call("prepare_changes", json!({ "source": "file", "path": manual["path"], "label": "restoring a backup" })).unwrap();
    let names: Vec<&str> = plan["rows"].as_array().unwrap().iter().map(|r| r["name"].as_str().unwrap()).collect();
    assert_eq!(names, ["ATC_RAT_PIT_SMAX", "ATC_RAT_RLL_SMAX"], "{plan}");
    assert_eq!(plan["skipped"], json!(["STAT_BOOTCNT"]));
    let result = call("apply_changes", json!({ "names": ["ATC_RAT_RLL_SMAX"], "backup": true })).unwrap();
    assert_eq!(result["results"].as_array().unwrap().len(), 1);
    assert_eq!(mock.state().params["ATC_RAT_RLL_SMAX"].0, 0.0);
    assert_eq!(mock.state().params["ATC_RAT_PIT_SMAX"].0, 30.0);
    let newest = &call("list_backups", json!({})).unwrap()[0];
    assert_eq!(newest["reason"], "Before restoring a backup");

    // Backups know their vehicle: tagged with the chip ID, named once the
    // pilot names the vehicle, and a backup from another vehicle warns.
    let vehicle = call("vehicle_status", json!({})).unwrap();
    let uid = vehicle["uid"].as_str().unwrap().to_owned();
    assert_eq!((uid.as_str(), vehicle["name"].clone()), ("003A00243233510A33353533", Value::Null));
    assert_eq!(manual["uid"], json!(uid));
    assert_eq!(manual["board"], "KakuteH7-bdshot");
    let named = call("name_drone", json!({ "uid": uid, "name": "  Kakute   5in " })).unwrap();
    assert_eq!(named["name"], "Kakute 5in");
    assert!(call("name_drone", json!({ "uid": "OTHER", "name": "kakute 5IN" })).unwrap_err().contains("already called"));
    let listed = call("list_backups", json!({})).unwrap();
    assert!(listed.as_array().unwrap().iter().all(|b| b["vehicle"] == "Kakute 5in"), "{listed}");
    assert_eq!(call("flight_history", json!({})).unwrap()[0]["label"], "Kakute 5in");
    // A vehicle known only from its logs is named by the ID the logs show.
    call("name_drone", json!({ "uid": "0035003D4B564E0C20204232", "name": "7in", "board": "MatekH7A3", "fromLog": true })).unwrap();
    let drones = call("list_drones", json!({})).unwrap();
    let matek = drones.as_array().unwrap().iter().find(|d| d["name"] == "7in").unwrap();
    assert_eq!((matek["serial"].clone(), matek["uid"].clone()), (json!("0035003D4B564E0C20204232"), Value::Null));
    let kakute = drones.as_array().unwrap().iter().find(|d| d["name"] == "Kakute 5in").unwrap();
    assert_eq!(kakute["serial"], "24003A000A51333233353533", "the banner ID is recorded on connect");
    call("backup_params", json!({ "note": "named" })).unwrap();
    let newest = &call("list_backups", json!({})).unwrap()[0];
    assert!(newest["file_name"].as_str().unwrap().starts_with("backup-kakute-5in-"), "{newest}");

    let backups_dir = data.join("backups");
    let text = std::fs::read_to_string(manual["path"].as_str().unwrap()).unwrap();
    let foreign = backups_dir.join("other-quad.param");
    std::fs::write(&foreign, text.replace(&uid, "FFFF0000FFFF")).unwrap();
    let plan = call("prepare_changes", json!({ "source": "file", "path": foreign, "label": "restoring" })).unwrap();
    assert!(plan["warning"].as_str().unwrap().contains("not on the connected vehicle (Kakute 5in)"), "{plan}");
    assert_eq!(call("prepare_changes", json!({ "source": "file", "path": manual["path"], "label": "x" })).unwrap()["warning"], Value::Null);

    // An untagged backup of this vehicle is recognised and can be assigned.
    let untagged = backups_dir.join("old.param");
    let body: String = text.lines().filter(|l| !l.starts_with('#')).map(|l| format!("{l}\n")).collect();
    std::fs::write(&untagged, body).unwrap();
    let listed = call("list_backups", json!({})).unwrap();
    let old = listed.as_array().unwrap().iter().find(|b| b["file_name"] == "old.param").unwrap();
    assert_eq!(old["uid"], Value::Null);
    assert!(old["match"]["level"].is_string(), "{old}");
    call("assign_backup", json!({ "path": untagged })).unwrap();
    let listed = call("list_backups", json!({})).unwrap();
    let old = listed.as_array().unwrap().iter().find(|b| b["file_name"] == "old.param").unwrap();
    assert_eq!((old["uid"].clone(), old["vehicle"].clone()), (json!(uid), json!("Kakute 5in")));
    assert!(call("assign_backup", json!({ "path": untagged })).unwrap_err().contains("already belongs"));

    call("delete_backup", json!({ "path": manual["path"] })).unwrap();
    assert!(!Path::new(manual["path"].as_str().unwrap()).exists());
    assert!(call("delete_backup", json!({ "path": path })).is_err(), "only backups can be deleted");

    // Reboot and reconnect: back with the parameters read again.
    let back = call("reboot", json!({ "reconnect": true })).unwrap();
    assert!(back["params"].as_u64().unwrap() > 10, "{back}");
    assert_eq!(mock.state().reboots, 2);
    assert!(!call("vehicle_status", json!({})).unwrap().is_null());
    assert_eq!(call("connection_lost", json!({})).unwrap(), json!(false));

    call("reboot", json!({})).unwrap();
    assert_eq!(mock.state().reboots, 3);
    assert_eq!(call("vehicle_status", json!({})).unwrap(), Value::Null);
    assert_eq!(call("connection_lost", json!({})).unwrap(), json!(true));

    let _ = std::fs::remove_dir_all(&data);
}
