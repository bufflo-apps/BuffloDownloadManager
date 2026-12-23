/* Bufflo common progress status card (2026-12-23 common spec).
   Bottom-right, non-blocking: task name, current item, % + bar and
   done/total when known; indeterminate bar + count when not (no fake %).
   Done shows a completion notice with a close button, failure an error
   notice that stays until closed. Existing design/menus unchanged. */
(function () {
  'use strict';
  if (window.BuffloProgress) return;
  var state = { key: null, phase: 'idle', finishedAt: 0 };
  var els = null, hideTimer = null;

  function ensure() {
    if (els) return els;
    var style = document.createElement('style');
    style.textContent =
      '#bufflo-progress{position:fixed;right:16px;bottom:44px;z-index:9999;width:min(360px,92vw);' +
      'background:var(--panel2,var(--panel,#fffaf0));color:var(--text,var(--fg,#43301f));' +
      'border:1px solid var(--line,var(--border,#d8c3a5));border-radius:14px;padding:12px 14px;' +
      'box-shadow:0 10px 30px rgba(67,48,31,.28);font:13px system-ui,sans-serif}' +
      '#bufflo-progress[hidden]{display:none}' +
      '#bufflo-progress .bp-head{display:flex;align-items:center;gap:8px;font-weight:700}' +
      '#bufflo-progress .bp-title{flex:1;min-width:0;overflow-wrap:anywhere}' +
      '#bufflo-progress .bp-close{flex:none;border:1px solid var(--line,var(--border,#d8c3a5));' +
      'background:var(--panel,#fffaf0);color:inherit;border-radius:8px;width:26px;height:26px;cursor:pointer;font:inherit;line-height:1}' +
      '#bufflo-progress .bp-current{margin-top:5px;font-size:12px;opacity:.82;overflow-wrap:anywhere;white-space:pre-wrap}' +
      '#bufflo-progress .bp-track{margin-top:9px;height:10px;border-radius:999px;overflow:hidden;' +
      'background:var(--sel,rgba(183,121,60,.22))}' +
      '#bufflo-progress .bp-fill{height:100%;width:0;border-radius:999px;background:var(--accent,#b7793c);transition:width .25s}' +
      '#bufflo-progress .bp-fill.bp-indet{width:38%;animation:bp-slide 1.15s ease-in-out infinite alternate}' +
      '#bufflo-progress.bp-error .bp-fill{background:var(--danger,#c0392b)}' +
      '#bufflo-progress .bp-meta{margin-top:6px;font-size:12px;opacity:.85;display:flex;gap:10px;flex-wrap:wrap}' +
      '@keyframes bp-slide{from{margin-left:0}to{margin-left:62%}}' +
      '@media (prefers-reduced-motion:reduce){#bufflo-progress .bp-fill.bp-indet{animation:none}}';
    document.head.appendChild(style);
    var box = document.createElement('div');
    box.id = 'bufflo-progress'; box.hidden = true;
    box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
    box.innerHTML =
      '<div class="bp-head"><span class="bp-icon"></span><span class="bp-title"></span>' +
      '<button type="button" class="bp-close" aria-label="Close">✕</button></div>' +
      '<div class="bp-current"></div>' +
      '<div class="bp-track"><div class="bp-fill"></div></div>' +
      '<div class="bp-meta"></div>';
    document.body.appendChild(box);
    els = {
      box: box, icon: box.querySelector('.bp-icon'), title: box.querySelector('.bp-title'),
      current: box.querySelector('.bp-current'), fill: box.querySelector('.bp-fill'),
      meta: box.querySelector('.bp-meta'), close: box.querySelector('.bp-close')
    };
    els.close.onclick = function () { hide(); };
    return els;
  }
  function hide() {
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    if (els) els.box.hidden = true;
    state = { key: null, phase: 'idle', finishedAt: 0 };
  }
  function render(phase, title, current, opts) {
    opts = opts || {};
    var e = ensure();
    if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
    e.box.hidden = false;
    e.box.className = phase === 'error' ? 'bp-error' : '';
    e.icon.textContent = phase === 'done' ? '✅' : phase === 'error' ? '❌' : '⏳';
    e.title.textContent = title || '';
    e.current.textContent = current || '';
    e.current.style.display = current ? '' : 'none';
    e.close.style.display = phase === 'running' ? 'none' : '';
    var total = Number(opts.total), done = Number(opts.done);
    var known = isFinite(total) && total > 0 && opts.done != null && isFinite(done);
    var parts = [];
    if (phase === 'done' && !known && opts.total == null) {
      e.fill.className = 'bp-fill'; e.fill.style.width = '100%'; e.fill.style.marginLeft = '';
      if (opts.countText) parts.push(opts.countText);
    } else if (known) {
      var pct = Math.max(0, Math.min(100, done / total * 100));
      e.fill.className = 'bp-fill'; e.fill.style.width = pct + '%'; e.fill.style.marginLeft = '';
      parts.push((Math.round(pct * 10) / 10) + '%');
      parts.push(opts.countText || (done + ' / ' + total + (opts.unit ? ' ' + opts.unit : '')));
    } else {
      e.fill.className = 'bp-fill bp-indet'; e.fill.style.width = ''; e.fill.style.marginLeft = '';
      if (opts.countText) parts.push(opts.countText);
      else if (opts.done != null && isFinite(done)) parts.push(String(done) + (opts.unit ? ' ' + opts.unit : ''));
    }
    if (opts.meta) parts.push(opts.meta);
    e.meta.textContent = parts.join(' · ');
    e.meta.style.display = parts.length ? '' : 'none';
  }
  function start(key, title, current, opts) {
    state = { key: key, phase: 'running', finishedAt: 0 };
    render('running', title, current, opts);
  }
  function update(key, title, current, opts) {
    if (state.phase === 'running' && state.key !== key) return; // another task owns the card
    if ((state.phase === 'done' || state.phase === 'error') && state.key !== key &&
        Date.now() - state.finishedAt < 4000) return; // let the notice be read first
    state = { key: key, phase: 'running', finishedAt: 0 };
    render('running', title, current, opts);
  }
  function finish(phase, key, title, current, opts) {
    state = { key: key, phase: phase, finishedAt: Date.now() };
    render(phase, title, current, opts);
    if (phase === 'done') hideTimer = setTimeout(hide, 12000);
  }
  window.BuffloProgress = {
    start: start, update: update, hide: hide,
    done: function (key, title, current, opts) { finish('done', key, title, current, opts); },
    error: function (key, title, current, opts) { finish('error', key, title, current, opts); }
  };
})();
