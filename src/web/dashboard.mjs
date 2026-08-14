export function renderDashboardHtml(app) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${app.name} · Dashboard</title>
<style>
  :root {
    --bg: #0d1117; --panel: #161b22; --panel2: #1c2129; --border: #30363d;
    --text: #e6edf3; --muted: #8b949e; --accent: #58a6ff; --cyan: #39c5cf;
    --green: #3fb950; --yellow: #d29922; --red: #f85149; --purple: #bc8cff;
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0; background: var(--bg); color: var(--text);
    font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    display: flex; flex-direction: column;
  }
  a { color: var(--accent); text-decoration: none; }
  header {
    padding: 12px 20px; border-bottom: 1px solid var(--border);
    background: var(--panel); display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
  }
  header h1 { font-size: 16px; margin: 0; font-weight: 700; letter-spacing: .3px; }
  header h1 span { color: var(--cyan); }
  header .ver { color: var(--muted); font-size: 12px; }
  header .root { color: var(--muted); font-size: 12px; font-family: ui-monospace, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 400px; }
  .spacer { flex: 1; }
  button {
    background: var(--panel2); color: var(--text); border: 1px solid var(--border);
    border-radius: 6px; padding: 5px 12px; cursor: pointer; font-size: 13px;
  }
  button:hover { border-color: var(--accent); color: var(--accent); }
  button.primary { background: #1f6feb; border-color: #1f6feb; color: #fff; }
  button.primary:hover { background: #388bfd; }
  button.ghost { background: transparent; }
  .summary { display: flex; gap: 8px; padding: 10px 20px; flex-wrap: wrap; border-bottom: 1px solid var(--border); }
  .chip {
    background: var(--panel); border: 1px solid var(--border); border-radius: 999px;
    padding: 3px 11px; font-size: 12px; color: var(--muted);
  }
  .chip b { color: var(--text); font-weight: 600; }
  .chip .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
  .dot.green { background: var(--green); } .dot.yellow { background: var(--yellow); }
  .toolbar { padding: 10px 20px 0; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
  .toolbar input[type=text] {
    flex: 1; min-width: 160px; background: var(--panel); border: 1px solid var(--border); border-radius: 6px;
    color: var(--text); padding: 7px 12px; font-size: 13px; outline: none;
  }
  .toolbar input[type=text]:focus { border-color: var(--accent); }
  .toolbar select {
    background: var(--panel); color: var(--text); border: 1px solid var(--border);
    border-radius: 6px; padding: 7px 8px; font-size: 13px; outline: none; cursor: pointer;
  }
  .actions { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; padding: 8px 20px 10px; }
  .actions .lbl { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 1px; margin-right: 2px; }
  .actions .sep { width: 1px; height: 22px; background: var(--border); margin: 0 6px; }
  .actions button.ghost { color: var(--muted); }
  [hidden] { display: none !important; }
  .help-overlay {
    position: fixed; inset: 0; background: rgba(1,4,9,.72); z-index: 20;
    display: flex; align-items: center; justify-content: center; padding: 20px;
  }
  .help-panel {
    background: var(--panel); border: 1px solid var(--border); border-radius: 10px;
    padding: 22px 26px; max-width: 560px; width: 100%; max-height: 90%; overflow: auto;
    box-shadow: 0 12px 40px rgba(0,0,0,.5);
  }
  .help-panel h3 { margin: 0 0 12px; font-size: 15px; }
  .help-panel .g { margin: 10px 0 4px; color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 1px; }
  .help-panel .row { display: flex; justify-content: space-between; gap: 20px; padding: 3px 0; font-size: 13px; border-bottom: 1px dashed var(--border); }
  .help-panel .row kbd { background: var(--panel2); border: 1px solid var(--border); border-radius: 4px; padding: 0 6px; font-size: 11px; color: var(--text); }
  .help-panel .close { margin-top: 14px; color: var(--muted); font-size: 12px; text-align: center; }
  main { flex: 1; display: flex; gap: 16px; padding: 14px 20px; align-items: flex-start; overflow: auto; }
  #list { flex: 0 0 430px; display: flex; flex-direction: column; gap: 6px; }
  .card {
    background: var(--panel); border: 1px solid var(--border); border-radius: 8px;
    padding: 9px 12px; cursor: pointer; display: flex; gap: 10px; align-items: flex-start;
    transition: border-color .12s;
  }
  .card:hover { border-color: var(--accent); }
  .card.selected { border-color: var(--accent); background: var(--panel2); box-shadow: inset 2px 0 0 var(--accent); }
  .card .icon { font-size: 15px; line-height: 1.4; width: 14px; text-align: center; }
  .card .icon.ok { color: var(--green); }
  .card .icon.missing { color: var(--yellow); }
  .card .body { flex: 1; min-width: 0; }
  .card .name { font-weight: 600; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .card .folder { color: var(--muted); font-size: 11px; font-family: ui-monospace, Consolas, monospace; margin-top: 1px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .card .meta { display: flex; gap: 6px; margin-top: 7px; flex-wrap: wrap; align-items: center; }
  .badge { font-size: 11px; padding: 0 7px; border-radius: 4px; border: 1px solid var(--border); color: var(--muted); }
  .badge.builder { color: var(--purple); border-color: #3b2a5a; background: #241d3a; }
  .badge.pkg { color: var(--cyan); border-color: #14403f; background: #102c2f; }
  .badge.port { color: var(--muted); border-color: #2a3542; background: #111820; }
  .flags { display: inline-flex; gap: 3px; }
  .sl {
    font-size: 10px; font-weight: 700; width: 17px; height: 17px; display: inline-flex;
    align-items: center; justify-content: center; border-radius: 4px; color: var(--muted);
    background: var(--panel2); border: 1px solid var(--border);
  }
  .sl.on { color: var(--green); border-color: #1b4527; background: #12281a; }
  .card .run { font-size: 12px; padding: 2px 9px; align-self: center; }
  #detail { flex: 1; background: var(--panel); border: 1px solid var(--border); border-radius: 8px; padding: 16px 18px; min-height: 320px; }
  #detail .empty { color: var(--muted); text-align: center; margin-top: 110px; }
  .d-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .d-head h2 { margin: 0; font-size: 18px; }
  .d-head .folder { color: var(--muted); font-size: 12px; font-family: ui-monospace, Consolas, monospace; }
  .score-row { display: flex; align-items: center; gap: 22px; margin: 16px 0 8px; flex-wrap: wrap; }
  .gauge { display: flex; align-items: center; gap: 14px; }
  .gauge .num { font-size: 40px; font-weight: 800; line-height: 1; }
  .gauge .grade { font-size: 22px; font-weight: 800; }
  .bar { width: 240px; height: 10px; background: var(--panel2); border-radius: 6px; overflow: hidden; border: 1px solid var(--border); }
  .bar > div { height: 100%; }
  .sev { display: flex; gap: 8px; flex-wrap: wrap; }
  .sev .b { font-size: 12px; padding: 2px 10px; border-radius: 999px; background: var(--panel2); border: 1px solid var(--border); }
  .sev .b.critical { color: var(--red); border-color: #5a1f1e; }
  .sev .b.high { color: #ff7b72; border-color: #5a2a26; }
  .sev .b.medium { color: var(--yellow); border-color: #4a3a14; }
  .sev .b.low, .sev .b.info { color: var(--muted); }
  .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin: 12px 0; }
  .metric { background: var(--panel2); border: 1px solid var(--border); border-radius: 6px; padding: 7px 10px; }
  .metric .k { font-size: 11px; color: var(--muted); }
  .metric .v { font-size: 16px; font-weight: 700; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; align-items: center; }
  .actions button.run { background: #0d2333; border-color: #1f3d5a; color: var(--accent); }
  .actions button.run:hover { background: #122f44; border-color: var(--accent); }
  .actions .group { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 1px; margin-right: 2px; }
  .scripts { border-top: 1px solid var(--border); margin-top: 12px; padding-top: 10px; }
  .scripts h3, .findings h3 { margin: 0 0 8px; font-size: 13px; color: var(--muted); }
  .script { display: flex; gap: 12px; padding: 4px 0; border-bottom: 1px dashed var(--border); font-size: 12px; }
  .script .sn { color: var(--cyan); font-family: ui-monospace, Consolas, monospace; min-width: 110px; }
  .script .sc { color: var(--muted); font-family: ui-monospace, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .findings { border-top: 1px solid var(--border); margin-top: 12px; padding-top: 10px; }
  .finding { border-left: 3px solid var(--border); padding: 7px 12px; margin-bottom: 8px; background: var(--panel2); border-radius: 0 6px 6px 0; }
  .finding .top { display: flex; gap: 8px; align-items: center; }
  .finding .sev { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; padding: 1px 7px; border-radius: 4px; }
  .finding .msg { flex: 1; }
  .finding .loc { font-size: 11px; color: var(--muted); font-family: ui-monospace, Consolas, monospace; }
  .finding .sug { margin-top: 4px; font-size: 12px; color: var(--muted); }
  .sev.critical, .sev.high, .sev.medium { background: rgba(248,81,73,.12); }
  .sev.low, .sev.info { background: rgba(88,166,255,.1); }
  footer {
    padding: 8px 20px; border-top: 1px solid var(--border); background: var(--panel);
    color: var(--muted); font-size: 12px; display: flex; gap: 18px; flex-wrap: wrap;
  }
  footer kbd {
    background: var(--panel2); border: 1px solid var(--border); border-radius: 4px;
    padding: 0 6px; font-size: 11px; color: var(--text);
  }
  #toast {
    position: fixed; right: 20px; bottom: 44px; background: var(--panel2); border: 1px solid var(--border);
    padding: 10px 16px; border-radius: 8px; font-size: 13px; opacity: 0; transition: opacity .2s; pointer-events: none; z-index: 10;
  }
  #toast.show { opacity: 1; }
  .loading { color: var(--muted); font-size: 13px; }
  .err { color: var(--red); font-size: 13px; }
  @media (max-width: 880px) { main { flex-direction: column; } #list { flex-basis: auto; width: 100%; } }
</style>
</head>
<body>
<header>
  <h1><span>nps</span> Dashboard</h1>
  <span class="ver">v${app.version}</span>
  <span class="root" id="rootDir"></span>
  <div class="spacer"></div>
</header>

<div class="summary" id="summary"></div>

<div class="toolbar">
  <input id="filter" type="text" placeholder="Filter projects by name or folder… ( / )" autocomplete="off" />
  <select id="sort">
    <option value="name">Sort: Name</option>
    <option value="status">Sort: Status</option>
    <option value="builder">Sort: Builder</option>
  </select>
</div>

<div class="actions">
  <span class="lbl">Project</span>
  <button id="explorerBtn" title="Open project folder (E)">Explorer</button>
  <button id="terminalBtn" title="Open terminal in project (T)">Terminal</button>
  <button id="killBtn" title="Kill process on project port (K)">Kill port</button>
  <span class="sep"></span>
  <span class="lbl">Settings</span>
  <button id="memoryBtn" title="Set Node memory (M)">Memory</button>
  <button id="sslBtn" title="Set default SSL expiry (G)">SSL</button>
  <span class="sep"></span>
  <button id="refreshBtn" class="ghost">Refresh</button>
  <button id="rescanBtn">Rescan</button>
</div>

<main>
  <div id="list"></div>
  <div id="detail"><div class="empty">Select a project to see its analytics</div></div>
</main>

<footer>
  <span><kbd>↑</kbd><kbd>↓</kbd> select</span>
  <span><kbd>Enter</kbd> open</span>
  <span><kbd>/</kbd> search</span>
  <span><kbd>R</kbd> rescan</span>
  <span><kbd>?</kbd> help</span>
  <span id="navStatus"></span>
</footer>

<div id="help" class="help-overlay" hidden>
  <div class="help-panel">
    <h3>Dashboard shortcuts</h3>
    <div class="g">Navigation</div>
    <div class="row"><span>Move selection</span><span><kbd>↑</kbd> <kbd>↓</kbd></span></div>
    <div class="row"><span>Open / analyze project</span><span><kbd>Enter</kbd></span></div>
    <div class="row"><span>Search projects</span><span><kbd>/</kbd></span></div>
    <div class="row"><span>Rescan directory</span><span><kbd>R</kbd></span></div>
    <div class="row"><span>Clear selection / close</span><span><kbd>Esc</kbd></span></div>
    <div class="g">Project actions</div>
    <div class="row"><span>Kill process on project port</span><span><kbd>K</kbd></span></div>
    <div class="row"><span>Open terminal in project</span><span><kbd>T</kbd></span></div>
    <div class="row"><span>Open project folder</span><span><kbd>E</kbd></span></div>
    <div class="row"><span>Run scripts (dev / start / build / test / lint / install / ssl…)</span><span>detail panel buttons</span></div>
    <div class="g">Settings</div>
    <div class="row"><span>Set Node memory (GB)</span><span><kbd>M</kbd></span></div>
    <div class="row"><span>Set default SSL expiry</span><span><kbd>G</kbd></span></div>
    <div class="close">Press <kbd>?</kbd> or <kbd>Esc</kbd> to close</div>
  </div>
</div>

<div id="toast"></div>

<script>
(function () {
  var state = { projects: [], summary: null, settings: null, filter: '', sort: 'name', selectedIdx: -1, selectedDir: null, analyzing: false, _deb: null, loaded: false };

  var el = function (id) { return document.getElementById(id); };

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg) {
    var t = el('toast');
    t.textContent = msg;
    t.className = 'show';
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.className = ''; }, 2400);
  }

  function post(path, body) {
    return fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.json(); });
  }

  function gradeColor(grade) {
    if (grade === 'A') return '#3fb950';
    if (grade === 'B') return '#56d364';
    if (grade === 'C') return '#d29922';
    if (grade === 'D') return '#db6d28';
    return '#f85149';
  }

  function severityClass(s) { return 'sev ' + String(s || 'low').toLowerCase(); }

  function filtered() {
    var q = state.filter.toLowerCase();
    var list = state.projects.filter(function (p) {
      if (!q) return true;
      return p.name.toLowerCase().indexOf(q) !== -1 ||
        p.relDir.toLowerCase().indexOf(q) !== -1 ||
        p.folderName.toLowerCase().indexOf(q) !== -1;
    });
    list.sort(function (a, b) {
      if (state.sort === 'status') {
        if (a.installStatus !== b.installStatus) return a.installStatus === 'installed' ? -1 : 1;
        return a.name.localeCompare(b.name);
      }
      if (state.sort === 'builder') {
        var d = (a.builder || '').localeCompare(b.builder || '');
        if (d !== 0) return d;
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  function scriptLetters(p) {
    var map = [['dev', 'D'], ['start', 'S'], ['build', 'B'], ['test', 'T'], ['lint', 'L'], ['ci', 'C']];
    var out = [];
    map.forEach(function (m) {
      out.push('<span class="sl' + (p.flags[m[0]] ? ' on' : '') + '" title="' + m[0] + '">' + m[1] + '</span>');
    });
    return '<span class="flags">' + out.join('') + '</span>';
  }

  function defaultRun(p) {
    if (p.flags.dev) return 'dev';
    if (p.flags.start) return 'start';
    if (p.flags.build) return 'build';
    return null;
  }

  function renderSummary() {
    var s = state.summary;
    if (!s) { el('summary').innerHTML = ''; return; }
    el('summary').innerHTML =
      '<span class="chip"><b>' + s.total + '</b> projects</span>' +
      '<span class="chip"><span class="dot green"></span><b>' + s.installed + '</b> installed</span>' +
      '<span class="chip"><span class="dot yellow"></span><b>' + s.missing + '</b> missing deps</span>' +
      '<span class="chip"><b>' + s.totalDeps + '</b> total deps</span>' +
      Object.keys(s.builders).sort().map(function (b) { return '<span class="chip">' + esc(b) + ': <b>' + s.builders[b] + '</b></span>'; }).join('') +
      Object.keys(s.pkgMgrs).sort().map(function (m) { return '<span class="chip">' + esc(m) + ': <b>' + s.pkgMgrs[m] + '</b></span>'; }).join('');
  }

  function renderList() {
    var box = el('list');
    var list = filtered();
    var q = state.filter.toLowerCase();

    if (list.length === 0) {
      box.innerHTML = '<div class="empty">' + (q ? 'No projects match <b>' + esc(q) + '</b>' : 'No projects found') + '</div>';
      el('navStatus').textContent = state.projects.length ? '0 shown' : '';
      return;
    }

    if (state.selectedIdx > list.length - 1) state.selectedIdx = list.length - 1;

    box.innerHTML = list.map(function (p, i) {
      var run = defaultRun(p);
      var sel = i === state.selectedIdx;
      return '<div class="card' + (sel ? ' selected' : '') + '" data-idx="' + i + '" data-dir="' + esc(p.dir) + '">' +
        '<span class="icon ' + (p.installStatus === 'installed' ? 'ok' : 'missing') + '">' + (p.installStatus === 'installed' ? '✓' : '○') + '</span>' +
        '<div class="body">' +
          '<div class="name">' + esc(p.name) +
            '<span class="badge builder">' + esc(p.builder) + '</span>' +
            '<span class="badge pkg">' + esc(p.pkgMgr) + '</span>' +
          '</div>' +
          '<div class="folder">' + esc(p.relDir) + ' · v' + esc(p.version) + '</div>' +
          '<div class="meta">' + scriptLetters(p) + '<span class="badge port">:' + esc(String(p.port)) + '</span></div>' +
        '</div>' +
        (run ? '<button class="run primary" data-dir="' + esc(p.dir) + '" data-script="' + run + '">▶ ' + run + '</button>' : '') +
        '</div>';
    }).join('');

    el('navStatus').textContent = list.length + ' of ' + state.projects.length + ' projects';

    box.querySelectorAll('.card').forEach(function (card) {
      card.addEventListener('click', function () {
        state.selectedIdx = parseInt(card.getAttribute('data-idx'), 10);
        renderList();
        selectProject(card.getAttribute('data-dir'), true);
      });
    });
    box.querySelectorAll('.run').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        runScript(btn.getAttribute('data-dir'), btn.getAttribute('data-script'));
      });
    });

    var selected = box.querySelector('.card.selected');
    if (selected && selected.scrollIntoView) {
      try { selected.scrollIntoView({ block: 'nearest' }); } catch (e) {}
    }
  }

  function loadProjects(silent) {
    fetch('/api/projects').then(function (r) { return r.json(); }).then(function (data) {
      if (!data.ok) return;
      var firstRun = !state.loaded;
      state.projects = data.projects;
      state.summary = data.summary;
      state.loaded = true;
      el('rootDir').textContent = data.rootDir;
      renderSummary();
      renderList();
      if (firstRun && state.projects.length > 0 && state.selectedIdx === -1) {
        state.selectedIdx = 0;
        renderList();
        selectProject(state.projects[0].dir, true);
      }
    }).catch(function () {
      if (!silent) el('list').innerHTML = '<div class="err">Failed to load projects</div>';
    });
  }

  function selectProject(dir, immediate) {
    state.selectedDir = dir;
    clearTimeout(state._deb);

    var doFetch = function () {
      if (state.selectedDir !== dir) return;
      state.analyzing = true;
      var box = el('detail');
      box.innerHTML = '<div class="loading">Analyzing project…</div>';

      fetch('/api/project?dir=' + encodeURIComponent(dir)).then(function (r) {
        if (r.status === 404) throw new Error('Project not found');
        return r.json();
      }).then(function (data) {
        state.analyzing = false;
        if (state.selectedDir !== dir) return;
        if (!data.ok) { box.innerHTML = '<div class="err">' + esc(data.error || 'Analysis failed') + '</div>'; return; }
        state.detail = data.report;
        renderDetail();
      }).catch(function (err) {
        state.analyzing = false;
        if (state.selectedDir !== dir) return;
        box.innerHTML = '<div class="err">' + esc(err.message) + '</div>';
      });
    };

    if (immediate) doFetch();
    else state._deb = setTimeout(doFetch, 140);
  }

  function scannedProject(p) {
    for (var i = 0; i < state.projects.length; i++) {
      if (state.projects[i].dir === p.dir) return state.projects[i];
    }
    return null;
  }

  function metricsHtml(r, scanned) {
    var m = r.metrics || {};
    var cells = [
      ['Score', r.summary.score + '/100'],
      ['Source files', m.source ? m.source.fileCount : '-'],
      ['Lines', m.source ? m.source.totalLines : '-'],
    ];
    if (scanned) {
      cells.push(['Package manager', scanned.pkgMgr]);
      cells.push(['Lockfile', scanned.hasLock ? 'yes' : 'no']);
      if (scanned.stats) {
        cells.push(['Dependencies', scanned.stats.dependencies]);
        cells.push(['Dev deps', scanned.stats.devDependencies]);
      }
    }
    return cells.map(function (c) {
      return '<div class="metric"><div class="k">' + esc(c[0]) + '</div><div class="v">' + esc(c[1]) + '</div></div>';
    }).join('');
  }

  function actionsHtml(p, scanned) {
    var groups = scanned ? scanned.actions : [];
    if (!groups || groups.length === 0) return '<div class="err">No runnable scripts</div>';
    var last = null;
    var out = [];
    groups.forEach(function (a) {
      if (a.group !== last) {
        last = a.group;
        out.push('<span class="group">' + esc(a.group) + '</span>');
      }
      out.push('<button class="run" data-script="' + esc(a.script) + '">' + esc(a.label) + (a.needsPort ? ' · :' + esc(String(scanned.port)) : '') + '</button>');
    });
    var html = out.join('');
    setTimeout(function () {
      el('detail').querySelectorAll('.actions button.run').forEach(function (btn) {
        btn.addEventListener('click', function () { runScript(p.dir, btn.getAttribute('data-script')); });
      });
    }, 0);
    return '<div class="actions">' + html + '</div>';
  }

  function scriptsHtml(scanned) {
    var scripts = scanned ? scanned.scripts : [];
    if (!scripts || scripts.length === 0) return '';
    return '<div class="scripts"><h3>Scripts</h3>' + scripts.map(function (s) {
      return '<div class="script"><span class="sn">' + esc(s.name) + '</span><span class="sc">' + esc(s.cmd) + '</span></div>';
    }).join('') + '</div>';
  }

  function findingsHtml(r) {
    var list = (r.findings || []).slice(0, 40);
    if (list.length === 0) return '<div class="findings"><h3>Findings — clean</h3></div>';
    return '<div class="findings"><h3>Findings (' + list.length + ' of ' + (r.findings ? r.findings.length : 0) + ')</h3>' +
      list.map(function (f) {
        var loc = f.file ? ' · ' + esc(f.file) + (f.line != null ? ':' + f.line : '') : '';
        return '<div class="finding">' +
          '<div class="top"><span class="' + severityClass(f.severity) + '">' + esc(f.severity) + '</span>' +
          '<span class="msg">' + esc(f.message) + '</span></div>' +
          '<div class="loc">' + esc(f.ruleId) + loc + '</div>' +
          (f.suggestion ? '<div class="sug">→ ' + esc(f.suggestion) + '</div>' : '') +
          '</div>';
      }).join('') + '</div>';
  }

  function renderDetail() {
    var r = state.detail;
    var box = el('detail');
    if (!r) { box.innerHTML = '<div class="empty">Select a project to see its analytics</div>'; return; }

    var p = r.project;
    var scanned = scannedProject(p);
    var score = r.summary.score;
    var grade = r.summary.grade || '-';
    var color = gradeColor(grade);
    var bySev = r.summary.bySeverity || {};
    var sevHtml = ['critical', 'high', 'medium', 'low', 'info'].filter(function (s) { return bySev[s] > 0; })
      .map(function (s) { return '<span class="b ' + s + '">' + bySev[s] + ' ' + s + '</span>'; }).join('');

    box.innerHTML =
      '<div class="d-head"><h2>' + esc(p.name) + '</h2>' +
      '<span class="badge builder">' + esc(scanned ? scanned.builder : '') + '</span>' +
      '<span class="badge pkg">' + esc(scanned ? scanned.pkgMgr : '') + '</span>' +
      '<span class="folder">' + esc(p.relDir) + ' · v' + esc(p.version) + '</span></div>' +
      '<div class="score-row">' +
        '<div class="gauge"><div class="num" style="color:' + color + '">' + score + '</div>' +
        '<div class="grade" style="color:' + color + '">' + esc(grade) + '</div>' +
        '<div class="bar"><div style="width:' + Math.max(0, Math.min(100, score)) + '%;background:' + color + '"></div></div></div>' +
        (sevHtml ? '<div class="sev">' + sevHtml + '</div>' : '') +
      '</div>' +
      '<div class="metrics">' + metricsHtml(r, scanned) + '</div>' +
      actionsHtml(p, scanned) +
      scriptsHtml(scanned) +
      findingsHtml(r);
  }

  function runScript(dir, script) {
    fetch('/api/project/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir: dir, script: script })
    }).then(function (r) { return r.json(); }).then(function (data) {
      toast(data.ok ? 'Launched ' + data.script + ' for ' + data.project : data.error || 'Failed');
      if (!data.ok) return;
      setTimeout(loadProjects, 900);
    }).catch(function (err) { toast(err.message); });
  }

  function rescan() {
    fetch('/api/rescan', { method: 'POST' }).then(function (r) { return r.json(); }).then(function (data) {
      if (!data.ok) return;
      state.projects = data.projects;
      state.summary = data.summary;
      renderSummary();
      renderList();
      toast('Rescanned ' + data.projects.length + ' projects');
    }).catch(function (err) { toast(err.message); });
  }

  function renderSettings() {
    var s = state.settings;
    if (!s) return;
    var m = s.memory;
    el('memoryBtn').textContent = 'Memory · ' + m.current + ' GB';
    el('memoryBtn').title = 'Node memory (M) — current ' + m.current + ' GB (' + m.currentMb + ' MB), ' +
      (m.isCustom ? 'custom' : 'auto') + '. Safe range ' + m.minGb + '–' + m.maxGb + ' GB. Click to change.';
    el('sslBtn').textContent = 'SSL · ' + s.ssl.currentLabel;
    el('sslBtn').title = 'Default SSL expiry (G) — current ' + s.ssl.currentLabel +
      (s.ssl.isCustom ? ' (custom)' : '') + '. Min ' + s.ssl.minDays + ' days. Click to change.';
  }

  function loadSettings() {
    fetch('/api/settings').then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) return;
      state.settings = d;
      renderSettings();
    }).catch(function () {});
  }

  function selectedDir() {
    if (state.selectedDir) return state.selectedDir;
    var list = filtered();
    if (state.selectedIdx >= 0 && list[state.selectedIdx]) return list[state.selectedIdx].dir;
    return null;
  }

  function killPort() {
    var dir = selectedDir();
    if (!dir) return toast('Select a project first');
    post('/api/project/kill-port', { dir: dir }).then(function (d) {
      if (!d.ok) return toast(d.error || 'Kill failed');
      if (d.wasFree) return toast('Port ' + d.port + ' is already free');
      if (d.killed && d.killed.length) return toast('Killed PID ' + d.killed.join(', ') + ' on :' + d.port);
      toast('No process found on port ' + d.port);
    }).catch(function (err) { toast(err.message); });
  }

  function openExplorer() {
    var dir = selectedDir();
    if (!dir) return toast('Select a project first');
    post('/api/project/explorer', { dir: dir }).then(function (d) {
      toast(d.ok ? 'Opened folder' : (d.error || 'Failed'));
    }).catch(function (err) { toast(err.message); });
  }

  function openTerminal() {
    var dir = selectedDir();
    if (!dir) return toast('Select a project first');
    post('/api/project/terminal', { dir: dir }).then(function (d) {
      toast(d.ok ? 'Terminal opened' : (d.error || 'Failed'));
    }).catch(function (err) { toast(err.message); });
  }

  function setMemory() {
    var m = state.settings && state.settings.memory;
    var msg = 'Node memory (GB)\\n' +
      'Device RAM: ' + (m ? m.deviceGb : '?') + ' GB  |  Safe: ' + (m ? m.minGb + '–' + m.maxGb : '?') + ' GB' +
      '  |  Recommended: ' + (m ? m.deviceDefault : '?') + ' GB\\n' +
      'Blank = recommended  |  "d" = device default';
    var value = window.prompt(msg, m ? String(m.current) : '');
    if (value == null) return;

    var trimmed = String(value).trim();
    var lw = trimmed.toLowerCase();
    var payload;
    if (!trimmed) payload = { gb: m ? m.deviceDefault : null };
    else if (lw === 'd' || lw === 'default') payload = { reset: true };
    else payload = { gb: trimmed };

    post('/api/memory', payload).then(function (d) {
      if (!d.ok) return toast(d.error || 'Failed to set memory');
      state.settings = d;
      renderSettings();
      toast('Memory: ' + d.memory.current + ' GB (' + Math.round(d.memory.current * 1024) + ' MB)');
    }).catch(function (err) { toast(err.message); });
  }

  function setSslDefault() {
    var s = state.settings && state.settings.ssl;
    var msg = 'Default SSL certificate expiry\\n' +
      'Min ' + (s ? s.minDays : 7) + ' days  |  units: day, week, month, year\\n' +
      'Default: ' + (s ? s.defaultLabel : '1 year') + '  |  blank = built-in  |  "d" = reset' +
      '  |  e.g. 30 day, 2 week, 1 year';
    var value = window.prompt(msg, s ? s.currentLabel : '');
    if (value == null) return;

    var trimmed = String(value).trim();
    var lw = trimmed.toLowerCase();
    var payload = (!trimmed || lw === 'd' || lw === 'default') ? { reset: true } : { expiry: trimmed };

    post('/api/ssl-default', payload).then(function (d) {
      if (!d.ok) return toast(d.error || 'Failed to set SSL expiry');
      state.settings = d;
      renderSettings();
      toast('SSL default: ' + d.ssl.currentLabel);
    }).catch(function (err) { toast(err.message); });
  }

  function showHelp() { el('help').hidden = false; }
  function hideHelp() { el('help').hidden = true; }

  el('filter').addEventListener('input', function () {
    state.filter = this.value;
    if (state.selectedIdx >= 0 && state.selectedIdx >= filtered().length) state.selectedIdx = -1;
    renderList();
  });
  el('sort').addEventListener('change', function () { state.sort = this.value; renderList(); });
  el('refreshBtn').addEventListener('click', function () { loadProjects(); loadSettings(); toast('Refreshed'); });
  el('rescanBtn').addEventListener('click', rescan);
  el('explorerBtn').addEventListener('click', openExplorer);
  el('terminalBtn').addEventListener('click', openTerminal);
  el('killBtn').addEventListener('click', killPort);
  el('memoryBtn').addEventListener('click', setMemory);
  el('sslBtn').addEventListener('click', setSslDefault);
  el('help').addEventListener('click', function (e) { if (e.target === el('help')) hideHelp(); });

  document.addEventListener('keydown', function (e) {
    var tag = e.target && e.target.tagName;
    var inField = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
    if (inField) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }

    if (!el('help').hidden) {
      if (e.key === 'Escape' || e.key === '?') {
        e.preventDefault();
        hideHelp();
      }
      return;
    }

    var list = filtered();

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (list.length === 0) return;
      var idx = state.selectedIdx;
      if (idx === -1) idx = e.key === 'ArrowDown' ? -1 : 0;
      state.selectedIdx = Math.min(list.length - 1, Math.max(0, idx + (e.key === 'ArrowDown' ? 1 : -1)));
      renderList();
      selectProject(list[state.selectedIdx].dir, false);
    } else if (e.key === 'Enter') {
      if (state.selectedIdx >= 0 && list[state.selectedIdx]) {
        selectProject(list[state.selectedIdx].dir, true);
      }
    } else if (e.key === 'Escape') {
      state.selectedIdx = -1;
      state.selectedDir = null;
      state.detail = null;
      clearTimeout(state._deb);
      renderList();
      el('detail').innerHTML = '<div class="empty">Select a project to see its analytics</div>';
    } else if (e.key === '/') {
      e.preventDefault();
      el('filter').focus();
    } else if (e.key === 'r' || e.key === 'R') {
      rescan();
    } else if (e.key === 'k' || e.key === 'K') {
      killPort();
    } else if (e.key === 't' || e.key === 'T') {
      openTerminal();
    } else if (e.key === 'e' || e.key === 'E') {
      openExplorer();
    } else if (e.key === 'm' || e.key === 'M') {
      setMemory();
    } else if (e.key === 'g' || e.key === 'G') {
      setSslDefault();
    } else if (e.key === '?') {
      e.preventDefault();
      showHelp();
    }
  });

  loadProjects();
  loadSettings();
  setInterval(function () {
    if (state.analyzing) return;
    fetch('/api/projects').then(function (r) { return r.json(); }).then(function (data) {
      if (!data.ok) return;
      state.projects = data.projects;
      state.summary = data.summary;
      renderSummary();
      renderList();
    }).catch(function () {});
    loadSettings();
  }, 5000);
})();
</script>
</body>
</html>`;
}
