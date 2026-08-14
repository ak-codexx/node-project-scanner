import http from 'node:http';
import path from 'node:path';
import { buildProjects } from '../scanner.mjs';
import { buildActions, canRunAction } from '../project.mjs';
import { launchProject } from '../runner.mjs';
import { analyzeProject } from '../analysis/index.mjs';
import { buildReport } from '../analysis/report.mjs';
import { findFreePort, killPort } from '../port.mjs';
import { getMemoryGb, getMemoryInfo, setMemoryGb, clampMemoryGb, resetMemoryGb } from '../memory.mjs';
import { getConfiguredPort } from '../config.mjs';
import { getSslExpiryInfo, parseExpiry, formatExpiry, setSslExpiry, resetSslExpiry } from '../ssl.mjs';
import { openUrl, openFolder, openTerminal } from '../platform.mjs';
import { APP } from '../constants.mjs';
import { renderDashboardHtml } from './dashboard.mjs';

const CACHE_TTL = 30_000;
const DEFAULT_PORT = 7777;
const MAX_BODY = 16 * 1024;

function serializeProject(proj) {
  return {
    dir: proj.dir,
    relDir: proj.relDir,
    name: proj.name,
    folderName: proj.folderName,
    version: proj.version,
    builder: proj.builder,
    pkgMgr: proj.pkgMgr,
    port: proj.port,
    installStatus: proj.installStatus,
    hasLock: proj.hasLock,
    flags: {
      dev: proj.hasDev,
      start: proj.hasStart,
      build: proj.hasBuild,
      test: proj.hasTest,
      lint: proj.hasLint,
      ci: proj.hasCiScript,
    },
    scripts: Object.entries(proj.scripts || {}).map(([name, cmd]) => ({ name, cmd })),
    stats: proj.stats,
    actions: buildActions(proj).map(({ script, group, label, cmd, needsPort, direct }) => ({
      script,
      group,
      label,
      cmd,
      needsPort,
      direct,
    })),
  };
}

function buildSummary(projects) {
  const builders = {};
  const pkgMgrs = {};
  let installed = 0;
  let totalDeps = 0;

  for (const p of projects) {
    builders[p.builder] = (builders[p.builder] || 0) + 1;
    pkgMgrs[p.pkgMgr] = (pkgMgrs[p.pkgMgr] || 0) + 1;
    if (p.installStatus === 'installed') installed += 1;
    totalDeps += p.stats?.total || 0;
  }

  return {
    total: projects.length,
    installed,
    missing: projects.length - installed,
    builders,
    pkgMgrs,
    totalDeps,
  };
}

function send(res, status, body) {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': typeof body === 'string' ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(payload);
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        resolve(null);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (size === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

export async function startDashboard({ rootDir, excludeSet = new Set(), port, open = true }) {
  const projects = buildProjects(rootDir, excludeSet);
  const analysisCache = new Map();

  const refreshProjects = () => {
    projects.length = 0;
    projects.push(...buildProjects(rootDir, excludeSet));
    analysisCache.clear();
    return projects;
  };

  const findProject = (dir) => {
    if (!dir || typeof dir !== 'string') return null;
    const resolved = path.resolve(dir);
    return projects.find((p) => path.resolve(p.dir) === resolved) || null;
  };

  const handler = async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const route = url.pathname;
    const method = req.method || 'GET';

    try {
      if (method === 'GET' && route === '/') {
        return send(res, 200, renderDashboardHtml(APP));
      }
      if (method === 'GET' && (route === '/favicon.ico' || route === '/favicon.svg')) {
        return send(res, 204, '');
      }
      if (method === 'GET' && route === '/api/health') {
        return send(res, 200, { ok: true, version: APP.version, rootDir });
      }
      if (method === 'GET' && route === '/api/projects') {
        return send(res, 200, {
          ok: true,
          rootDir,
          app: { name: APP.name, version: APP.version },
          summary: buildSummary(projects),
          projects: projects.map(serializeProject),
        });
      }
      if (method === 'GET' && route === '/api/project') {
        const dir = url.searchParams.get('dir');
        const proj = findProject(dir);
        if (!proj) return send(res, 404, { ok: false, error: 'Project not found' });

        const now = Date.now();
        const cached = analysisCache.get(proj.dir);
        if (cached && now - cached.ts < CACHE_TTL) return send(res, 200, await cached.promise);

        const promise = analyzeProject(proj).then((result) => ({
          ok: true,
          report: buildReport({
            project: result.project,
            packageJson: result.packageJson,
            findings: result.findings,
            metrics: result.metrics,
            score: result.score,
          }),
        }));
        analysisCache.set(proj.dir, { ts: now, promise });
        promise.catch(() => analysisCache.delete(proj.dir));

        return send(res, 200, await promise);
      }
      if (method === 'POST' && route === '/api/project/run') {
        const body = await readJsonBody(req);
        if (!body) return send(res, 400, { ok: false, error: 'Invalid JSON body' });

        const proj = findProject(body.dir);
        if (!proj) return send(res, 404, { ok: false, error: 'Project not found' });

        const script = String(body.script || '').trim();
        if (!canRunAction(proj, script)) {
          return send(res, 400, { ok: false, error: `Script not available: ${script}` });
        }

        launchProject(proj, script, { memoryGb: getMemoryGb() }).catch(() => {});
        return send(res, 200, { ok: true, script, project: proj.name });
      }
      if (method === 'GET' && route === '/api/settings') {
        const ssl = getSslExpiryInfo();
        return send(res, 200, {
          ok: true,
          memory: getMemoryInfo(),
          ssl: {
            ...ssl,
            currentLabel: formatExpiry(ssl.current),
            defaultLabel: formatExpiry(ssl.defaultExpiry),
          },
        });
      }
      if (method === 'POST' && route === '/api/memory') {
        const body = await readJsonBody(req);
        if (!body) return send(res, 400, { ok: false, error: 'Invalid JSON body' });

        if (body.reset) resetMemoryGb();
        else setMemoryGb(clampMemoryGb(body.gb));

        return send(res, 200, { ok: true, memory: getMemoryInfo() });
      }
      if (method === 'POST' && route === '/api/ssl-default') {
        const body = await readJsonBody(req);
        if (!body) return send(res, 400, { ok: false, error: 'Invalid JSON body' });

        if (body.reset || !body.expiry) {
          resetSslExpiry();
        } else {
          const parsed = parseExpiry(String(body.expiry));
          if (!parsed) return send(res, 400, { ok: false, error: 'Invalid expiry — e.g. 30 day, 1 year' });
          setSslExpiry(parsed);
        }

        const ssl = getSslExpiryInfo();
        return send(res, 200, {
          ok: true,
          ssl: { ...ssl, currentLabel: formatExpiry(ssl.current), defaultLabel: formatExpiry(ssl.defaultExpiry) },
        });
      }
      if (method === 'POST' && route === '/api/project/kill-port') {
        const body = await readJsonBody(req);
        if (!body) return send(res, 400, { ok: false, error: 'Invalid JSON body' });

        const proj = findProject(body.dir);
        if (!proj) return send(res, 404, { ok: false, error: 'Project not found' });

        const port = getConfiguredPort(proj.dir) ?? proj.port;
        const result = await killPort(port);
        return send(res, 200, { ok: true, ...result });
      }
      if (method === 'POST' && route === '/api/project/explorer') {
        const body = await readJsonBody(req);
        if (!body) return send(res, 400, { ok: false, error: 'Invalid JSON body' });

        const proj = findProject(body.dir);
        if (!proj) return send(res, 404, { ok: false, error: 'Project not found' });

        openFolder(proj.dir);
        return send(res, 200, { ok: true, project: proj.name });
      }
      if (method === 'POST' && route === '/api/project/terminal') {
        const body = await readJsonBody(req);
        if (!body) return send(res, 400, { ok: false, error: 'Invalid JSON body' });

        const proj = findProject(body.dir);
        if (!proj) return send(res, 404, { ok: false, error: 'Project not found' });

        openTerminal(proj.dir);
        return send(res, 200, { ok: true, project: proj.name });
      }
      if (method === 'POST' && route === '/api/rescan') {
        const fresh = refreshProjects();
        return send(res, 200, {
          ok: true,
          rootDir,
          summary: buildSummary(fresh),
          projects: fresh.map(serializeProject),
        });
      }

      return send(res, 404, { ok: false, error: 'Not found' });
    } catch (err) {
      return send(res, 500, { ok: false, error: err.message });
    }
  };

  const server = http.createServer((req, res) => {
    handler(req, res).catch((err) => {
      try {
        send(res, 500, { ok: false, error: err.message });
      } catch {
        res.destroy();
      }
    });
  });

  const target = port != null && Number.isInteger(port) ? port : DEFAULT_PORT;
  const finalPort = await findFreePort(target);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(finalPort, '127.0.0.1', () => resolve());
  });

  const url = `http://localhost:${finalPort}`;
  if (open) openUrl(url);

  return { server, port: finalPort, url, projects };
}
