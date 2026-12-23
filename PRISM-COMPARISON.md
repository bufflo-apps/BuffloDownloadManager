# Prism source check & feature comparison (2026-12-20)

Reference only — **no Prism code was copied** into BuffloDownloadManager.
BuffloDownloadManager keeps its own Rust + Tauri code and delegates engines
to curl / aria2c / yt-dlp.

## Prism (FortoGraphy/prism-download-manager)
- License: **MIT** for Prism's own code (bundled/downloaded components keep
  their own licenses — see its THIRD_PARTY.md). MIT would allow reuse with
  the copyright/license notice kept, but v3 does not copy code.
- Language/stack: **Rust engine (tokio, rustls) + React UI in a Tauri 2 shell**,
  MV3 browser extension (Chromium + Firefox).
- Structure:
  - `crates/prism-engine` — segmented HTTP/FTP, HLS/DASH, resume, speed limiter
  - `crates/prism-core` — manager, SQLite, queues, scheduler, grabber, browser IPC
  - `crates/prism-video` — yt-dlp / ffmpeg management, quality, muxing
  - `crates/prism-torrent` — BitTorrent / magnet
  - `crates/prism-native-host` — browser ↔ app bridge (native messaging)
  - `crates/prism-testserver` — test/benchmark HTTP server
  - `app/` — React UI + Tauri 2 shell; `extension/` — MV3 extension

## Comparison (Prism core → BuffloDownloadManager v3)
| Prism feature | v2 | v3 |
|---|---|---|
| Up to 32 parallel connections, dynamic segmentation | aria2c 1–16 | **1–32** via aria2c (segmentation is aria2c's, not own engine) |
| Crash-safe resume + server-file-changed check (ETag/Last-Modified, If-Range) | resume, no changed check | **ETag/Last-Modified stored, resume refused with force option if changed** |
| Queues with schedules + speed limits | speed limit, max-at-once | **+ start-at scheduling (survives restart), pause-all/resume-all, total speed** |
| Categories | search + filters | **+ optional save-into-category-folder (Archives/Documents/Media/Video/Torrents/Other)** |
| Site grabber | batch URLs only | **+ "Grab links from page" (downloadable links, review before start)** |
| Clipboard monitor | paste button | **+ opt-in clipboard watch (fills the box, never auto-starts)** |
| BitTorrent / magnet (own crate) | rejected | **magnet/.torrent via aria2c, seeding stops when done** |
| Video/MP3 (yt-dlp, subtitles, chapters, SponsorBlock) | yt-dlp MP4/MP3/M4A + subs | same (no chapters/SponsorBlock) |
| HLS/DASH | own engine | via yt-dlp video mode only |
| Browser extension + native host | none | **not included** (separate extension + host registration) |
| Speed graph / connection map | numbers only | **+ per-download speed sparkline** (no connection map) |
| Completion actions | open folder only | **+ optional desktop notification; files still never auto-opened/run** |
| Shutdown when done, AI/HF models, Prism Send, MCP/CLI, mini window | none | **deliberately not included** |
| Languages | English/Korean | same (Prism has 16, no Korean listed) |

## Honest limits
- No own segmented engine: multi-connection, torrent and resume quality depend
  on aria2c/curl and on the server allowing ranges/connections.
- Scheduler and clipboard watch only work while the app is open.
- Grabber reads one page's HTML links only (no crawling, no JS-rendered links).
