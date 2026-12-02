//! `ardutune mcp`: a stdio MCP server that forwards to the ArduTune desktop
//! app's AI assistant server (Streamable HTTP on 127.0.0.1), for clients
//! that only launch local servers, such as Claude Desktop. The app owns the
//! USB link, so it must be running with its AI assistant turned on.
//!
//! Each line on stdin is a JSON-RPC message; each reply goes to stdout as
//! one line. When the app can't be reached, requests get a JSON-RPC error
//! that says what to do, so the client shows it instead of hanging.

use std::io::{BufRead, Read, Write};
use std::net::TcpStream;
use std::time::Duration;

use anyhow::{anyhow, bail, Context, Result};
use serde_json::{json, Value};

pub const DEFAULT_URL: &str = "http://127.0.0.1:47653/mcp";

/// Host, port and path of an `http://127.0.0.1:<port>/<path>` URL.
fn parse_url(url: &str) -> Result<(String, u16, String)> {
    let rest = url.strip_prefix("http://").ok_or_else(|| anyhow!("only http:// URLs on this computer: {url}"))?;
    let (authority, path) = rest.split_once('/').map_or((rest, "/".to_owned()), |(a, p)| (a, format!("/{p}")));
    let (host, port) = authority.rsplit_once(':').map_or((authority, Ok(80)), |(h, p)| (h, p.parse::<u16>()));
    let port = port.with_context(|| format!("bad port in {url}"))?;
    if !matches!(host, "127.0.0.1" | "localhost") {
        bail!("the AI assistant server only listens on this computer: use 127.0.0.1, not {host}");
    }
    Ok((host.to_owned(), port, path))
}

/// Posts one JSON-RPC message; `None` when the server accepted a notification.
fn post(url: &(String, u16, String), token: &str, body: &str) -> Result<Option<String>> {
    let (host, port, path) = url;
    let mut s = TcpStream::connect((host.as_str(), *port)).map_err(|_| anyhow!("not running"))?;
    // Analyses of large logs and log downloads take a while.
    s.set_read_timeout(Some(Duration::from_secs(900)))?;
    write!(
        s,
        "POST {path} HTTP/1.1\r\nHost: {host}:{port}\r\nAuthorization: Bearer {token}\r\nContent-Type: application/json\r\nAccept: application/json, text/event-stream\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    )?;
    s.flush()?;
    let mut raw = Vec::new();
    s.read_to_end(&mut raw)?;
    let text = String::from_utf8_lossy(&raw);
    let (head, body) = text.split_once("\r\n\r\n").unwrap_or((&text, ""));
    let code: u16 = head.split_whitespace().nth(1).and_then(|c| c.parse().ok()).unwrap_or(0);
    match code {
        200 => Ok(Some(body.to_owned())),
        202 => Ok(None),
        401 => bail!("wrong token"),
        other => bail!("HTTP {other}: {}", body.trim()),
    }
}

fn error_reply(id: &Value, message: &str) -> String {
    json!({ "jsonrpc": "2.0", "id": id, "error": { "code": -32000, "message": message } }).to_string()
}

pub fn run(url: &str, token: Option<String>) -> Result<()> {
    let target = parse_url(url)?;
    let token = token
        .filter(|t| !t.trim().is_empty())
        .ok_or_else(|| anyhow!("set ARDUTUNE_MCP_TOKEN (or --token) to the token shown on ArduTune's AI assistant page"))?;
    let stdin = std::io::stdin();
    let mut stdout = std::io::stdout().lock();
    for line in stdin.lock().lines() {
        let line = line?;
        if line.trim().is_empty() {
            continue;
        }
        let id = serde_json::from_str::<Value>(&line).ok().and_then(|v| v.get("id").cloned());
        let reply = match post(&target, &token, &line) {
            Ok(r) => r,
            // Notifications get no reply, even when the app is away.
            Err(_) if id.is_none() => None,
            Err(e) => {
                let why = match e.to_string().as_str() {
                    "not running" => "ArduTune isn't running, or its AI assistant is off: open ArduTune and turn it on (AI assistant page).".to_owned(),
                    "wrong token" => "The token doesn't match ArduTune's: copy it again from the AI assistant page.".to_owned(),
                    other => format!("ArduTune's AI assistant server: {other}"),
                };
                Some(error_reply(id.as_ref().unwrap_or(&Value::Null), &why))
            }
        };
        if let Some(r) = reply {
            writeln!(stdout, "{}", r.trim())?;
            stdout.flush()?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn urls_stay_on_this_computer() {
        assert_eq!(parse_url("http://127.0.0.1:47654/mcp").unwrap(), ("127.0.0.1".to_owned(), 47654, "/mcp".to_owned()));
        assert_eq!(parse_url("http://localhost/mcp").unwrap().1, 80);
        assert!(parse_url("http://example.com:47653/mcp").is_err());
        assert!(parse_url("https://127.0.0.1/mcp").is_err());
    }

    #[test]
    fn requests_get_an_error_when_the_app_is_away() {
        // A port nothing listens on.
        let target = ("127.0.0.1".to_owned(), 9, "/mcp".to_owned());
        assert!(post(&target, "x", "{}").is_err());
        let reply: Value = serde_json::from_str(&error_reply(&json!(3), "away")).unwrap();
        assert_eq!((reply["id"].clone(), reply["error"]["message"].clone()), (json!(3), json!("away")));
    }
}
