import fs from 'node:fs';
import path from 'node:path';

const LARGE_MODULES_FILES = 20000;

export function getNodeModulesStats(dir) {
  const nodeModules = path.join(dir, 'node_modules');
  let size = 0;
  let packageCount = 0;
  let files = 0;
  const queue = [nodeModules];

  try {
    fs.statSync(nodeModules);
  } catch {
    return { exists: false, size: 0, packageCount: 0, files: 0 };
  }

  while (queue.length > 0 && files < LARGE_MODULES_FILES) {
    const current = queue.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (files >= LARGE_MODULES_FILES) break;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith('.')) continue;
        if (entry.name === 'node_modules') continue;
        if (entry.name === 'package.json') {
          packageCount += 1;
          continue;
        }
        queue.push(full);
        continue;
      }
      files += 1;
      try {
        const stat = fs.statSync(full);
        size += stat.size;
      } catch {
        // ignore
      }
    }
  }

  return { exists: true, size, packageCount, files, capped: files >= LARGE_MODULES_FILES };
}

const MIN_NODE_LTS_MAJOR = 18;

export function analyzePerformance({ packageJson, depsMetrics, nodeModulesStats }) {
  const findings = [];
  const metrics = { ...nodeModulesStats };

  if (nodeModulesStats.exists && nodeModulesStats.packageCount > 500) {
    findings.push({
      ruleId: 'perf-tree-size',
      message: `node_modules contains ${nodeModulesStats.packageCount} packages.`,
      suggestion: 'Dedupe versions, replace heavy deps, or split the app to reduce install and startup cost.',
    });
  }

  if (nodeModulesStats.exists && nodeModulesStats.size > 500 * 1024 * 1024) {
    const mb = Math.round(nodeModulesStats.size / (1024 * 1024));
    findings.push({
      ruleId: 'perf-node-modules-size',
      message: `node_modules is ~${mb} MB on disk.`,
      suggestion: 'Remove unused deps, dedupe, and consider pnpm for content-addressable storage.',
      data: { sizeBytes: nodeModulesStats.size },
    });
  }

  if (depsMetrics?.duplicateVersions > 0) {
    findings.push({
      ruleId: 'perf-duplicate-versions',
      message: `${depsMetrics.duplicateVersions} package(s) are installed in multiple versions.`,
      suggestion: 'Align versions (npm dedupe / overrides) to save disk and memory.',
    });
  }

  const engine = packageJson.engines?.node;
  if (typeof engine === 'string') {
    const majors = engine.match(/\d{1,2}/g)?.map(Number) || [];
    const minMajor = Math.min(...majors);
    if (majors.length > 0 && minMajor < MIN_NODE_LTS_MAJOR) {
      findings.push({
        ruleId: 'perf-old-node-engine',
        message: `Declared Node engine "${engine}" supports versions below the current LTS line.`,
        suggestion: `Raise "engines.node" to >=${MIN_NODE_LTS_MAJOR} to use modern runtime features and perf.`,
        data: { engine },
      });
    }
  }

  return { findings, metrics };
}
