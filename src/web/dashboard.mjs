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
  body {
    margin: 0; background: var(--bg); color: var(--text);
    font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  a { color: var(--accent); text-decoration: none; }
  header {
    padding: 14px 20px; border-bottom: 1px solid var(--border);
    background: var(--panel); display: flex; align-items: center; gap: 14px; flex-wrap: wrap;
  }
  header h1 { font-size: 17px; margin: 0; font-weight: 700; letter-spacing: .3px; }
  header h1 span { color: var(--cyan); }
  header .ver { color: var(--muted); font-size: 12px; }
  header .root { color: var(--muted); font-size: 12px; font-family: ui-monospace, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 420px; }
  .spacer { flex: 1; }
  button {
    background: var(--panel2); color: var(--text); border: 1px solid var(--border);
    border-radius: 6px; padding: 5px 12px; cursor: pointer; font-size: 13px;
  }
  button:hover { border-color: var(--accent); color: var(--accent); }
  button.primary { background: #1f6feb; border-color: #1f6feb; color: #fff; }
  button.primary:hover { background: #388bfd; }
  button.ghost { background: transparent; }
  .summary { display: flex; gap: 10px; padding: 12px 20px; flex-wrap: wrap; border-bottom: 1px solid var(--border); }
  .chip {
    background: var(--panel); border: 1px solid var(--border); border-radius: 999px;
    padding: 4px 12px; font-size: 12px; color: var(--muted);
  }
  .chip b { color: var(--text); font-weight: 600; }
  .chip .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 6px; }
  .dot.green { background: var(--green); } .dot.yellow { background: var(--yellow); } .dot.red { background: var(--red); }
  .searchbar { padding: 12px 20px; display: flex; gap: 10px; }
  .searchbar input {
    flex: 1; background: var(--panel); border: 1px solid var(--border); border-radius: 6px;
    color: var(--text); padding: 7px 12px; font-size: 13px; outline: none;
  }
  .searchbar input:focus { border-color: var(--accent); }
  main { display: flex; gap: 16px; padding: 16px 20px; align-items: flex-start; }
  #list { flex: 0 0 420px; display: flex; flex-direction: column; gap: 8px; }
  .card {
    background: var(--panel); border: 1px solid var(--border); border-radius: 8px;
    padding: 10px 12px; cursor: pointer; transition: border-color .12s;
  }
  .card:hover { border-color: var(--accent); }
  .card.selected { border-color: var(--accent); background: var(--panel2); }
  .card .name { font-weight: 600; display: flex; align-items: center; gap: 8px; }
  .card .folder { color: var(--muted); font-size: 11px; font-family: ui-monospace, Consolas, monospace; margin-top: 2px; }
  .card .meta { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; align-items: center; }
  .badge { font-size: 11px; padding: 1px 8px; border-radius: 4px; border: 1px solid var(--border); color: var(--muted); }
  .badge.builder { color: var(--purple); border-color: #3b2a5a; background: #241d3a; }
  .badge.pkg { color: var(--cyan); border-color: #14403f; background: #102c2f; }
  .badge.ok { color: var(--green); border-color: #1b4527; background: #12281a; }
  .badge.missing { color: var(--yellow); border-color: #4a3a14; background: #2a2312; }
  .badge.flag { color: var(--muted); }
  .badge.flag.on { color: var(--green); border-color: #1b4527; }
  .flags { font-size: 11px; color: var(--muted); font-family: ui-monospace, Consolas, monospace; letter-spacing: 1px; }
  .card .run {
    margin-left: auto; font-size: 12px; padding: 3px 10px;
  }
  #detail { flex: 1; background: var(--panel); border: 1px solid var(--border); border-radius: 8px; padding: 16px 18px; min-height: 300px; }
  #detail .empty { color: var(--muted); text-align: center; margin-top: 90px; }
  .d-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .d-head h2 { margin: 0; font-size: 18px; }
  .d-head .folder { color: var(--muted); font-size: 12px; font-family: ui-monospace, Consolas, monospace; }
  .score-row { display: flex; align-items: center; gap: 22px; margin: 18px 0 10px; flex-wrap: wrap; }
  .gauge { display: flex; align-items: center; gap: 14px; }
  .gauge .num { font-size: 42px; font-weight: 800; line-height: 1; }
  .gauge .grade { font-size: 22px; font-weight: 800; }
  .bar { width: 260px; height: 10px; background: var(--panel2); border-radius: 6px; overflow: hidden; border: 1px solid var(--border); }
  .bar > div { height: 100%; }
  .sev { display: flex; gap: 8px; flex-wrap: wrap; }
  .sev .b { font-size: 12px; padding: 3px 10px; border-radius: 999px; background: var(--panel2); border: 1px solid var(--border); }
  .sev .b.critical { color: var(--red); border-color: #5a1f1e; }
  .sev .b.high { color: #ff7b72; border-color: #5a2a26; }
  .sev .b.medium { color: var(--yellow); border-color: #4a3a14; }
  .sev .b.low, .sev .b.info { color: var(--muted); }
  .metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin: 14px 0; }
  .metric { background: var(--panel2); border: 1px solid var(--border); border-radius: 6px; padding: 8px 10px; }
  .metric .k { font-size: 11px; color: var(--muted); }
  .metric .v { font-size: 17px; font-weight: 700; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; }
  .actions button.run { background: #0d2333; border-color: #1f3d5a; color: var(--accent); }
  .actions button.run:hover { background: #122f44; border-color: var(--accent); }
  .actions .group { width: 100%; color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: 1px; margin-top: 4px; }
  .findings { border-top: 1px solid var(--border); margin-top: 14px; padding-top: 10px; }
  .findings h3 { margin: 0 0 8px; font-size: 13px; color: var(--muted); }
  .finding { border-left: 3px solid var(--border); padding: 8px 12px; margin-bottom: 8px; background: var(--panel2); border-radius: 0 6px 6px 0; }
  .finding .top { display: flex; gap: 8px; align-items: center; }
  .finding .sev { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; padding: 1px 7px; border-radius: 4px; }
  .finding .msg { flex: 1; }
  .finding .loc { font-size: 11px; color: var(--muted); font-family: ui-monospace, Consolas, monospace; }
  .finding .sug { margin-top: 5px; font-size: 12px; color: var(--muted); }
  .sev.critical, .sev.high, .sev.medium { background: rgba(248,81,73,.12); }
  .sev.low, .sev.info { background: rgba(88,166,255,.1); }
  #toast {
    position: fixed; right: 20px; bottom: 20px; background: var(--panel2); border: 1px solid var(--border);
    padding: 10px 16px; border-radius: 8px; font-size: 13px; opacity: 0; transition: opacity .2s; pointer-events: none;
  }
  #toast.show { opacity: 1; }
  .loading { color: var(--muted); font-size: 13px; }
  .err { color: var(--red); font-size: 13px; }
  @media (max-width: 860px) { main { flex-direction: column; } #list { flex-basis: auto; width: 100%; } }
</style>
</head>
<body>
<header>
  <h1><span>nps</span> Dashboard</h1>
  <span class="ver">v${app.version}</span>
  <span class="root" id="rootDir"></span>
  <div class="spacer"></div>
  <button id="refreshBtn" class="ghost">Refresh</button>
  <button id="rescanBtn">Rescan</button>
</header>

<div class="summary" id="summary"></div>

<div class="searchbar">
  <input id="filter" type="text" placeholder="Filter projects by name or folder…" autocomplete="off" />
</div>

<main>
  <div id="list"></div>
  <div id="detail"><div class="empty">Select a project to see its analytics</div></div>
</main>

<div id="toast"></div>

<script>
(function () {
  var state = { projects: [], filter: '', selectedDir: null, detail: null, analyzing: false };

  var el = function (id) { return document.getElementById(id); };

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function toast(msg) {
    var t = el('toast');
    t.textContent = msg;
    t.className = 'show';
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.className = ''; }, 2600);
  }

  function gradeColor(grade) {
    if (grade === 'A') return '#3fb950';
    if (grade === 'B') return '#56d364';
    if (grade === 'C') return '#d29922';
    if (grade === 'D') return '#db6d28';
    return '#f85149';
  }

  function severityClass(s) { return 'sev ' + String(s || 'low').toLowerCase(); }

  function flagsLabel(p) {
    var out = [];
    ['dev', 'start', 'build', 'test', 'lint', 'ci'].forEach(function (k) {
      out.push('<span class="badge flag' + (p.flags[k] ? ' on' : '') + '">' + k + '</span>');
    });
    return out.join('');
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
      '<span class="chip">' + s.total + ' projects</span>' +
      '<span class="chip"><span class="dot green"></span><b>' + s.installed + '</b> installed</span>' +
      '<span class="chip"><span class="dot yellow"></span><b>' + s.missing + '</b> missing deps</span>' +
      '<span class="chip"><b>' + s.totalDeps + '</b> total deps</span>' +
      Object.keys(s.builders).sort().map(function (b) { return '<span class="chip">' + esc(b) + ': <b>' + s.builders[b] + '</b></span>'; }).join('') +
      Object.keys(s.pkgMgrs).sort().map(function (m) { return '<span class="chip">' + esc(m) + ': <b>' + s.pkgMgrs[m] + '</b></span>'; }).join('');
  }

  function renderList() {
    var box = el('list');
    var q = state.filter.toLowerCase();
    var items = state.projects.filter(function (p) {
      if (!q) return true;
      return p.name.toLowerCase().indexOf(q) !== -1 || p.relDir.toLowerCase().indexOf(q) !== -1 || p.folderName.toLowerCase().indexOf(q) !== -1;
    });

    if (items.length === 0) {
      box.innerHTML = '<div class="empty">No projects match</div>';
      return;
    }

    box.innerHTML = items.map(function (p) {
      var run = defaultRun(p);
      return '<div class="card' + (p.dir === state.selectedDir ? ' selected' : '') + '" data-dir="' + esc(p.dir) + '">' +
        '<div class="name">' + esc(p.name) +
        '<span class="badge builder">' + esc(p.builder) + '</span>' +
        '<span class="badge pkg">' + esc(p.pkgMgr) + '</span>' +
        '<span class="badge ' + (p.installStatus === 'installed' ? 'ok' : 'missing') + '">' + (p.installStatus === 'installed' ? 'installed' : 'missing') + '</span>' +
        (run ? '<button class="run primary" data-run="' + esc(p.dir) + '" data-script="' + run + '">▶ ' + run + '</button>' : '') +
        '</div>' +
        '<div class="folder">' + esc(p.relDir) + ' · v' + esc(p.version) + '</div>' +
        '<div class="meta"><span class="flags">' + flagsLabel(p) + '</span></div>' +
        '</div>';
    }).join('');

    box.querySelectorAll('.card').forEach(function (card) {
      card.addEventListener('click', function () { selectProject(card.getAttribute('data-dir')); });
    });
    box.querySelectorAll('.run').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        runScript(btn.getAttribute('data-dir'), btn.getAttribute('data-script'));
      });
    });
  }

  function loadProjects() {
    fetch('/api/projects').then(function (r) { return r.json(); }).then(function (data) {
      if (!data.ok) return;
      state.projects = data.projects;
      state.summary = data.summary;
      el('rootDir').textContent = data.rootDir;
      renderSummary();
      renderList();
    }).catch(function () { el('list').innerHTML = '<div class="err">Failed to load projects</div>'; });
  }

  function selectProject(dir) {
    state.selectedDir = dir;
    renderList();
    var box = el('detail');
    box.innerHTML = '<div class="loading">Analyzing ' + esc(dir) + '…</div>';
    state.analyzing = true;

    fetch('/api/project?dir=' + encodeURIComponent(dir)).then(function (r) {
      if (r.status === 404) throw new Error('Project not found');
      return r.json();
    }).then(function (data) {
      state.analyzing = false;
      if (!data.ok) { box.innerHTML = '<div class="err">' + esc(data.error || 'Analysis failed') + '</div>'; return; }
      state.detail = data.report;
      renderDetail();
    }).catch(function (err) {
      state.analyzing = false;
      box.innerHTML = '<div class="err">' + esc(err.message) + '</div>';
    });
  }

  function metricsHtml(r) {
    var m = r.metrics || {};
    var cells = [
      ['Score', r.summary.score + '/100'],
      ['Source files', m.source ? m.source.fileCount : '-'],
      ['Lines', m.source ? m.source.totalLines : '-'],
    ];
    if (m.deps) {
      cells.push(['Dependencies', m.deps.dependencyCount != null ? m.deps.dependencyCount : (m.deps.types ? m.deps.types.length : '-')]);
    }
    if (m.architecture) cells.push(['Architectural', m.architecture.totalModules != null ? m.architecture.totalModules + ' modules' : (m.architecture.depth != null ? 'depth ' + m.architecture.depth : '-')]);
    return cells.map(function (c) { return '<div class="metric"><div class="k">' + esc(c[0]) + '</div><div class="v">' + esc(c[1]) + '</div></div>'; }).join('');
  }

  function actionsHtml(p) {
    var scanned = null;
    for (var i = 0; i < state.projects.length; i++) {
      if (state.projects[i].dir === p.dir) { scanned = state.projects[i]; break; }
    }
    var groups = scanned ? scanned.actions : [];
    if (!groups || groups.length === 0) return '<div class="err">No runnable scripts</div>';
    var last = null;
    var out = [];
    groups.forEach(function (a) {
      if (a.group !== last) {
        last = a.group;
        out.push('<div class="group">' + esc(a.group) + '</div>');
      }
      out.push('<button class="run" data-script="' + esc(a.script) + '">' + esc(a.label) + (a.needsPort ? ' · port ' + esc(String(scanned.port)) : '') + '</button>');
    });
    var html = out.join('');
    setTimeout(function () {
      el('detail').querySelectorAll('.actions button.run').forEach(function (btn) {
        btn.addEventListener('click', function () { runScript(p.dir, btn.getAttribute('data-script')); });
      });
    }, 0);
    return html;
  }

  function findingsHtml(r) {
    var list = (r.findings || []).slice(0, 40);
    if (list.length === 0) return '<div class="findings"><h3>No findings — clean project</h3></div>';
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
    var score = r.summary.score;
    var grade = r.summary.grade || '-';
    var color = gradeColor(grade);
    var bySev = r.summary.bySeverity || {};
    var sevHtml = ['critical', 'high', 'medium', 'low', 'info'].filter(function (s) { return bySev[s] > 0; })
      .map(function (s) { return '<span class="b ' + s + '">' + bySev[s] + ' ' + s + '</span>'; }).join('');

    var scanned = null;
    for (var i = 0; i < state.projects.length; i++) {
      if (state.projects[i].dir === p.dir) { scanned = state.projects[i]; break; }
    }

    box.innerHTML =
      '<div class="d-head"><h2>' + esc(p.name) + '</h2>' +
      '<span class="badge builder">' + esc(scanned ? scanned.builder : '') + '</span>' +
      '<span class="folder">' + esc(p.relDir) + ' · v' + esc(p.version) + '</span></div>' +
      '<div class="score-row">' +
        '<div class="gauge"><div class="num" style="color:' + color + '">' + score + '</div>' +
        '<div class="grade" style="color:' + color + '">' + esc(grade) + '</div>' +
        '<div class="bar"><div style="width:' + Math.max(0, Math.min(100, score)) + '%;background:' + color + '"></div></div></div>' +
        (sevHtml ? '<div class="sev">' + sevHtml + '</div>' : '') +
      '</div>' +
      '<div class="metrics">' + metricsHtml(r) + '</div>' +
      '<div class="actions">' + actionsHtml(p) + '</div>' +
      findingsHtml(r);
  }

  function runScript(dir, script) {
    fetch('/api/project/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dir: dir, script: script })
    }).then(function (r) { return r.json(); }).then(function (data) {
      toast(data.ok ? 'Launched ' + data.script + ' for ' + data.project : data.error || 'Failed');
      if (!data.ok && data.error) return;
      setTimeout(loadProjects, 800);
    }).catch(function (err) { toast(err.message); });
  }

  el('filter').addEventListener('input', function () { state.filter = this.value; renderList(); });
  el('refreshBtn').addEventListener('click', loadProjects);
  el('rescanBtn').addEventListener('click', function () {
    fetch('/api/rescan', { method: 'POST' }).then(function (r) { return r.json(); }).then(function (data) {
      if (!data.ok) return;
      state.projects = data.projects;
      state.summary = data.summary;
      renderSummary();
      renderList();
      toast('Rescanned ' + data.projects.length + ' projects');
    }).catch(function (err) { toast(err.message); });
  });

  loadProjects();
  setInterval(function () {
    if (state.analyzing) return;
    fetch('/api/projects').then(function (r) { return r.json(); }).then(function (data) {
      if (!data.ok) return;
      state.projects = data.projects;
      state.summary = data.summary;
      renderSummary();
      renderList();
    }).catch(function () {});
  }, 5000);
})();
</script>
</body>
</html>`;
}
