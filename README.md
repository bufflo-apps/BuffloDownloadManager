# BuffloDownloadManager v8 (0.8.0)

## v8 (0.8.0) — common progress status (do not build v7 or older)

- Common progress status: an overall download status card (current file, real % from bytes, active count; indeterminate when a total size is unknown), completion/failure notices on download state changes, and progress for adding URLs, grabbing links, clearing completed, SHA-256 verify, delete file and queue restore. Per-job bars are indeterminate instead of 0% when the total is unknown. Queue/settings unchanged.
- 공통 진행 상태창: 전체 다운로드 상태창(현재 파일·실제 바이트 기준 %·진행 개수, 전체 크기를 모르면 indeterminate), 다운로드 완료/실패 알림, 주소 추가·링크 수집·완료 항목 지우기·SHA-256 검증·파일 삭제·대기열 복원 진행 표시. 항목 막대도 전체를 모르면 0% 대신 indeterminate입니다. 대기열·설정은 그대로입니다.
- Check: bottom version `bufflodownloadmanager-v8 · v0.8.0`; start a long task and watch the status card, then its completion notice; force a failure (bad path/URL) and check the error notice stays until closed.

## What's better in v7 (Korean first run, folder picker, downloads fixed)
- **First run is Korean**: with no saved language setting the app now
  starts in Korean (was English). A saved English/Korean choice is
  still respected; switch any time with the top-right button.
- **Save-folder picker**: a "📁 폴더 선택" (Browse) button next to the
  save-folder box opens the system folder dialog (kdialog on KDE,
  zenity otherwise), starting from the current folder. Typing a path
  by hand still works.
- **Downloads actually finish**: curl/aria2c stderr was piped but
  nobody read that pipe, so once its buffer filled (curl's progress
  meter alone does this) the downloader blocked forever and the
  download silently stalled. Output now goes to a per-job log file,
  curl runs with `-sS` (no progress meter), and a browser-like
  user-agent is sent (some CDNs 403 the default curl/aria2 one).
- Resume (`-C -`) is only requested when a partial file exists, and
  if the server cannot resume at all (curl exit 33) the partial file
  is dropped and the download restarts from the beginning once,
  instead of failing every resume.
- Failures now show the real reason from the log (e.g. "404") in the
  list, not just "curl exit code N". Starting a download also shows
  a confirmation in the status bar.
- Also fixed the clipboard-watch timer, which a v5/v6 edit had
  accidentally disconnected (it never ran).
- Screen spec unchanged: BuffloZip v25 icon/font sizes, fast hover
  tooltips, program name only in the title bar, menu first.
- **Do not build v6 or below.** Check: ① bottom
  `bufflodownloadmanager-v8 · v0.8.0`, first run in Korean
  ② 📁 폴더 선택 opens the folder dialog and fills the box
  ③ a real file URL downloads to completion (close old windows,
  build in a new folder)

## Earlier: v6 (0.6.0)

## What's better in v6 (back to BuffloZip v25 sizes, tooltips only)
- Per Bufflo's direction (2026-12-20), dropped the big common spec
  from v5 and went back to **BuffloZip v25 icon/font sizes**: 13px
  body (was 14.5px), 20px toolbar icons (was 29px) with 4px 12px
  buttons (was min 64x58px), menubar padding 2px 6px (was min
  48px tall), 168px category sidebar (was 224px), download cards
  back to 8px 12px padding (was 14px 16px), progress bar 12px
  (was 14px), empty-state icon 56px (was 72px), 10px version badge.
- Kept only the **fast hover tooltips** (about 0.3s, English/Korean
  switch). Search moved back to the right end of the toolbar
  (200px, like BuffloZip v25).
- **No program name before the menu** (removed the v5
  "🦬 BuffloDownloadManager" logo). **New icon**: navy-to-teal
  rounded square with a big white down arrow into a tray and a
  progress bar — no face/horns/ears-like shapes, nothing cow-like.
- No function changed: aria2c/curl/yt-dlp engines, queue,
  scheduler, magnet, link grabber, category sidebar, clipboard
  watch, SHA-256 and saved data are v5 as-is.
- Check: ① bottom `bufflodownloadmanager-v6 · v0.6.0`, no program
  name before the File menu ② icons/fonts back to BuffloZip v25
  size with fast tooltips (English/Korean) and the new download
  icon in the app menu/dock ③ a real download, pause/resume and
  magnet still work (close old windows, build in a new folder)

## What's better in v5 (Bufflo common screen spec v1)
- Reference implementation of the common screen spec (same as BuffloZip v27):
  top bar with 🦬 logo on the left, search in the middle, language + 🎨 theme
  on the right; big-icon toolbar below (buttons at least 54px, 29px icons,
  small labels underneath), only "+ Download" in the accent color, fast
  hover tooltips that follow the English/Korean switch.
- Wider category sidebar with taller rows, roomier download list cards
  (bold title, status on the right, hover highlight), 14.5px body text,
  big-icon empty state, status bar with `bufflodownloadmanager-v5 · v0.5.0`.
- Fixed: the Cafe Caramel / Light Gray / Slate Blue theme definitions were
  missing in v4, so the default theme had no colors. All 6 themes work now,
  and theme names follow the language switch.
- No function changed: aria2c/curl/yt-dlp engines, queue, scheduler,
  magnet, link grabber, category sidebar, clipboard watch, SHA-256,
  settings/queue data and the aria2c install hints are v4 as-is.
- Check: ① bottom `bufflodownloadmanager-v5 · v0.5.0` ② big toolbar icons,
  only Download accented, hover tooltips fast in English and Korean
  ③ all 6 themes (especially default Cafe Caramel) and a real download


Download manager for Linux. Rust + Tauri, powered by curl / aria2c / yt-dlp.
Korean on first run; switch with the top-right button (choice is remembered).
Note: a general file downloader, different from BuffloDownload (music).

## What's better in v4 (BuffloZip-style screen)
- Same screen structure as BuffloZip: menubar (File/Edit/Help), big-icon toolbar
  (Download/Paste/Grab/Pause all/Resume all/Clear/Open folder + search),
  save-folder bar, left category sidebar (click to filter), status bar,
  small version badge bottom-right, and the common 6 themes
  (Dark Green/Navy/Dark Gray/Cafe Caramel/Light Gray/Slate Blue,
  Cafe Caramel default, remembered) next to the Korean button.
- No function changed: queue, aria2c/curl/yt-dlp engines, scheduler,
  magnet, grabber, clipboard watch, SHA-256, settings/queue data are v3 as-is.

## What was better in v3 (Prism source checked — see PRISM-COMPARISON.md)
- **Up to 32 connections** (aria2c), like Prism; distinct teal download icon.
- **Server-file-changed check**: ETag/Last-Modified are stored; if the file
  changed since a partial download, resume is refused (force is your choice).
- **Scheduler**: optional start-at time per batch, remembered after restart;
  pause-all / resume-all, total speed, per-download speed sparkline.
- **Categories**: optional save-into-category-folder; Torrents filter.
- **Site grabber (lite)**: "Grab links from page" lists downloadable links
  for review — nothing starts automatically.
- **Clipboard watch (opt-in)**: copied URLs are put in the box, not started.
- **Magnet/.torrent** via aria2c (seeding stops when done); ftps:// allowed.
- Optional completion notification. Files are still never auto-opened/run.
- Not included: browser extension/native host, own segmented engine,
  shutdown-when-done, Hugging Face models, Prism Send, MCP/CLI.

## What was better in v2
- **Queue survives restart**: downloads are remembered; after restart they
  come back paused/done/error and nothing auto-starts (Prism-style resume).
- **Multi-connection** via aria2c when installed (1–16 connections, Auto
  engine picks it), single-connection curl otherwise, with install hints.
- **Video/Audio mode (yt-dlp, like Parabolic)**: Best/1080p/720p MP4 or
  MP3/M4A audio, optional en/ko subtitles, optional whole playlist.
- **Batch URLs** (one per line), paste button, save-path/filename preview
  before adding, custom filename for a single file, URL validation
  (http/https/ftp files; http/https pages for yt-dlp; no magnet/file:).
- **Speed limit, retries, max simultaneous downloads** (queue waits its turn).
- **Search + category filters**, clear completed, copy path, optional
  SHA-256 verification after download.
- Safety: downloaded files are **never opened or executed automatically**;
  "Open folder" only shows the folder. Deleting a file is a separate button
  with a name/size confirm; removing from the list keeps the file.
  Tool status (curl/aria2c/yt-dlp/ffmpeg) with install commands is shown.

## Build
```bash
./build-appimage.sh --install-deps --install
```
Optional tools: `sudo apt install aria2 yt-dlp ffmpeg`
(Arch: `sudo pacman -S aria2 yt-dlp ffmpeg`).

## Honest limits
- No BitTorrent/magnet, HLS/DASH grabbing, browser extension, clipboard
  monitor, scheduler, or shutdown-when-done (Prism has these; deliberately
  left out — see the comparison table).
- Multi-connection needs aria2c and a server that allows ranges/connections;
  resume needs server Range support, otherwise it may restart or fail.
- yt-dlp progress is percent-only until the file lands; merging video or
  making MP3 needs ffmpeg. Respect site terms and copyright when downloading.

---

# BuffloDownloadManager v7 (0.7.0) 한국어

## v7에서 좋아진 것 (처음 실행 한국어, 저장 폴더 선택, 다운로드 수정)
- **처음 실행하면 한국어**: 저장된 언어 설정이 없으면 한국어로
  시작합니다(전에는 영어). 저장된 영어/한국어 선택은 그대로
  존중하고, 오른쪽 위 버튼으로 언제든 바꿀 수 있습니다.
- **저장 폴더 선택 버튼**: 저장 폴더 입력칸 옆 "📁 폴더 선택"을
  누르면 시스템 폴더 선택 창(KDE는 kdialog, 그 외 zenity)이
  현재 폴더에서 열립니다. 경로 직접 입력도 그대로 됩니다.
- **다운로드가 실제로 끝납니다**: curl/aria2c의 오류 출력을
  파이프로 받아놓고 아무도 읽지 않아, 버퍼가 차면(curl 진행
  표시만으로도 찹니다) 다운로더가 영원히 멈춰 다운로드가
  조용히 멈춰 있었습니다. 이제 작업별 로그 파일로 보내고,
  curl은 `-sS`(진행 표시 없음)로 돌리며, 브라우저와 같은
  user-agent를 보냅니다(일부 CDN이 기본 curl/aria2를 403으로 막음).
- 이어받기(`-C -`)는 부분 파일이 있을 때만 요청하고, 서버가
  이어받기를 아예 지원하지 않으면(curl 종료 코드 33) 부분
  파일을 버리고 처음부터 한 번 다시 받습니다.
- 실패하면 목록에 로그의 실제 이유(예: 404)가 보입니다.
  전에는 "curl exit code N"만 보였습니다. 다운로드 시작 시
  상태바에 시작 확인 문구도 뜹니다.
- v5/v6 수정 때 끊겨 있던 클립보드 감시 타이머도 고쳤습니다.
- 화면 규격은 그대로: BuffloZip v25 아이콘·폰트 사이즈, 빠른
  마우스오버 툴팁, 프로그램 이름은 타이틀바에만, 메뉴가 맨 앞.
- **v6 이하는 빌드하지 마세요.** 확인할 것: ① 하단
  `bufflodownloadmanager-v8 · v0.8.0`, 처음 실행 한국어
  ② 📁 폴더 선택으로 폴더 창이 열리고 입력칸이 채워지는지
  ③ 실제 파일 주소가 끝까지 받아지는지 (옛 창 닫고 새 폴더에서 빌드)

## 이전: v6 (0.6.0)

## v6에서 좋아진 것 (BuffloZip v25 사이즈로 되돌리고 툴팁만 유지)
- Bufflo 지시(2026-12-20)대로 v5의 큰 공통 규격을 버리고
  **BuffloZip v25 아이콘·폰트 사이즈로 되돌렸습니다**: 본문
  13px(v5 14.5px), 도구모음 아이콘 20px(v5 29px)·버튼 여백
  4px 12px(v5 최소 64×58px), 메뉴바 여백 2px 6px(v5 최소
  높이 48px), 분류 사이드바 168px(v5 224px), 다운로드 카드
  여백 8px 12px(v5 14px 16px), 진행막대 12px(v5 14px),
  빈 화면 아이콘 56px(v5 72px), 하단 버전 10px.
- **빠른 마우스오버 툴팁(약 0.3초, 영어/한국어 연동)만
  유지**했고, 검색칸은 BuffloZip v25처럼 도구모음 오른쪽
  (200px)으로 옮겼습니다.
- **메뉴 앞에 프로그램 이름을 넣지 않았습니다**(v5 로고 제거).
  **아이콘 교체**: 남색→청록 둥근 사각형에 큰 흰 아래 화살표+
  트레이+진행막대. 얼굴·뿔·귀처럼 보이는 요소가 없어 소처럼
  보이지 않습니다.
- 기능 변경 없음: aria2c/curl/yt-dlp, 대기열, 예약, magnet,
  링크 수집, 분류 사이드바, 클립보드 감시, SHA-256 그대로.
- 확인할 것: ① 하단 `bufflodownloadmanager-v6 · v0.6.0`, 파일
  메뉴 앞에 프로그램 이름이 없는지 ② 아이콘·폰트가 BuffloZip
  v25 크기로 돌아오고 툴팁만 빠르게 뜨는지, 새 아이콘이 앱
  메뉴·독에서 다운로드로 보이는지 ③ 실제 다운로드·일시정지/
  이어받기·magnet이 되는지 (옛 창 닫고 새 폴더에서 빌드)

## v5에서 좋아진 것 (Bufflo 공통 화면 규격 v1)
- 전 프로그램 공통 화면 규격의 기준 구현입니다 (BuffloZip v27과 동일).
  상단 바 왼쪽 🦬 로고, 가운데 검색, 오른쪽 언어 + 🎨 테마. 그 아래
  큰 아이콘 도구모음(버튼 최소 54px·아이콘 29px·아래 이름표), 주요 동작인
  **+ 다운로드**만 강조색, 마우스오버 툴팁이 빠르게 뜨고 영어/한국어
  전환을 따라갑니다.
- 분류 사이드바를 넓히고 행을 키웠고, 다운로드 리스트 카드를 넉넉하게
  (제목 굵게, 오른쪽 상태, hover 표시), 본문 글자 14.5px, 빈 화면
  큰 아이콘+안내, 하단 `bufflodownloadmanager-v5 · v0.5.0`.
- 고친 것: v4에는 카페 카라멜·연한그레이·슬레이트 블루 테마 정의가
  빠져 있어 기본 테마 색상이 없었습니다. 이제 6종 전부 되고, 테마
  이름도 언어 전환을 따라갑니다.
- 기능은 안 바꿨습니다: aria2c/curl/yt-dlp 엔진, 대기열, 예약, magnet,
  링크 수집, 분류 사이드바, 클립보드 감시, SHA-256, 설정/대기열 데이터,
  aria2c 설치 안내 문구는 v4 그대로입니다.
- 확인할 것: ① 하단 `bufflodownloadmanager-v5 · v0.5.0` ② 도구모음
  아이콘이 크고 다운로드만 강조색인지, 툴팁이 영어/한국어에서 빠르게
  뜨는지 ③ 테마 6종(특히 기본 카페 카라멜)과 실제 다운로드 1건


리눅스 다운로드 관리자입니다. Rust + Tauri, curl / aria2c / yt-dlp 기반.
처음 실행은 한국어, 오른쪽 위 버튼으로 전환(선택 기억). 음악용 BuffloDownload와 다른 일반 다운로더입니다.

## v4에서 좋아진 것 (BuffloZip 방식 화면)
- BuffloZip과 같은 화면 구조: 메뉴바(파일/편집/도움말), 큰 아이콘 도구모음
  (다운로드/붙여넣기/링크 수집/전부 일시정지/전부 이어받기/완료 지우기/폴더 열기 + 검색),
  저장 폴더 바, 왼쪽 분류 사이드바(눌러서 필터), 상태바, 오른쪽 아래 작은 버전,
  한국어 버튼 옆 공통 테마 6종(다크그린/곤색/다크그레이/카페 카라멜/연한그레이/슬레이트 블루,
  카페 카라멜 기본, 선택 기억).
- 기능은 안 바꿨습니다: 대기열, aria2c/curl/yt-dlp 엔진, 예약, magnet,
  링크 수집, 클립보드 감시, SHA-256, 설정/대기열 데이터는 v3 그대로입니다.

## v3에서 좋아진 것 (Prism 소스 확인 — PRISM-COMPARISON.md 참고)
- **연결 최대 32개**(aria2c), 구별되는 청록 다운로드 아이콘.
- **서버 파일 변경 검사**: ETag/Last-Modified를 저장해, 부분 파일을 받은 뒤
  서버 파일이 바뀌었으면 이어받기를 막고 강제 여부는 직접 고릅니다.
- **예약 시작**: 시작 시각 지정(재시작 후에도 기억), 전부 일시정지/이어받기,
  합계 속도, 다운로드별 속도 그래프.
- **분류 폴더 저장**(선택), 토렌트 필터.
- **페이지 링크 수집**: 받을 수 있는 링크를 모아 보여주고, 자동 시작은 안 합니다.
- **클립보드 감시**(선택): 복사한 주소를 입력칸에 넣기만 합니다.
- **magnet/.torrent** aria2c로 받기(완료 후 시딩 중단), ftps:// 허용.
- 완료 알림(선택). 받은 파일은 여전히 자동으로 열거나 실행하지 않습니다.
- 없는 것: 브라우저 확장/네이티브 호스트, 자체 분할 엔진, 완료 후 종료,
  Hugging Face 모델, Prism Send, MCP/CLI.

## v2에서 좋아진 것
- **대기열이 재시작 후에도 남습니다**: 다시 켜면 일시정지/완료/오류 상태로 돌아오고
  자동으로 시작되지는 않습니다.
- aria2c가 있으면 **다중 연결**(1~16개, 자동 엔진이 선택), 없으면 curl 단일 연결. 설치 안내 표시.
- **영상/음성 방식 (yt-dlp, Parabolic 방식)**: 최고/1080p/720p MP4 또는 MP3/M4A,
  en/ko 자막 선택, 재생목록 전체 선택.
- **주소 여러 개 한 번에**(한 줄에 하나), 붙여넣기 버튼, 추가 전 저장 위치·파일명 미리보기,
  단일 파일 파일명 지정, 주소 검증(http/https/ftp 파일, yt-dlp는 http/https 페이지, magnet/file: 불가).
- **속도 제한·재시도·동시 다운로드 개수**(대기열이 차례를 기다림).
- **검색·분류 필터**, 완료 항목 지우기, 경로 복사, 선택적 SHA-256 검증.
- 안전: 받은 파일은 **자동으로 열거나 실행하지 않습니다**. "폴더 열기"는 폴더만 보여줍니다.
  파일 삭제는 이름·크기 확인이 있는 별도 버튼이고, 목록에서 제거하면 파일은 남습니다.
  도구 상태(curl/aria2c/yt-dlp/ffmpeg)와 설치 명령을 보여줍니다.

## 빌드
```bash
./build-appimage.sh --install-deps --install
```
선택 도구: `sudo apt install aria2 yt-dlp ffmpeg` (Arch: `sudo pacman -S aria2 yt-dlp ffmpeg`).

## 한계 (솔직히)
- 브라우저 확장/네이티브 호스트, 자체 분할 엔진, 완료 후 종료는 없습니다
  (Prism에는 있지만 일부러 뺐습니다 — PRISM-COMPARISON.md 참고).
- 예약·클립보드 감시는 앱이 켜져 있을 때만 동작하고, 링크 수집은
  한 페이지의 HTML 링크만 읽습니다(크롤링 없음).
- 다중 연결은 aria2c와 서버의 구간/연결 허용이 필요하고, 이어받기는 서버 Range 지원이 필요합니다.
- yt-dlp 진행률은 파일이 완성되기 전까지 퍼센트만 보입니다. 영상 합치기·MP3 변환은 ffmpeg가 필요합니다.
  다운로드할 때 사이트 약관과 저작권을 지키세요.
