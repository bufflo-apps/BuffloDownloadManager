
const $ = id => document.getElementById(id);
const invoke = (c, a) => window.__TAURI__.core.invoke(c, a);
let lang = localStorage.getItem('bdm-lang');
if(lang!=='ko'&&lang!=='en') lang='ko'; // 처음 실행(저장된 언어 없음)은 한국어
const bpL=(en,ko)=>lang==='ko'?ko:en; // 공통 진행 상태창 문구
const T = {
 en:{sub:'Download queue with pause & resume',add:'+ Download',saveTo:'Save to',openDir:'Open folder',browse:'📁 Browse',added:'Download started — see the list below.',
  lang:'한국어',empty:'No downloads yet. Paste a URL above.',paste:'Paste',mode:'Mode',
  modeFile:'File (curl/aria2)',modeVideo:'Video/Audio (yt-dlp)',format:'Format',
  subs:'Subtitles (en/ko)',playlist:'Whole playlist',fileName:'File name',
  filePh:'(auto from URL, single file only)',shaPh:'(optional, verify after download)',
  engine:'Engine',engineAuto:'Auto',engineCurl:'curl (1 connection)',engineAria:'aria2c (multi-connection)',
  conn:'Connections',speed:'Speed limit KB/s',retries:'Retries',max:'At once',
  list:'Downloads',search:'Search',clearDone:'Clear completed',
  filters:{all:'All',active:'Active',done:'Done',error:'Error',scheduled:'Scheduled',torrent:'Torrents',video:'Video/Audio',
    archive:'Archives',doc:'Documents',media:'Media',other:'Other'},
  hint:'Pause keeps the partial file; Resume continues where it stopped (server must support resume). '
    +'Downloaded files are never opened or run automatically — "Open folder" only shows the folder. '
    +'Queue is remembered after restart (nothing auto-starts).',
  tools:t=>'Tools — curl: '+(t.curl?'yes ✓':'NO ✗ (sudo apt install curl / sudo pacman -S curl)')
    +' · aria2c: '+(t.aria2c?'yes ✓ multi-connection':'not installed (sudo apt install aria2 / sudo pacman -S aria2)')
    +' · yt-dlp: '+(t.ytdlp?'yes ✓':'not installed (sudo apt install yt-dlp / sudo pacman -S yt-dlp)')
    +' · ffmpeg: '+(t.ffmpeg?'yes ✓':'not installed (needed to merge video / make MP3)'),
  preview:(n,dir,name,mode)=>n===0?'':(mode==='video'
    ?'Will save into: '+dir+'  ·  file name from video title (yt-dlp)'+(n>1?'  ·  '+n+' URLs':'')
    :'Will save: '+dir.replace(/\/+$/,'')+'/'+name+(n>1?'  ·  +'+(n-1)+' more URL(s)':'')
     +'  ·  if a partial file exists it resumes; a complete file is skipped'),
  badUrl:u=>'Not a supported URL (http/https/ftp file, or http/https page in video mode): '+u,
  credWarn:'⚠ URL contains a password (user:pass@). It will be stored in the queue list on this PC.',
  pause:'Pause',resume:'Resume',remove:'Remove',openFolder:'Open folder',copyPath:'Copy path',
  deleteFile:'Delete file',verify:'Verify SHA-256',
  confirmRemove:'Remove from list? The file stays.',
  confirmDelete:(name,size)=>'Delete the downloaded file?\n\n'+name+' ('+size+')\n\nThis cannot be undone.',
  confirmClear:'Remove completed downloads from the list? Files stay.',
  copied:'Copied.',shaOk:'SHA-256 ✓ match',shaBad:'SHA-256 ✗ MISMATCH',shaNone:'No expected SHA-256 saved for this download.',
  st:{queued:'Queued',downloading:'Downloading',paused:'Paused',done:'Done ✓',error:'Error ✗',scheduled:'Scheduled ⏰'},left:'left',
  grab:'Grab links from page',schedule:'Start at (optional)',categoryFolder:'Save into category folder',
  clipboardWatch:'Watch clipboard for URLs',notifyDone:'Notify when done',pauseAll:'Pause all',resumeAll:'Resume all',
  grabbed:n=>'Found '+n+' downloadable link(s) — review, then press Download.',grabNone:'No downloadable links found on that page.',
  clipFound:'URL from clipboard added to the box (not started automatically).',
  changed:'The file on the server changed since the partial download. Force resume and splice onto the old partial file?',
  totalSpeed:'total',menuFile:'File',menuEdit:'Edit',menuHelp:'Help',sideTitle:'Categories',help:'How it works',grabShort:'Grab links',ready:'Ready'},
 ko:{sub:'일시정지·이어받기 다운로드 대기열',add:'+ 다운로드',saveTo:'저장 폴더',openDir:'폴더 열기',browse:'📁 폴더 선택',added:'다운로드를 시작했습니다 — 아래 목록에서 확인하세요.',
  lang:'English',empty:'아직 다운로드가 없습니다. 위에 주소를 붙여넣으세요.',paste:'붙여넣기',mode:'방식',
  modeFile:'파일 (curl/aria2)',modeVideo:'영상/음성 (yt-dlp)',format:'형식',
  subs:'자막 (en/ko)',playlist:'재생목록 전체',fileName:'파일명',
  filePh:'(주소 기준 자동, 단일 파일만)',shaPh:'(선택, 완료 후 검증)',
  engine:'엔진',engineAuto:'자동',engineCurl:'curl (연결 1개)',engineAria:'aria2c (다중 연결)',
  conn:'연결 수',speed:'속도 제한 KB/s',retries:'재시도',max:'동시 개수',
  list:'다운로드 목록',search:'검색',clearDone:'완료 항목 지우기',
  filters:{all:'전체',active:'진행 중',done:'완료',error:'오류',scheduled:'예약',torrent:'토렌트',video:'영상/음성',
    archive:'압축파일',doc:'문서',media:'미디어',other:'기타'},
  hint:'일시정지하면 부분 파일이 남고, 이어받기는 멈춘 곳부터 계속합니다(서버가 이어받기를 지원해야 함). '
    +'받은 파일은 자동으로 열거나 실행하지 않습니다 — "폴더 열기"는 폴더만 보여줍니다. '
    +'대기열은 재시작 후에도 기억되며, 자동으로 시작되지는 않습니다.',
  tools:t=>'도구 — curl: '+(t.curl?'있음 ✓':'없음 ✗ (sudo apt install curl / sudo pacman -S curl)')
    +' · aria2c: '+(t.aria2c?'있음 ✓ 다중 연결':'미설치 (sudo apt install aria2 / sudo pacman -S aria2)')
    +' · yt-dlp: '+(t.ytdlp?'있음 ✓':'미설치 (sudo apt install yt-dlp / sudo pacman -S yt-dlp)')
    +' · ffmpeg: '+(t.ffmpeg?'있음 ✓':'미설치 (영상 합치기/MP3 변환에 필요)'),
  preview:(n,dir,name,mode)=>n===0?'':(mode==='video'
    ?'저장 폴더: '+dir+'  ·  파일명은 영상 제목 기준 (yt-dlp)'+(n>1?'  ·  주소 '+n+'개':'')
    :'저장 위치: '+dir.replace(/\/+$/,'')+'/'+name+(n>1?'  ·  외 주소 '+(n-1)+'개':'')
     +'  ·  부분 파일이 있으면 이어받고, 완료된 파일은 건너뜁니다'),
  badUrl:u=>'지원하지 않는 주소입니다 (http/https/ftp 파일, 영상 방식은 http/https 페이지): '+u,
  credWarn:'⚠ 주소에 비밀번호(user:pass@)가 들어 있습니다. 이 PC의 대기열 목록에 저장됩니다.',
  pause:'일시정지',resume:'이어받기',remove:'목록에서 제거',openFolder:'폴더 열기',copyPath:'경로 복사',
  deleteFile:'파일 삭제',verify:'SHA-256 검증',
  confirmRemove:'목록에서 제거할까요? 파일은 남습니다.',
  confirmDelete:(name,size)=>'받은 파일을 삭제할까요?\n\n'+name+' ('+size+')\n\n되돌릴 수 없습니다.',
  confirmClear:'완료된 다운로드를 목록에서 지울까요? 파일은 남습니다.',
  copied:'복사했습니다.',shaOk:'SHA-256 ✓ 일치',shaBad:'SHA-256 ✗ 불일치',shaNone:'이 다운로드에 저장된 SHA-256이 없습니다.',
  st:{queued:'대기',downloading:'받는 중',paused:'일시정지',done:'완료 ✓',error:'오류 ✗',scheduled:'예약 ⏰'},left:'남음',
  grab:'페이지에서 링크 수집',schedule:'시작 시각 (선택)',categoryFolder:'분류 폴더에 저장',
  clipboardWatch:'클립보드 주소 감시',notifyDone:'완료 알림',pauseAll:'전부 일시정지',resumeAll:'전부 이어받기',
  grabbed:n=>'받을 수 있는 링크 '+n+'개를 찾았습니다 — 확인 후 다운로드를 누르세요.',grabNone:'그 페이지에서 받을 수 있는 링크를 못 찾았습니다.',
  clipFound:'클립보드 주소를 입력칸에 넣었습니다 (자동 시작은 안 합니다).',
  changed:'부분 파일을 받은 뒤 서버 파일이 바뀌었습니다. 강제로 이어받아 옛 부분 파일에 붙일까요?',
  totalSpeed:'합계',menuFile:'파일',menuEdit:'편집',menuHelp:'도움말',sideTitle:'분류',help:'사용법',grabShort:'링크 수집',ready:'준비'}
};

/*PURE-START*/
function parseUrls(text){
  return String(text||'').split(/[\n\r]+/).map(s=>s.trim()).filter(Boolean);
}
function validateUrl(url,mode){
  if(!url||/\s/.test(url)) return false;
  const u=url.toLowerCase();
  if(mode==='video') return u.startsWith('http://')||u.startsWith('https://');
  if(u.startsWith('magnet:?')) return u.includes('xt=urn:btih:');
  return u.startsWith('http://')||u.startsWith('https://')||u.startsWith('ftp://')||u.startsWith('ftps://');
}
function hasCredentials(url){
  const m=String(url).match(/^[a-z]+:\/\/([^/@]+)@/i);
  return !!(m&&m[1].includes(':'));
}
function sanitizeFilename(name){
  let base=String(name||'').replace(/\\/g,'/').split('/').pop().trim();
  base=base.replace(/[\u0000-\u001f<>:"|?*]/g,'_').replace(/^\.+/, '').trim();
  return base&&base!=='..'?base:'download.bin';
}
function filenameFromUrl(url){
  if(String(url).toLowerCase().startsWith('magnet:?')){
    const m=String(url).match(/[?&]dn=([^&]+)/);
    if(m){ try{ return sanitizeFilename(decodeURIComponent(m[1].replace(/\+/g,' '))); }catch(e){} }
    return 'magnet-download';
  }
  const clean=String(url).split(/[?#]/)[0];
  let last=clean.split('/').pop()||'';
  try{ last=decodeURIComponent(last); }catch(e){}
  return sanitizeFilename(last);
}
function categoryOf(job){
  if(job.category) return job.category;
  if(job.mode==='video') return 'video';
  const ext=(String(job.filename).split('.').pop()||'').toLowerCase();
  if(['zip','tar','gz','xz','bz2','7z','rar','zst','iso','img','appimage','deb','rpm'].includes(ext)) return 'archive';
  if(['pdf','doc','docx','xls','xlsx','ppt','pptx','txt','md','epub','csv'].includes(ext)) return 'doc';
  if(['mp4','mkv','webm','mp3','flac','ogg','wav','m4a','jpg','jpeg','png','gif','webp'].includes(ext)) return 'media';
  return 'other';
}
function fmtSize(n){ if(!n) return '0 B'; if(n>1073741824) return (n/1073741824).toFixed(2)+' GB';
  if(n>1048576) return (n/1048576).toFixed(1)+' MB'; if(n>1024) return (n/1024).toFixed(0)+' KB'; return n+' B'; }
/*PURE-END*/

function load(k,d){ try{ return JSON.parse(localStorage.getItem(k))||d; }catch(e){ return d; } }
const settings=Object.assign({engine:'auto',connections:8,speedLimit:0,retries:3,maxActive:3,mode:'file',format:'best',categoryFolder:false,clipboardWatch:false,notifyDone:true},
  load('bdm-settings',{}));
let shaByKey=load('bdm-sha',{});           // path -> expected sha256
let lastSaved='';
$('dir').value=localStorage.getItem('bdm-dir')||'';
$('mode').value=settings.mode; $('format').value=settings.format;
$('engine').value=settings.engine; $('connections').value=settings.connections;
$('speedLimit').value=settings.speedLimit; $('retries').value=settings.retries;
$('maxActive').value=settings.maxActive;
$('categoryFolder').checked=!!settings.categoryFolder;
$('clipboardWatch').checked=!!settings.clipboardWatch;
$('notifyDone').checked=settings.notifyDone!==false;
function saveSettings(){
  Object.assign(settings,{mode:$('mode').value,format:$('format').value,engine:$('engine').value,
    connections:parseInt($('connections').value,10)||8,
    speedLimit:parseInt($('speedLimit').value,10)||0,
    retries:parseInt($('retries').value,10)||0,
    maxActive:parseInt($('maxActive').value,10)||3,
    categoryFolder:$('categoryFolder').checked,clipboardWatch:$('clipboardWatch').checked,
    notifyDone:$('notifyDone').checked});
  localStorage.setItem('bdm-settings',JSON.stringify(settings));
  localStorage.setItem('bdm-dir',$('dir').value);
}
function applyLang(){ const t=T[lang]; document.documentElement.lang=lang;
  $('sub').textContent=t.sub; $('addLabel').textContent=t.add; $('dirLabel').textContent=t.saveTo;
  $('openDirLabel').textContent=t.openDir; $('browseDirBtn').textContent=t.browse;
  $('browseDirBtn').dataset.tip=t.browse; $('langBtn').textContent=t.lang; $('emptyText').textContent=t.empty;
  $('hint').textContent=t.hint; $('pasteLabel').textContent=t.paste; $('modeLabel').textContent=t.mode;
  $('mode').options[0].textContent=t.modeFile; $('mode').options[1].textContent=t.modeVideo;
  $('formatLabel').textContent=t.format; $('subsLabel').textContent=t.subs;
  $('playlistLabel').textContent=t.playlist; $('fileLabel').textContent=t.fileName;
  $('filename').placeholder=t.filePh; $('sha256').placeholder=t.shaPh;
  $('engineLabel').textContent=t.engine; $('engine').options[0].textContent=t.engineAuto;
  $('engine').options[1].textContent=t.engineCurl; $('engine').options[2].textContent=t.engineAria;
  $('connLabel').textContent=t.conn; $('speedLabel').textContent=t.speed;
  $('retryLabel').textContent=t.retries; $('maxLabel').textContent=t.max;
  $('listTitle').textContent=t.list; $('search').placeholder=t.search;
  $('clearDoneLabel').textContent=t.clearDone;
  $('grabLabel').textContent=t.grabShort;
  // 도구모음 마우스오버 툴팁(data-tip)도 언어에 맞춰 바꾼다 (빠른 툴팁)
  const tips={addBtn:t.add+' (Ctrl+Enter)',pasteBtn:t.paste,grabBtn:t.grab,
    pauseAllBtn:t.pauseAll,resumeAllBtn:t.resumeAll,clearDoneBtn:t.clearDone,openDirBtn:t.openDir};
  for(const id in tips) $(id).dataset.tip=tips[id];
  // 테마 이름도 언어에 맞춰 바꾼다
  const thNames=lang==='ko'
    ?{dark:'어두운',calm:'차분한',n:{'dark-green':'다크그린',navy:'곤색','dark-gray':'다크그레이',caramel:'카페 카라멜','light-gray':'연한그레이',slate:'슬레이트 블루'}}
    :{dark:'Dark',calm:'Calm',n:{'dark-green':'Dark Green',navy:'Navy','dark-gray':'Dark Gray',caramel:'Cafe Caramel','light-gray':'Light Gray',slate:'Slate Blue'}};
  $('themeDark').label=thNames.dark; $('themeCalm').label=thNames.calm;
  for(const o of $('theme').options) o.textContent=thNames.n[o.value]||o.value; $('scheduleLabel').textContent=t.schedule;
  $('categoryLabel').textContent=t.categoryFolder; $('clipboardLabel').textContent=t.clipboardWatch;
  $('notifyLabel').textContent=t.notifyDone; $('pauseAllLabel').textContent=t.pauseAll;
  $('resumeAllLabel').textContent=t.resumeAll;
  $('menuFile').textContent=t.menuFile; $('menuEdit').textContent=t.menuEdit;
  $('menuHelp').textContent=t.menuHelp; $('sideTitle').textContent=t.sideTitle;
  document.querySelectorAll('[data-i18n]').forEach(el=>{ el.textContent=t[el.dataset.i18n]||el.textContent; });
  buildSideFilters();
  for(const o of $('filter').options) o.textContent=t.filters[o.value]||o.value;
  updateMode(); updatePreview(); refreshTools(); }
function updateMode(){ const video=$('mode').value==='video';
  $('formatWrap').hidden=!video; $('subsWrap').hidden=!video; $('playlistWrap').hidden=!video;
  $('filename').disabled=video; $('engine').disabled=video; }
async function refreshTools(){
  const tools=await invoke('tool_status').catch(()=>null);
  if(tools) $('toolsInfo').textContent=T[lang].tools(tools);
}
function updatePreview(){ const t=T[lang];
  const urls=parseUrls($('url').value);
  const name=$('filename').value.trim()&&urls.length===1
    ?sanitizeFilename($('filename').value):(urls.length?filenameFromUrl(urls[0]):'');
  $('preview').textContent=t.preview(urls.length,$('dir').value||'~/Downloads',name,$('mode').value)
    +(urls.some(hasCredentials)?'\n'+t.credWarn:'');
}
$('langBtn').onclick=()=>{ lang=lang==='en'?'ko':'en'; localStorage.setItem('bdm-lang',lang); applyLang(); tick(); };
for(const id of ['url','dir','filename']) $(id).addEventListener('input',updatePreview);
for(const id of ['mode','format','engine','connections','speedLimit','retries','maxActive','categoryFolder','clipboardWatch','notifyDone'])
  $(id).addEventListener('change',()=>{ saveSettings(); updateMode(); updatePreview();
    invoke('set_max_active',{maxActive:settings.maxActive}).catch(()=>{}); });
$('search').addEventListener('input',tick);
$('filter').addEventListener('change',tick);
$('pasteBtn').onclick=async()=>{ try{ const text=await navigator.clipboard.readText();
  if(text){ $('url').value=($('url').value?$('url').value+'\n':'')+text.trim(); updatePreview(); }
}catch(e){ $('url').focus(); } };
$('grabBtn').onclick=async()=>{ const t=T[lang];
  const first=parseUrls($('url').value)[0];
  if(!first){ $('url').focus(); return; }
  BuffloProgress.start('grab',bpL('Grabbing links','링크 수집 중'),first);
  try{ const links=await invoke('grab_links',{url:first});
    if(links.length){ $('url').value=links.join('\n'); $('msg').textContent=t.grabbed(links.length); }
    else $('msg').textContent=t.grabNone;
    updatePreview();
    BuffloProgress.done('grab',bpL('Grab links · Done','링크 수집 · 완료'),$('msg').textContent,
      {done:links.length,total:links.length});
  }catch(e){ $('msg').textContent=String(e);
    BuffloProgress.error('grab',bpL('Grab links · Failed','링크 수집 · 실패'),String(e)); } };
$('pauseAllBtn').onclick=async()=>{
  BuffloProgress.start('pauseAll',bpL('Pausing all','전부 일시정지 중'),'');
  try{ await invoke('pause_all');
    BuffloProgress.done('pauseAll',bpL('Pause all · Done','전부 일시정지 · 완료'),'');
  }catch(e){ $('msg').textContent=String(e);
    BuffloProgress.error('pauseAll',bpL('Pause all · Failed','전부 일시정지 · 실패'),String(e)); }
  tick(); };
$('resumeAllBtn').onclick=async()=>{
  BuffloProgress.start('resumeAll',bpL('Resuming all','전부 이어받는 중'),'');
  try{ await invoke('resume_all');
    BuffloProgress.done('resumeAll',bpL('Resume all · Done','전부 이어받기 · 완료'),'');
  }catch(e){ $('msg').textContent=String(e);
    BuffloProgress.error('resumeAll',bpL('Resume all · Failed','전부 이어받기 · 실패'),String(e)); }
  tick(); };
let lastClip='';
/* ---- v6 chrome (BuffloZip v25 sizes + tooltips): theme, menubar, sidebar filters ---- */
(function(){
  const sel=$('theme'); sel.value=document.documentElement.dataset.theme||'caramel';
  sel.onchange=()=>{ document.documentElement.dataset.theme=sel.value;
    localStorage.setItem('bdm-theme',sel.value); tick(); };
  document.querySelectorAll('.menu > button').forEach(btn=>{
    btn.onclick=e=>{ e.stopPropagation(); const m=btn.parentElement, was=m.classList.contains('open');
      document.querySelectorAll('.menu.open').forEach(x=>x.classList.remove('open'));
      if(!was) m.classList.add('open'); };
    btn.onmouseenter=()=>{ if(document.querySelector('.menu.open')){
      document.querySelectorAll('.menu.open').forEach(x=>x.classList.remove('open'));
      btn.parentElement.classList.add('open'); } };
  });
  document.addEventListener('click',()=>document.querySelectorAll('.menu.open').forEach(x=>x.classList.remove('open')));
  const acts={add:()=>$('addBtn').click(),paste:()=>$('pasteBtn').click(),grab:()=>$('grabBtn').click(),
    openDir:()=>$('openDirBtn').click(),pauseAll:()=>$('pauseAllBtn').click(),
    resumeAll:()=>$('resumeAllBtn').click(),clearDone:()=>$('clearDoneBtn').click(),
    help:()=>{ $('msg').textContent=T[lang].hint; }};
  document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{ if(acts[b.dataset.act]) acts[b.dataset.act](); });
})();
function buildSideFilters(){
  const t=T[lang], wrap=$('sideFilters'); wrap.innerHTML='';
  const icons={all:'⬇️',active:'▶️',done:'✔️',error:'✗',scheduled:'⏰',torrent:'🧲',video:'🎬',archive:'🗜️',doc:'📄',media:'🎵',other:'📦'};
  for(const o of $('filter').options){
    const b=document.createElement('button'); b.className='side-filter'+(o.value===$('filter').value?' active':'');
    b.textContent=(icons[o.value]||'')+' '+(t.filters[o.value]||o.value);
    b.onclick=()=>{ $('filter').value=o.value; buildSideFilters(); tick(); };
    wrap.appendChild(b);
  }
}

setInterval(async()=>{ if(!$('clipboardWatch').checked) return;
  try{ const text=(await navigator.clipboard.readText()||'').trim();
    if(text&&text!==lastClip){ lastClip=text;
      const urls=parseUrls(text).filter(u=>validateUrl(u,'file')||validateUrl(u,'video'));
      const fresh=urls.filter(u=>!$('url').value.includes(u));
      if(fresh.length){ $('url').value=($('url').value?$('url').value+'\n':'')+fresh.join('\n');
        $('msg').textContent=T[lang].clipFound; updatePreview(); } }
  }catch(e){}
},3000);
async function add(){ const t=T[lang]; saveSettings();
  const urls=parseUrls($('url').value);
  if(!urls.length){ $('url').focus(); return; }
  const mode=$('mode').value;
  const bad=urls.filter(u=>!validateUrl(u,mode));
  if(bad.length){ $('msg').textContent=t.badUrl(bad[0]); return; }
  const sha=$('sha256').value.trim().toLowerCase();
  let added=0; const errors=[];
  BuffloProgress.start('add',bpL('Adding downloads','다운로드 추가 중'),filenameFromUrl(urls[0]),
    {done:0,total:urls.length});
  for(let i=0;i<urls.length;i++){ const url=urls[i];
    BuffloProgress.update('add',bpL('Adding downloads','다운로드 추가 중'),filenameFromUrl(url),
      {done:i,total:urls.length});
    try{ const job=await invoke('add_download',{url,dir:$('dir').value,
        filename:urls.length===1?$('filename').value.trim():'',
        mode,engine:$('engine').value,
        speedLimitKbps:settings.speedLimit,connections:settings.connections,
        retries:settings.retries,format:$('format').value,
        subtitles:$('subtitles').checked,playlist:$('playlist').checked,
        maxActive:settings.maxActive,categoryFolder:settings.categoryFolder,
        scheduledAt:$('scheduleAt').value?Math.floor(new Date($('scheduleAt').value).getTime()/1000):0});
      if(sha&&/^[0-9a-f]{64}$/.test(sha)){ shaByKey[job.path]=sha;
        localStorage.setItem('bdm-sha',JSON.stringify(shaByKey)); }
      added++;
    }catch(e){ errors.push(String(e)); }
  }
  if(added){ $('url').value=''; $('filename').value=''; $('sha256').value=''; $('scheduleAt').value=''; updatePreview(); }
  $('msg').textContent=errors.length?errors.join(' · '):(added?t.added:'');
  if(errors.length) BuffloProgress.error('add',bpL('Add downloads · Failed','다운로드 추가 · 실패'),
    errors.join('\n'),{done:added,total:urls.length});
  else BuffloProgress.done('add',bpL('Downloads added','다운로드 추가 완료'),t.added,
    {done:added,total:urls.length});
  tick(); }
$('addBtn').onclick=add;
$('url').addEventListener('keydown',e=>{ if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)) add(); });
$('openDirBtn').onclick=()=>invoke('open_path',{path:$('dir').value||'~/Downloads'});
$('browseDirBtn').onclick=async()=>{ try{ const picked=await invoke('pick_folder',{current:$('dir').value});
  if(picked){ $('dir').value=picked; saveSettings(); updatePreview(); }
}catch(e){ $('msg').textContent=String(e); } };
$('clearDoneBtn').onclick=async()=>{ if(!confirm(T[lang].confirmClear)) return;
  const jobs=await invoke('list_downloads').catch(()=>[]);
  const doneJobs=jobs.filter(j=>j.status==='done');
  BuffloProgress.start('clear',bpL('Clearing completed','완료 항목 지우는 중'),'',
    {done:0,total:doneJobs.length});
  let cleared=0; const errors=[];
  for(const j of doneJobs){
    BuffloProgress.update('clear',bpL('Clearing completed','완료 항목 지우는 중'),j.filename,
      {done:cleared,total:doneJobs.length});
    try{ await invoke('remove_download',{id:j.id,deleteFile:false}); cleared++; }
    catch(e){ errors.push(j.filename+': '+String(e)); }
  }
  if(errors.length) BuffloProgress.error('clear',bpL('Clear completed · Failed','완료 항목 지우기 · 실패'),
    errors.join('\n'),{done:cleared,total:doneJobs.length});
  else BuffloProgress.done('clear',bpL('Clear completed · Done','완료 항목 지우기 · 완료'),'',
    {done:cleared,total:doneJobs.length});
  tick(); };
function fmtEta(j,t){ if(j.status!=='downloading'||!j.speed_kbps||!j.total||j.mode==='video') return '';
  const sec=(j.total-j.done_bytes)/1024/j.speed_kbps;
  return ' · '+t.left+' '+(sec>3600?(sec/3600).toFixed(1)+'h':sec>60?Math.ceil(sec/60)+'m':Math.ceil(sec)+'s'); }
function persistQueue(jobs){
  const slim=jobs.map(j=>({url:j.url,dir:j.dir,filename:j.mode==='file'?j.filename:'',
    mode:j.mode,engine:j.engine,speedLimitKbps:j.speed_limit_kbps,connections:j.connections,
    retries:j.retries,format:j.format,subtitles:j.subtitles,playlist:j.playlist,
    status:j.status,total:j.mode==='file'?j.total:0,createdAt:j.created_at,
    scheduledAt:j.scheduled_at||0,etag:j.etag||'',lastModified:j.last_modified||''}));
  const text=JSON.stringify(slim);
  if(text!==lastSaved){ lastSaved=text; localStorage.setItem('bdm-queue',text); }
}
async function verifySha(j,el,manual){ const t=T[lang];
  const expected=shaByKey[j.path];
  if(!expected){ el.textContent=t.shaNone;
    if(manual) BuffloProgress.error('sha',bpL('Verify SHA-256 · Failed','SHA-256 검증 · 실패'),t.shaNone);
    return; }
  if(manual) BuffloProgress.start('sha',bpL('Verifying SHA-256','SHA-256 검증 중'),j.filename,
    {countText:fmtSize(j.done_bytes)});
  try{ const hash=await invoke('sha256_file',{path:j.path});
    el.textContent=(hash===expected?t.shaOk:t.shaBad)+' · '+hash.slice(0,16)+'…';
    if(manual){ if(hash===expected) BuffloProgress.done('sha',bpL('Verify SHA-256 · Done','SHA-256 검증 · 완료'),el.textContent);
      else BuffloProgress.error('sha',bpL('Verify SHA-256 · Failed','SHA-256 검증 · 실패'),el.textContent); }
  }catch(e){ el.textContent=String(e);
    if(manual) BuffloProgress.error('sha',bpL('Verify SHA-256 · Failed','SHA-256 검증 · 실패'),String(e)); } }
const speedHist={}, prevStatus={};
async function tick(){ const t=T[lang];
  const jobs=await invoke('list_downloads').catch(()=>[]);
  const justDone=[], justFailed=[];
  for(const j of jobs){
    if(prevStatus[j.id]&&prevStatus[j.id]!=='done'&&j.status==='done'){
      justDone.push(j);
      if(settings.notifyDone) invoke('notify_done',{title:j.filename}).catch(()=>{});
    }
    if(prevStatus[j.id]&&prevStatus[j.id]!=='error'&&j.status==='error') justFailed.push(j);
    prevStatus[j.id]=j.status;
    if(j.status==='downloading'){ (speedHist[j.id]=speedHist[j.id]||[]).push(j.speed_kbps||0);
      if(speedHist[j.id].length>60) speedHist[j.id].shift(); }
  }
  // 공통 규격: 완료/실패 알림 + 진행 중이면 전체 상태창(실제 바이트 기준 %,
  // 전체 크기를 모르는 작업이 섞이면 가짜 % 없이 indeterminate+개수)
  if(justFailed.length) BuffloProgress.error('downloads',
    bpL('Download failed','다운로드 실패'),
    justFailed.map(j=>j.filename+(j.error?' · '+j.error:'')).join('\n')
      +(justDone.length?'\n'+bpL('Done: ','완료: ')+justDone.map(j=>j.filename).join(', '):''));
  else if(justDone.length) BuffloProgress.done('downloads',
    bpL('Download complete','다운로드 완료'),
    justDone.map(j=>j.filename+' · '+j.path).join('\n'),
    {done:justDone.length,total:justDone.length});
  else {
    const active=jobs.filter(j=>j.status==='downloading'||j.status==='queued');
    if(active.length){
      const known=active.every(j=>j.mode!=='video'&&j.total>0);
      const cur=active.find(j=>j.status==='downloading')||active[0];
      BuffloProgress.update('downloads',bpL('Downloading','다운로드 중'),
        cur.filename+(active.length>1?' · +'+(active.length-1):''),
        known?{done:active.reduce((a,j)=>a+j.done_bytes,0),
               total:active.reduce((a,j)=>a+j.total,0),
               countText:fmtSize(active.reduce((a,j)=>a+j.done_bytes,0))+' / '
                 +fmtSize(active.reduce((a,j)=>a+j.total,0))+' · '+active.length}
             :{countText:active.length+' '+bpL('active','진행 중')
                 +' · '+fmtSize(active.reduce((a,j)=>a+(j.done_bytes||0),0))});
    }
  }
  const totalKbps=jobs.filter(j=>j.status==='downloading').reduce((a,j)=>a+(j.speed_kbps||0),0);
  $('listTitle').textContent=t.list+(totalKbps?' · '+t.totalSpeed+' '
    +(totalKbps>1024?(totalKbps/1024).toFixed(1)+' MB/s':totalKbps.toFixed(0)+' KB/s'):'');
  persistQueue(jobs);
  const q=($('search').value||'').toLowerCase(), f=$('filter').value;
  const shown=jobs.filter(j=>{
    if(q&&!(j.filename+' '+j.url+' '+j.path).toLowerCase().includes(q)) return false;
    if(f==='all') return true;
    if(f==='active') return j.status==='downloading'||j.status==='queued';
    if(f==='done'||f==='error'||f==='scheduled') return j.status===f;
    return categoryOf(j)===f;
  });
  $('empty').hidden=jobs.length>0; const list=$('list'); list.innerHTML='';
  for(const j of shown.slice().reverse()){ const d=document.createElement('section'); d.className='card';
    const head=document.createElement('div'); head.className='row';
    const b=document.createElement('b'); b.style.flex='1'; b.style.wordBreak='break-all'; b.textContent=j.filename;
    const st=document.createElement('span'); st.className='muted';
    st.textContent=(t.st[j.status]||j.status)+' · '+j.engine;
    head.append(b,st);
    const pct=j.total?Math.min(100,j.done_bytes/j.total*100):(j.status==='done'?100:null);
    const bar=document.createElement('div'); bar.className='bar'; bar.style.marginTop='8px';
    bar.innerHTML=pct==null
      ?'<i class="indet"></i>'
      :'<i style="width:'+pct+'%"></i>';
    const meta=document.createElement('div'); meta.className='muted'; meta.style.marginTop='6px';
    meta.textContent=(j.mode==='video'&&j.total===100
        ?pct.toFixed(0)+'%'
        :fmtSize(j.done_bytes)+(j.total?' / '+fmtSize(j.total)+' ('+pct.toFixed(0)+'%)':''))
      +(j.speed_kbps?' · '+(j.speed_kbps>1024?(j.speed_kbps/1024).toFixed(1)+' MB/s':j.speed_kbps.toFixed(0)+' KB/s'):'')
      +fmtEta(j,t)+(j.status==='scheduled'&&j.scheduled_at
        ?' · ⏰ '+new Date(j.scheduled_at*1000).toLocaleString():'')
      +' · '+j.path+(j.error?' · '+j.error:'');
    const hist=speedHist[j.id]||[];
    if(hist.length>1){ const cv=document.createElement('canvas');
      cv.width=160; cv.height=28; cv.style.display='block'; cv.style.marginTop='4px';
      const cx=cv.getContext('2d'); const max=Math.max(...hist,1);
      cx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#b07d3c'; cx.lineWidth=2; cx.beginPath();
      hist.forEach((v,i)=>{ const x=i/(hist.length-1)*158+1, y=26-(v/max)*24;
        i?cx.lineTo(x,y):cx.moveTo(x,y); });
      cx.stroke(); meta.appendChild(cv); }
    const shaLine=document.createElement('div'); shaLine.className='muted';
    if(shaByKey[j.path]&&j.status==='done') verifySha(j,shaLine);
    const row=document.createElement('div'); row.className='row'; row.style.marginTop='8px';
    const mk=(label,fn)=>{const btn=document.createElement('button');btn.className='ghost';
      btn.textContent=label;btn.onclick=fn;row.appendChild(btn);};
    if(j.status==='downloading'||j.status==='queued'||j.status==='scheduled')
      mk(t.pause,async()=>{ try{ await invoke('pause_download',{id:j.id}); }
        catch(e){ $('msg').textContent=String(e);
          BuffloProgress.error('job',bpL('Pause · Failed','일시정지 · 실패'),j.filename+'\n'+String(e)); } tick(); });
    if(j.status==='paused'||j.status==='error')
      mk(t.resume,async()=>{ try{ await invoke('resume_download',{id:j.id,force:false}); }
        catch(e){ if(String(e).startsWith('CHANGED:')&&confirm(t.changed)){
            await invoke('resume_download',{id:j.id,force:true}).catch(err=>{$('msg').textContent=String(err);});
          } else $('msg').textContent=String(e); } tick(); });
    mk(t.openFolder,()=>invoke('open_path',{path:j.dir}));   // folder only, never the file
    mk(t.copyPath,async()=>{ try{ await navigator.clipboard.writeText(j.path);
      $('msg').textContent=t.copied+' '+j.path; }catch(e){} });
    if(j.status==='done'&&j.mode==='file') mk(t.verify,()=>verifySha(j,shaLine,true));
    mk(t.remove,async()=>{ if(confirm(t.confirmRemove)){
      try{ await invoke('remove_download',{id:j.id,deleteFile:false}); }
      catch(e){ $('msg').textContent=String(e);
        BuffloProgress.error('job',bpL('Remove · Failed','제거 · 실패'),j.filename+'\n'+String(e)); } tick(); } });
    if(j.status!=='downloading') mk(t.deleteFile,async()=>{
      if(confirm(t.confirmDelete(j.filename,fmtSize(j.done_bytes)))){
        BuffloProgress.start('deleteFile',bpL('Deleting file','파일 삭제 중'),j.filename,
          {countText:fmtSize(j.done_bytes)});
        try{ await invoke('remove_download',{id:j.id,deleteFile:true});
          BuffloProgress.done('deleteFile',bpL('Delete file · Done','파일 삭제 · 완료'),j.filename);
        }catch(e){ $('msg').textContent=String(e);
          BuffloProgress.error('deleteFile',bpL('Delete file · Failed','파일 삭제 · 실패'),String(e)); }
        tick(); } });
    d.append(head,bar,meta,shaLine,row); list.appendChild(d); } }
(async()=>{
  if(!$('dir').value) $('dir').value=await invoke('default_dir').catch(()=>'');
  // Restore remembered queue as paused/done/error — nothing auto-starts.
  const remembered=load('bdm-queue',[]);
  if(remembered.length) BuffloProgress.start('restore',
    bpL('Restoring queue','대기열 복원 중'),'',{done:0,total:remembered.length});
  let restored=0; const restoreErrors=[];
  for(const j of remembered){
    BuffloProgress.update('restore',bpL('Restoring queue','대기열 복원 중'),
      j.filename||j.url,{done:restored,total:remembered.length});
    try{ await invoke('restore_job',{url:j.url,dir:j.dir,filename:j.filename||'',mode:j.mode||'file',
      engine:j.engine||'auto',speedLimitKbps:j.speedLimitKbps||0,connections:j.connections||8,
      retries:j.retries==null?3:j.retries,format:j.format||'best',
      subtitles:!!j.subtitles,playlist:!!j.playlist,status:j.status||'paused',
      total:j.total||0,createdAt:j.createdAt||0,scheduledAt:j.scheduledAt||0,
      etag:j.etag||'',lastModified:j.lastModified||''}); restored++; }
    catch(e){ restoreErrors.push(String(e)); }
  }
  if(remembered.length){
    if(restoreErrors.length) BuffloProgress.error('restore',
      bpL('Restore queue · Failed','대기열 복원 · 실패'),restoreErrors.join('\n'),
      {done:restored,total:remembered.length});
    else BuffloProgress.done('restore',bpL('Queue restored','대기열 복원 완료'),'',
      {done:restored,total:remembered.length});
  }
  applyLang(); tick(); setInterval(tick,1000);
})();
