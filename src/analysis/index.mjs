import path from 'node:path';
import fs from 'node:fs';
import { exists } from '../utils.mjs';
import { buildProjects } from '../scanner.mjs';
import { Findings } from './findings.mjs';
import { analyzeDeps } from './deps.mjs';
import { analyzeSecurity, mapAuditVulnerabilities, runNpmAudit } from './security.mjs';
import { analyzeDeadCode } from './deadcode.mjs';
import { analyzeArchitecture } from './arch.mjs';
import { analyzePerformance, getNodeModulesStats } from './perf.mjs';
import { computeScore } from './score.mjs';
import { loadBaseline, writeBaseline, buildBaselineSnapshot, diffBaseline, BASELINE_DEFAULT_NAME } from './baseline.mjs';
import { buildReport } from './report.mjs';
import { readLines, collectSourceFiles } from './source.mjs';

export function loadPackageJson(dir) {
  const file = path.join(dir, 'package.json');
  if (!exists(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

export async function analyzeProject(project, { runAudit = false, auditJson = null } = {}) {
  const dir = project.dir;
  const packageJson = project._json || loadPackageJson(dir) || {};

  const findings = new Findings();

  const { metrics: depsMetrics, findings: depFindings } = analyzeDeps({ dir, packageJson });
  findings.addMany(depFindings);

  const collected = collectSourceFiles({ dir });
  const sourceFiles = collected.files.map((f) => ({ ...f, content: '' }));
  let totalLines = 0;
  for (const file of sourceFiles) {
    const { text, count } = readLines(file.path);
    file.content = text;
    file.lines = count;
    totalLines += count;
  }

  findings.addMany(analyzeSecurity({ packageJson, sourceFiles }));
  findings.addMany(analyzeDeadCode({ dir, packageJson, sourceFiles }));

  const arch = analyzeArchitecture({ dir, packageJson, sourceFiles });
  findings.addMany(arch.findings);

  const nodeModulesStats = getNodeModulesStats(dir);
  const perf = analyzePerformance({ packageJson, depsMetrics, nodeModulesStats });
  findings.addMany(perf.findings);

  if (runAudit) {
    try {
      const result = auditJson || (await runNpmAudit(dir));
      findings.addMany(mapAuditVulnerabilities(result));
    } catch {
      findings.add({
        ruleId: 'dep-lockfile-missing',
        severity: 'info',
        message: 'npm audit could not run; install dependencies or check the registry.',
      });
    }
  }

  findings.dedupe();
  findings.sort();

  const score = computeScore(findings);

  const metrics = {
    source: { fileCount: sourceFiles.length, totalLines, capped: collected.capped },
    deps: depsMetrics,
    architecture: arch.metrics,
    performance: perf.metrics,
  };

  return { project, packageJson, findings, metrics, score };
}

export async function analyzeDir(rootDir, { all = false, ...opts } = {}) {
  const excludeSet = opts.excludeSet || new Set();
  const projects = buildProjects(rootDir, excludeSet);

  if (all) {
    const reports = [];
    for (const project of projects) {
      const result = await analyzeProject(project, opts);
      reports.push(result);
    }
    return reports;
  }

  const rootPkg = loadPackageJson(rootDir);
  if (!rootPkg) {
    return projects.length > 0 ? [await analyzeProject(projects[0], opts)] : [];
  }

  const project = {
    name: rootPkg?.name || 'untitled',
    version: rootPkg?.version || '0.0.0',
    dir: rootDir,
    relDir: '.',
    _json: rootPkg || {},
  };
  const result = await analyzeProject(project, opts);
  return [result];
}

export function applyBaselineToResult(result, { baselinePath, baseline, write = false } = {}) {
  const snapshot = buildBaselineSnapshot(result.findings);
  const file = baselinePath;

  if (write) {
    const target = file || path.join(result.project.dir, BASELINE_DEFAULT_NAME);
    writeBaseline(target, snapshot);
    return {
      ...result,
      baseline: {
        applied: true,
        path: target,
        added: [],
        fixed: [],
        presentCount: Object.keys(snapshot).length,
      },
    };
  }

  let baselineData = baseline;

  if (!baselineData && file && exists(file)) baselineData = loadBaseline(file);
  if (!baselineData && !file) {
    const defaultPath = path.join(result.project.dir, BASELINE_DEFAULT_NAME);
    if (exists(defaultPath)) baselineData = loadBaseline(defaultPath);
  }

  if (!baselineData) return { ...result, baseline: null };

  const diff = diffBaseline(snapshot, baselineData);
  return {
    ...result,
    baseline: {
      applied: true,
      path: file || path.join(result.project.dir, BASELINE_DEFAULT_NAME),
      added: diff.added,
      fixed: diff.fixed,
      presentCount: diff.presentCount,
    },
  };
}

export { buildReport };
