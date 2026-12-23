
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;

fn home() -> PathBuf { std::env::var_os("HOME").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("/")) }
fn expand(p: &str) -> PathBuf {
    let p = p.trim();
    if p.is_empty() { return home().join("Downloads"); }
    if p == "~" { return home(); }
    if let Some(r) = p.strip_prefix("~/") { return home().join(r); }
    PathBuf::from(p)
}
fn which(cmd: &str) -> bool {
    Command::new("sh").arg("-c").arg(format!("command -v {}", cmd))
        .output().map(|o| o.status.success()).unwrap_or(false)
}

/// Some CDNs refuse the default curl/aria2 user-agent (403); send a
/// browser-like one so ordinary file URLs actually download.
const UA: &str = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
/// Open the job log for child stdout+stderr. NEVER Stdio::piped() here:
/// nobody drains that pipe, so once the 64KB pipe buffer fills (curl's
/// progress meter alone does this) the downloader blocks forever and
/// the download silently stalls. That was the v6 "download doesn't work".
fn open_log(job: &Job) -> Result<(std::fs::File, std::fs::File), String> {
    let log = std::fs::OpenOptions::new().create(true).append(true)
        .open(&job.log_path).map_err(|e| e.to_string())?;
    let log2 = log.try_clone().map_err(|e| e.to_string())?;
    Ok((log, log2))
}
/// Last meaningful log lines, shown in the UI when a download fails
/// (v6 only showed "curl exit code N", which says nothing).
fn log_tail(path: &str) -> String {
    let Ok(text) = std::fs::read_to_string(path) else { return String::new() };
    let lines: Vec<&str> = text.lines().map(|l| l.trim())
        .filter(|l| !l.is_empty() && !l.starts_with('%')).collect();
    let tail = lines.iter().rev().take(2).rev()
        .map(|l| if l.chars().count() > 220 { l.chars().take(220).collect::<String>() } else { l.to_string() })
        .collect::<Vec<_>>().join(" / ");
    tail
}

#[derive(Serialize)]
pub struct Tools { pub curl: bool, pub aria2c: bool, pub ytdlp: bool, pub ffmpeg: bool }
#[tauri::command]
fn tool_status() -> Tools {
    Tools { curl: which("curl"), aria2c: which("aria2c"),
            ytdlp: which("yt-dlp"), ffmpeg: which("ffmpeg") }
}

#[derive(Clone, Serialize)]
pub struct Job {
    pub id: String, pub url: String, pub filename: String, pub path: String,
    pub status: String, // queued|downloading|paused|done|error
    pub total: u64, pub done_bytes: u64, pub speed_kbps: f64, pub error: String,
    pub mode: String,          // file|video
    pub engine: String,        // curl|aria2c|yt-dlp (resolved)
    pub dir: String,
    pub speed_limit_kbps: u64, pub connections: u32, pub retries: u32,
    pub format: String, pub subtitles: bool, pub playlist: bool,
    pub created_at: u64,
    pub category: String, pub scheduled_at: u64,
    pub etag: String, pub last_modified: String,
    #[serde(skip)]
    pub log_path: String,
    #[serde(skip)]
    pub restarted: bool,
}
struct State { jobs: Vec<Job>, children: HashMap<String, Child>,
               last: HashMap<String, (u64, std::time::Instant)>, max_active: usize }
static STATE: Mutex<Option<State>> = Mutex::new(None);
fn with_state<R>(f: impl FnOnce(&mut State) -> R) -> R {
    let mut g = STATE.lock().unwrap();
    if g.is_none() { *g = Some(State { jobs: Vec::new(), children: HashMap::new(),
                                       last: HashMap::new(), max_active: 3 }); }
    f(g.as_mut().unwrap())
}

fn percent_decode(s: &str) -> String {
    let b = s.as_bytes(); let mut out = Vec::new(); let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Ok(n) = u8::from_str_radix(&s[i + 1..i + 3], 16) { out.push(n); i += 3; continue; }
        }
        out.push(b[i]); i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}
/// A filename is a plain basename: no folders, no "..", no control chars.
fn sanitize_filename(name: &str) -> String {
    let base = name.replace('\\', "/");
    let base = base.rsplit('/').next().unwrap_or("").trim();
    let cleaned: String = base.chars()
        .map(|c| if c.is_control() || "<>:\"|?*".contains(c) { '_' } else { c })
        .collect();
    let cleaned = cleaned.trim().trim_start_matches('.').trim().to_string();
    if cleaned.is_empty() || cleaned == ".." { "download.bin".into() } else { cleaned }
}
fn filename_for(url: &str) -> String {
    let clean = url.split(['?', '#']).next().unwrap_or(url);
    let last = clean.rsplit('/').next().unwrap_or("").trim();
    sanitize_filename(&percent_decode(last))
}
fn validate_url(url: &str, mode: &str) -> Result<String, String> {
    let url = url.trim().to_string();
    if url.is_empty() || url.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err("URL is empty or contains spaces. Paste one clean URL per line.".into());
    }
    let lower = url.to_lowercase();
    if mode != "video" && lower.starts_with("magnet:?") {
        if lower.contains("xt=urn:btih:") { return Ok(url); }
        return Err("Magnet link has no xt=urn:btih: info-hash.".into());
    }
    let ok = if mode == "video" {
        lower.starts_with("http://") || lower.starts_with("https://")
    } else {
        lower.starts_with("http://") || lower.starts_with("https://") || lower.starts_with("ftp://")
            || lower.starts_with("ftps://")
    };
    if !ok {
        return Err(if mode == "video" {
            "Video/audio mode needs an http:// or https:// page URL (yt-dlp).".into()
        } else {
            "Only http://, https://, ftp(s):// file URLs and magnet: links are supported (no file:).".into()
        });
    }
    // host part must exist (magnet returned above)
    let rest = url.split("://").nth(1).unwrap_or("");
    let host = rest.split(['/', '?', '#']).next().unwrap_or("");
    if host.is_empty() || !host.contains('.') && host != "localhost" && !host.contains(':') {
        return Err(format!("URL host looks wrong: {}", host));
    }
    Ok(url)
}
/// HEAD probe: total size + validators (ETag / Last-Modified).
/// Prism checks these on resume so a changed server file is not spliced
/// onto an old partial file; v3 does the same check before resuming.
fn head_info(url: &str) -> (u64, String, String) {
    let out = Command::new("curl").args(["-sI", "-L", "-A", UA, "--connect-timeout", "10", "--max-time", "15", url]).output();
    let (mut total, mut etag, mut modified) = (0u64, String::new(), String::new());
    if let Ok(o) = out {
        let text = String::from_utf8_lossy(&o.stdout);
        for line in text.lines() {
            let l = line.to_lowercase();
            if l.starts_with("content-length:") {
                if let Ok(n) = l[15..].trim().parse::<u64>() { total = n; }
            } else if l.starts_with("etag:") {
                etag = line[5..].trim().trim_matches('"').to_string();
            } else if l.starts_with("last-modified:") {
                modified = line[14..].trim().to_string();
            }
        }
    }
    (total, etag, modified)
}
fn is_magnet(url: &str) -> bool { url.to_lowercase().starts_with("magnet:?") }
fn magnet_name(url: &str) -> String {
    for part in url.split(['?', '&']) {
        if let Some(dn) = part.strip_prefix("dn=") {
            let name = sanitize_filename(&percent_decode(&dn.replace('+', " ")));
            if name != "download.bin" { return name; }
        }
    }
    "magnet-download".to_string()
}
fn category_for(mode: &str, url: &str, filename: &str) -> String {
    if is_magnet(url) || filename.to_lowercase().ends_with(".torrent") { return "torrent".into(); }
    if mode == "video" { return "video".into(); }
    let ext = filename.rsplit('.').next().unwrap_or("").to_lowercase();
    match ext.as_str() {
        "zip"|"tar"|"gz"|"xz"|"bz2"|"7z"|"rar"|"zst"|"iso"|"img"|"appimage"|"deb"|"rpm" => "archive",
        "pdf"|"doc"|"docx"|"xls"|"xlsx"|"ppt"|"pptx"|"txt"|"md"|"epub"|"csv" => "doc",
        "mp4"|"mkv"|"webm"|"mp3"|"flac"|"ogg"|"wav"|"m4a"|"jpg"|"jpeg"|"png"|"gif"|"webp" => "media",
        _ => "other",
    }.to_string()
}
fn category_folder(category: &str) -> &'static str {
    match category { "archive"=>"Archives", "doc"=>"Documents", "media"=>"Media",
                     "video"=>"Video", "torrent"=>"Torrents", _=>"Other" }
}
fn now_secs() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs()).unwrap_or(0)
}
fn new_id() -> String {
    format!("{:x}", std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0))
}

/// Spawn the downloader for a job. Downloaded files are NEVER executed or
/// opened automatically; this only writes bytes to the chosen folder.
fn spawn_job(job: &Job) -> Result<Child, String> {
    if job.mode == "video" {
        if !which("yt-dlp") {
            return Err("yt-dlp is not installed. Install it (Ubuntu: sudo apt install yt-dlp / Arch: sudo pacman -S yt-dlp), plus ffmpeg for merging/audio.".into());
        }
        let fmt = match job.format.as_str() {
            "1080" => "bv*[height<=1080]+ba/b[height<=1080]",
            "720" => "bv*[height<=720]+ba/b[height<=720]",
            "mp3" | "m4a" => "ba/b",
            _ => "bv*+ba/b",
        };
        let mut cmd = Command::new("yt-dlp");
        cmd.args(["-f", fmt, "--continue", "--no-overwrites", "--newline",
                  "--retries", &job.retries.to_string(),
                  if job.playlist { "--yes-playlist" } else { "--no-playlist" },
                  "-P", &job.dir, "-o", "%(title).180s [%(id)s].%(ext)s"]);
        match job.format.as_str() {
            "mp3" => { cmd.args(["-x", "--audio-format", "mp3"]); }
            "m4a" => { cmd.args(["-x", "--audio-format", "m4a"]); }
            _ => { cmd.args(["--merge-output-format", "mp4"]); }
        }
        if job.subtitles {
            cmd.args(["--write-subs", "--write-auto-subs", "--sub-langs", "en.*,ko.*"]);
        }
        if job.speed_limit_kbps > 0 {
            cmd.arg("--limit-rate").arg(format!("{}K", job.speed_limit_kbps));
        }
        if job.connections > 1 {
            cmd.arg("--concurrent-fragments").arg(job.connections.to_string());
        }
        // Log to a file so progress/final name can be read without a pipe
        // filling up. The log sits next to the download, named after the job.
        let (log, log2) = open_log(job)?;
        return cmd.arg(&job.url).stdout(Stdio::from(log)).stderr(Stdio::from(log2))
            .spawn().map_err(|e| format!("yt-dlp failed to start: {}", e));
    }
    if job.engine == "aria2c" {
        if !which("aria2c") {
            return Err("aria2c is not installed. Install aria2 (Ubuntu: sudo apt install aria2 / Arch: sudo pacman -S aria2) or switch engine to curl.".into());
        }
        let mut cmd = Command::new("aria2c");
        if is_magnet(&job.url) || job.filename.to_lowercase().ends_with(".torrent") {
            // BitTorrent/magnet via aria2c (Prism has its own torrent crate;
            // v3 delegates to aria2c and stops seeding when done).
            cmd.args(["--continue=true", "--seed-time=0", "--bt-save-metadata=false",
                      "--summary-interval=0", "--console-log-level=warn",
                      &format!("--max-connection-per-server={}", job.connections.max(1)),
                      &format!("--max-tries={}", job.retries + 1), "--retry-wait=3",
                      "--dir", &job.dir]);
            if job.speed_limit_kbps > 0 {
                cmd.arg(format!("--max-download-limit={}K", job.speed_limit_kbps));
            }
            let (log, log2) = open_log(job)?;
            return cmd.arg(format!("--user-agent={}", UA)).arg(&job.url)
                .stdout(Stdio::from(log)).stderr(Stdio::from(log2))
                .spawn().map_err(|e| format!("aria2c failed to start: {}", e));
        }
        cmd.args(["--continue=true", "--auto-file-renaming=false", "--allow-overwrite=true",
                  "--file-allocation=none", "--summary-interval=0", "--console-log-level=warn",
                  &format!("--max-connection-per-server={}", job.connections.max(1)),
                  &format!("--split={}", job.connections.max(1)),
                  "--min-split-size=1M",
                  &format!("--max-tries={}", job.retries + 1), "--retry-wait=3",
                  "--dir", &job.dir, "--out", &job.filename]);
        if job.speed_limit_kbps > 0 {
            cmd.arg(format!("--max-download-limit={}K", job.speed_limit_kbps));
        }
        let (log, log2) = open_log(job)?;
        return cmd.arg(format!("--user-agent={}", UA)).arg(&job.url)
            .stdout(Stdio::from(log)).stderr(Stdio::from(log2))
            .spawn().map_err(|e| format!("aria2c failed to start: {}", e));
    }
    if !which("curl") {
        return Err("curl is not installed. Install curl (Ubuntu: sudo apt install curl / Arch: sudo pacman -S curl).".into());
    }
    let mut cmd = Command::new("curl");
    // -sS: no progress meter (it flooded the old unread stderr pipe),
    // but real errors still land in the job log.
    cmd.args(["-L", "--fail", "-sS", "-A", UA, "--connect-timeout", "20",
              "--retry", &job.retries.to_string(), "--retry-delay", "2"]);
    // Resume only when a partial file really exists; asking a fresh
    // download to resume makes some servers refuse the request.
    let existing = Path::new(&job.path).metadata().map(|m| m.len()).unwrap_or(0);
    if existing > 0 { cmd.args(["-C", "-"]); }
    cmd.args(["-o", &job.path]);
    if job.speed_limit_kbps > 0 {
        cmd.arg("--limit-rate").arg(format!("{}K", job.speed_limit_kbps));
    }
    let (log, log2) = open_log(job)?;
    cmd.arg(&job.url).stdout(Stdio::from(log)).stderr(Stdio::from(log2))
        .spawn().map_err(|e| format!("curl failed to start: {}", e))
}

/// Start queued jobs while a slot is free. Called with the state locked.
fn promote(s: &mut State) {
    let now = now_secs();
    for job in s.jobs.iter_mut() {
        if job.status == "scheduled" && job.scheduled_at <= now {
            job.status = "queued".into();
        }
    }
    loop {
        let active = s.jobs.iter().filter(|j| j.status == "downloading").count();
        if active >= s.max_active.max(1) { return; }
        let Some(pos) = s.jobs.iter().position(|j| j.status == "queued") else { return };
        let job = s.jobs[pos].clone();
        match spawn_job(&job) {
            Ok(child) => {
                s.children.insert(job.id.clone(), child);
                s.jobs[pos].status = "downloading".into();
                if !s.jobs[pos].error.starts_with("Server cannot resume") {
                    s.jobs[pos].error = String::new();
                }
            }
            Err(e) => {
                s.jobs[pos].status = "error".into();
                s.jobs[pos].error = e;
            }
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn build_job(url: String, dir: String, filename: String, mode: String, engine: String,
             speed_limit_kbps: u64, connections: u32, retries: u32,
             format: String, subtitles: bool, playlist: bool,
             category_folder_flag: bool, scheduled_at: u64) -> Result<Job, String> {
    let mode = if mode == "video" { "video" } else { "file" }.to_string();
    let url = validate_url(&url, &mode)?;
    let base_dir = expand(&dir);
    let id = new_id();
    let filename = if mode == "video" { "(yt-dlp title)".to_string() }
        else if !filename.trim().is_empty() { sanitize_filename(&filename) }
        else if is_magnet(&url) { magnet_name(&url) }
        else { filename_for(&url) };
    let category = category_for(&mode, &url, &filename);
    let out_dir = if category_folder_flag {
        base_dir.join(category_folder(&category))
    } else { base_dir };
    std::fs::create_dir_all(&out_dir).map_err(|e| e.to_string())?;
    let path = if mode == "video" { out_dir.to_string_lossy().to_string() }
        else { out_dir.join(&filename).to_string_lossy().to_string() };
    let engine = if mode == "video" { "yt-dlp".to_string() }
        else if is_magnet(&url) || filename.to_lowercase().ends_with(".torrent") { "aria2c".to_string() }
        else if engine == "aria2c" || (engine == "auto" && which("aria2c")) { "aria2c".to_string() }
        else { "curl".to_string() };
    let log_path = out_dir.join(format!(".bufflodm-{}.log", id)).to_string_lossy().to_string();
    Ok(Job { id, url, filename, path, status: "queued".into(), total: 0, done_bytes: 0,
             speed_kbps: 0.0, error: String::new(), mode, engine,
             dir: out_dir.to_string_lossy().to_string(),
             speed_limit_kbps, connections: connections.clamp(1, 32),
             retries: retries.min(10), format, subtitles, playlist,
             created_at: now_secs(), category, scheduled_at,
             etag: String::new(), last_modified: String::new(), log_path, restarted: false })
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
fn add_download(url: String, dir: String, filename: String, mode: String, engine: String,
                speed_limit_kbps: u64, connections: u32, retries: u32,
                format: String, subtitles: bool, playlist: bool,
                max_active: u32, category_folder: bool, scheduled_at: u64) -> Result<Job, String> {
    let mut job = build_job(url, dir, filename, mode, engine, speed_limit_kbps,
                            connections, retries, format, subtitles, playlist,
                            category_folder, scheduled_at)?;
    if job.scheduled_at > now_secs() { job.status = "scheduled".into(); }
    // Refuse two active jobs writing the same file.
    let dup = with_state(|s| s.jobs.iter().any(|j| j.mode == "file" && job.mode == "file"
        && j.path == job.path && (j.status == "downloading" || j.status == "queued")));
    if dup { return Err(format!("Already downloading to {}", job.path)); }
    if job.mode == "file" && !is_magnet(&job.url) {
        let (total, etag, modified) = head_info(&job.url);
        job.total = total; job.etag = etag; job.last_modified = modified;
        let existing = Path::new(&job.path).metadata().map(|m| m.len()).unwrap_or(0);
        if job.total > 0 && existing >= job.total {
            job.status = "done".into(); job.done_bytes = job.total;
            with_state(|s| { s.max_active = (max_active as usize).clamp(1, 5); s.jobs.push(job.clone()); });
            return Ok(job);
        }
        job.done_bytes = existing;
    }
    let id = job.id.clone();
    let out = with_state(|s| {
        s.max_active = (max_active as usize).clamp(1, 5);
        s.jobs.push(job);
        promote(s);
        s.jobs.iter().find(|j| j.id == id).cloned()
    });
    out.ok_or_else(|| "Job vanished".to_string())
}

/// Re-register a remembered job after restart. Never auto-starts it:
/// downloading becomes paused, the user resumes explicitly.
#[tauri::command]
#[allow(clippy::too_many_arguments)]
fn restore_job(url: String, dir: String, filename: String, mode: String, engine: String,
               speed_limit_kbps: u64, connections: u32, retries: u32,
               format: String, subtitles: bool, playlist: bool,
               status: String, total: u64, created_at: u64,
               scheduled_at: u64, etag: String, last_modified: String) -> Result<Job, String> {
    // dir already includes any category folder from when it was added.
    let mut job = build_job(url, dir, filename, mode, engine, speed_limit_kbps,
                            connections, retries, format, subtitles, playlist,
                            false, scheduled_at)?;
    job.status = match status.as_str() {
        "done" => "done", "error" => "error",
        "scheduled" if scheduled_at > now_secs() => "scheduled",
        _ => "paused",
    }.to_string();
    job.total = total; job.etag = etag; job.last_modified = last_modified;
    if created_at > 0 { job.created_at = created_at; }
    if job.mode == "file" {
        job.done_bytes = Path::new(&job.path).metadata().map(|m| m.len()).unwrap_or(0);
        if job.status == "done" && job.total == 0 { job.total = job.done_bytes; }
    }
    let exists = with_state(|s| s.jobs.iter().any(|j| j.url == job.url && j.path == job.path
        && j.mode == job.mode));
    if exists { return Err("already restored".into()); }
    with_state(|s| s.jobs.push(job.clone()));
    Ok(job)
}

fn parse_ytdlp_log(job: &mut Job) {
    let Ok(text) = std::fs::read_to_string(&job.log_path) else { return };
    let tail: Vec<&str> = text.lines().rev().take(60).collect();
    for line in &tail {
        let l = line.trim();
        if job.total != 100 || job.status == "downloading" {
            if let Some(pct) = l.split('%').next()
                .and_then(|x| x.rsplit(|c: char| c.is_whitespace() || c == '[').next())
                .and_then(|x| x.trim().parse::<f64>().ok()) {
                if l.contains("[download]") && (0.0..=100.0).contains(&pct) {
                    job.total = 100; job.done_bytes = pct as u64;
                }
            }
        }
        for prefix in ["[download] Destination: ", "[Merger] Merging formats into \"",
                       "[ExtractAudio] Destination: "] {
            if let Some(rest) = l.strip_prefix(prefix) {
                let p = rest.trim_end_matches('"').trim();
                if !p.is_empty() {
                    job.path = p.to_string();
                    if let Some(name) = Path::new(p).file_name() {
                        job.filename = name.to_string_lossy().to_string();
                    }
                }
            }
        }
        if l.contains("has already been downloaded") {
            if let Some(rest) = l.strip_prefix("[download] ") {
                let p = rest.split(" has already").next().unwrap_or("").trim();
                if !p.is_empty() { job.path = p.to_string(); }
            }
        }
    }
}

#[tauri::command]
fn list_downloads() -> Vec<Job> {
    with_state(|s| {
        let now = std::time::Instant::now();
        let mut finished: Vec<String> = Vec::new();
        for job in s.jobs.iter_mut() {
            if job.mode == "video" && job.status == "downloading" { parse_ytdlp_log(job); }
            let size = if job.mode == "file" {
                std::fs::metadata(&job.path).map(|m| m.len()).unwrap_or(0)
            } else { job.done_bytes };
            if job.status == "downloading" {
                if job.mode == "file" {
                    if let Some((prev_bytes, prev_at)) = s.last.get(&job.id) {
                        let dt = now.duration_since(*prev_at).as_secs_f64();
                        if dt > 0.2 {
                            job.speed_kbps = size.saturating_sub(*prev_bytes) as f64 / dt / 1024.0;
                        }
                    }
                    s.last.insert(job.id.clone(), (size, now));
                    job.done_bytes = size;
                }
                if let Some(child) = s.children.get_mut(&job.id) {
                    match child.try_wait() {
                        Ok(Some(status)) => {
                            finished.push(job.id.clone());
                            job.speed_kbps = 0.0;
                            if status.success() {
                                job.status = "done".into();
                                if job.mode == "video" {
                                    parse_ytdlp_log(job);
                                    let real = std::fs::metadata(&job.path)
                                        .map(|m| m.len()).unwrap_or(0);
                                    if real > 0 { job.total = real; job.done_bytes = real; }
                                    else { job.total = 100; job.done_bytes = 100; }
                                } else {
                                    job.done_bytes = size;
                                    if job.total == 0 { job.total = size; }
                                }
                            } else if job.engine == "curl" && status.code() == Some(33)
                                && job.mode == "file" && !job.restarted {
                                // Server does not support byte ranges, so the
                                // partial file can never be resumed (curl 33).
                                // Drop it and restart from the beginning once,
                                // instead of failing every resume forever.
                                let _ = std::fs::remove_file(&job.path);
                                job.restarted = true;
                                job.done_bytes = 0;
                                job.status = "queued".into();
                                job.error = "Server cannot resume; restarting from the beginning.".into();
                            } else {
                                job.status = "error".into();
                                let tail = log_tail(&job.log_path);
                                job.error = if tail.is_empty() {
                                    format!("{} exit code {}", job.engine,
                                            status.code().unwrap_or(-1))
                                } else {
                                    format!("{} exit code {}: {}", job.engine,
                                            status.code().unwrap_or(-1), tail)
                                };
                            }
                        }
                        Ok(None) => {}
                        Err(e) => { job.status = "error".into(); job.error = e.to_string(); }
                    }
                }
            } else if (job.status == "paused" || job.status == "error") && job.mode == "file" {
                job.done_bytes = size; job.speed_kbps = 0.0;
            }
        }
        for id in finished { s.children.remove(&id); }
        promote(s);
        s.jobs.clone()
    })
}

#[tauri::command]
fn pause_download(id: String) -> Result<(), String> {
    with_state(|s| {
        if let Some(mut child) = s.children.remove(&id) { let _ = child.kill(); let _ = child.wait(); }
        if let Some(job) = s.jobs.iter_mut().find(|j| j.id == id) {
            if ["downloading", "queued", "scheduled"].contains(&job.status.as_str()) {
                job.status = "paused".into(); job.speed_kbps = 0.0;
            }
        }
        promote(s);
        Ok(())
    })
}
#[tauri::command]
fn resume_download(id: String, force: bool) -> Result<(), String> {
    // Validator check outside the lock (network HEAD): if the server file
    // changed since the partial download, refuse to splice onto it.
    let snapshot = with_state(|s| s.jobs.iter().find(|j| j.id == id).cloned());
    let Some(job) = snapshot else { return Err("Job not found".to_string()) };
    if !force && job.mode == "file" && !is_magnet(&job.url)
        && (!job.etag.is_empty() || !job.last_modified.is_empty()) {
        let partial = Path::new(&job.path).metadata().map(|m| m.len()).unwrap_or(0);
        if partial > 0 && (job.total == 0 || partial < job.total) {
            let (_total, etag, modified) = head_info(&job.url);
            let changed = (!job.etag.is_empty() && !etag.is_empty() && etag != job.etag)
                || (!job.last_modified.is_empty() && !modified.is_empty()
                    && modified != job.last_modified);
            if changed {
                return Err("CHANGED: the file on the server changed since the partial download (ETag/Last-Modified differ). Delete the partial file, or resume again to force it.".into());
            }
        }
    }
    with_state(|s| {
        if let Some(job) = s.jobs.iter_mut().find(|j| j.id == id) {
            if job.status != "done" {
                job.status = "queued".into(); job.error = String::new();
                job.scheduled_at = 0;
            }
        } else { return Err("Job not found".to_string()); }
        promote(s);
        Ok(())
    })
}
#[tauri::command]
fn pause_all() -> Result<(), String> {
    with_state(|s| {
        let ids: Vec<String> = s.children.keys().cloned().collect();
        for id in ids {
            if let Some(mut child) = s.children.remove(&id) { let _ = child.kill(); let _ = child.wait(); }
        }
        for job in s.jobs.iter_mut() {
            if ["downloading", "queued", "scheduled"].contains(&job.status.as_str()) {
                job.status = "paused".into(); job.speed_kbps = 0.0;
            }
        }
        Ok(())
    })
}
#[tauri::command]
fn resume_all() -> Result<(), String> {
    with_state(|s| {
        for job in s.jobs.iter_mut() {
            if job.status == "paused" || job.status == "error" {
                job.status = "queued".into(); job.error = String::new(); job.scheduled_at = 0;
            }
        }
        promote(s);
        Ok(())
    })
}
/// Site grabber (lite): fetch one page and return downloadable links on it.
fn extract_links(html: &str, base: &str) -> Vec<String> {
    const EXTS: [&str; 24] = ["zip","tar","gz","xz","bz2","7z","rar","zst","iso","img",
        "appimage","deb","rpm","pdf","epub","mp4","mkv","webm","mp3","flac","ogg","wav","m4a","torrent"];
    let origin = base.split('/').take(3).collect::<Vec<_>>().join("/");
    let base_dir = base.rsplit_once('/').map(|(d, _)| d.to_string()).unwrap_or_else(|| origin.clone());
    let mut out: Vec<String> = Vec::new();
    let lower = html.to_ascii_lowercase(); // same byte length, safe slicing
    for attr in ["href=", "src="] {
        let mut pos = 0usize;
        while let Some(found) = lower[pos..].find(attr) {
            let start = pos + found + attr.len();
            let rest = &html[start..];
            let (quote, rest) = if let Some(r) = rest.strip_prefix('"') { ('"', r) }
                else if let Some(r) = rest.strip_prefix('\'') { ('\'', r) }
                else { pos = start; continue };
            let Some(end) = rest.find(quote) else { break };
            let raw = rest[..end].trim().replace("&amp;", "&");
            pos = start + end + 1;
            if raw.is_empty() || raw.starts_with('#') || raw.starts_with("javascript:")
                || raw.starts_with("mailto:") || raw.starts_with("data:") { continue; }
            let abs = if raw.to_lowercase().starts_with("magnet:?") { raw.clone() }
                else if raw.starts_with("http://") || raw.starts_with("https://")
                    || raw.starts_with("ftp://") { raw.clone() }
                else if let Some(r) = raw.strip_prefix("//") {
                    format!("{}://{}", base.split("://").next().unwrap_or("https"), r)
                } else if raw.starts_with('/') { format!("{}{}", origin, raw) }
                else { format!("{}/{}", base_dir, raw) };
            let clean = abs.split(['?', '#']).next().unwrap_or("").to_lowercase();
            let ext = clean.rsplit('.').next().unwrap_or("");
            if (EXTS.contains(&ext) || abs.to_lowercase().starts_with("magnet:?"))
                && !out.contains(&abs) {
                out.push(abs);
                if out.len() >= 200 { return out; }
            }
        }
    }
    out
}
#[tauri::command]
fn grab_links(url: String) -> Result<Vec<String>, String> {
    let url = validate_url(&url, "video")?;
    let out = Command::new("curl")
        .args(["-sL", "--max-time", "20", "--max-filesize", "5242880", &url])
        .output().map_err(|e| format!("curl failed: {}", e))?;
    if !out.status.success() {
        return Err(format!("Could not fetch page (curl exit {}).", out.status.code().unwrap_or(-1)));
    }
    let html = String::from_utf8_lossy(&out.stdout);
    Ok(extract_links(&html, &url))
}
#[tauri::command]
fn notify_done(title: String) -> Result<(), String> {
    if which("notify-send") {
        let _ = Command::new("notify-send")
            .args(["BuffloDownloadManager", &format!("Done: {}", title)]).spawn();
    }
    Ok(())
}
#[tauri::command]
fn set_max_active(max_active: u32) -> Result<(), String> {
    with_state(|s| { s.max_active = (max_active as usize).clamp(1, 5); promote(s); Ok(()) })
}
#[tauri::command]
fn remove_download(id: String, delete_file: bool) -> Result<(), String> {
    with_state(|s| {
        if let Some(mut child) = s.children.remove(&id) { let _ = child.kill(); let _ = child.wait(); }
        if let Some(pos) = s.jobs.iter().position(|j| j.id == id) {
            let job = s.jobs.remove(pos);
            if delete_file && job.mode == "file" {
                let _ = std::fs::remove_file(&job.path);
                let _ = std::fs::remove_file(format!("{}.aria2", job.path));
            }
            if delete_file && job.mode == "video" && Path::new(&job.path).is_file() {
                let _ = std::fs::remove_file(&job.path);
            }
        }
        promote(s);
        Ok(())
    })
}
#[tauri::command]
fn sha256_file(path: String) -> Result<String, String> {
    let p = expand(&path);
    if !p.is_file() { return Err(format!("Not a file: {}", p.display())); }
    for (cmd, args) in [("sha256sum", vec![]), ("shasum", vec!["-a", "256"])] {
        if which(cmd) {
            let out = Command::new(cmd).args(&args).arg(&p).output()
                .map_err(|e| e.to_string())?;
            if out.status.success() {
                let text = String::from_utf8_lossy(&out.stdout);
                if let Some(hash) = text.split_whitespace().next() {
                    return Ok(hash.to_lowercase());
                }
            }
        }
    }
    Err("sha256sum not found (install coreutils).".into())
}
/// Open a FOLDER only. If given a file, open its parent folder — a downloaded
/// file is never executed/launched by this app.
#[tauri::command]
fn open_path(path: String) -> Result<(), String> {
    let p = expand(&path);
    let target = if p.is_file() { p.parent().map(|x| x.to_path_buf()).unwrap_or(p) } else { p };
    Command::new("xdg-open").arg(target).spawn().map_err(|e| e.to_string())?; Ok(())
}
/// Folder picker dialog for the save-folder bar. KDE -> kdialog first,
/// otherwise zenity first (same approach as BuffloAIModel). Returns ""
/// on cancel; errors only when neither dialog tool is installed.
#[tauri::command]
fn pick_folder(current: String) -> Result<String, String> {
    let start = expand(&current);
    let start = if start.is_dir() { start } else { home().join("Downloads") };
    let start_s = start.to_string_lossy().to_string();
    let kde = std::env::var("XDG_CURRENT_DESKTOP").unwrap_or_default()
        .to_lowercase().contains("kde");
    let zenity = ("zenity", vec!["--file-selection".to_string(), "--directory".to_string(),
                                 format!("--filename={}/", start_s),
                                 "--title=저장 폴더 선택".to_string()]);
    let kdialog = ("kdialog", vec!["--getexistingdirectory".to_string(), start_s.clone(),
                                   "--title".to_string(), "저장 폴더 선택".to_string()]);
    let candidates = if kde { [kdialog, zenity] } else { [zenity, kdialog] };
    for (cmd, args) in candidates {
        match Command::new(cmd).args(&args).output() {
            Ok(out) if out.status.success() => {
                return Ok(String::from_utf8_lossy(&out.stdout).trim().to_string());
            }
            Ok(_) => return Ok(String::new()), // user cancelled
            Err(_) => continue,                // tool missing -> try next
        }
    }
    Err("폴더 선택 창을 열 수 없습니다 (zenity 또는 kdialog 필요). 경로를 직접 입력하세요.".into())
}
#[tauri::command]
fn default_dir() -> String { expand("").to_string_lossy().to_string() }

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![tool_status, add_download, restore_job,
            list_downloads, pause_download, resume_download, pause_all, resume_all,
            set_max_active, grab_links, notify_done,
            remove_download, sha256_file, open_path, default_dir, pick_folder])
        .run(tauri::generate_context!())
        .expect("error while running BuffloDownloadManager");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn magnet_dn_name() {
        assert_eq!(magnet_name("magnet:?xt=urn:btih:abc&dn=My+File.iso"), "My File.iso");
        assert_eq!(magnet_name("magnet:?xt=urn:btih:abc"), "magnet-download");
    }
    #[test]
    fn log_tail_skips_progress() {
        let p = std::env::temp_dir().join("bdm-log-tail-test.log");
        std::fs::write(&p, "% Total\n  0  100\ncurl: (22) The requested URL returned error: 404\n").unwrap();
        let tail = log_tail(&p.to_string_lossy());
        assert!(tail.contains("404"), "{}", tail);
        let _ = std::fs::remove_file(&p);
    }
    #[test]
    fn categories() {
        assert_eq!(category_for("file", "https://x/a.zip", "a.zip"), "archive");
        assert_eq!(category_for("file", "magnet:?xt=urn:btih:a", "x"), "torrent");
        assert_eq!(category_for("video", "https://x/v", "t"), "video");
    }
    #[test]
    fn grab_extracts_downloadable_links() {
        let html = r#"<a href="/files/a.zip">a</a><a href="b.pdf">b</a>
                      <a href="/about">skip</a><a href="https://cdn.example.com/c.mp4?x=1">c</a>"#;
        let links = extract_links(html, "https://example.com/dir/page.html");
        assert_eq!(links.len(), 3);
        assert!(links[0].ends_with("/files/a.zip"));
        assert!(links[1].ends_with("/dir/b.pdf"));
    }
}
