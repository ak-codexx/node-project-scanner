import fs from 'node:fs';
import path from 'node:path';
import { shouldSkipDir } from '../utils.mjs';

const LARGE_FILE_LINES = 1500;

function countPackageJsonFiles(dir, cap = 200) {
  let count = 0;
  const queue = [dir];
  while (queue.length > 0 && count < cap) {
    const current = queue.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (count >= cap) break;
      if (entry.isDirectory()) {
        if (!shouldSkipDir(entry.name, new Set())) queue.push(path.join(current, entry.name));
        continue;
      }
      if (entry.name === 'package.json') count += 1;
    }
  }
  return count;
}

export function analyzeArchitecture({ dir, packageJson, sourceFiles }) {
  const findings = [];
  const metrics = {
    fileCount: sourceFiles.length,
    totalLines: sourceFiles.reduce((sum, f) => sum + (f.lines || 0), 0),
    largestFile: null,
    workspacePackages: 0,
    hasWorkspaces: !!packageJson.workspaces,
    scripts: Object.keys(packageJson.scripts || {}).length,
  };

  for (const file of sourceFiles) {
    const lines = file.lines || 0;
    if (!metrics.largestFile || lines > metrics.largestFile.lines) {
      metrics.largestFile = { file: file.rel, lines };
    }
    if (lines > LARGE_FILE_LINES) {
      findings.push({
        ruleId: 'arch-large-file',
        message: `${file.rel} is ${lines} lines long.`,
        suggestion: 'Split large files into smaller modules focused on a single concern.',
        file: file.rel,
        data: { lines },
      });
    }
  }

  const scripts = packageJson.scripts || {};
  if (!scripts.lint && !scripts.format) {
    findings.push({
      ruleId: 'arch-no-lint-script',
      message: 'No lint or format script is defined.',
      suggestion: 'Add a "lint" script (eslint) and a "format" script (prettier) and wire them into CI.',
    });
  }
  if (!scripts.test) {
    findings.push({
      ruleId: 'arch-no-test-script',
      message: 'No test script is defined.',
      suggestion: 'Add a "test" script and a minimal test runner.',
    });
  }

  metrics.workspacePackages = packageJson.workspaces ? countPackageJsonFiles(dir) : 1;
  if (!packageJson.workspaces && metrics.workspacePackages > 1) {
    findings.push({
      ruleId: 'arch-workspace-without-workspaces',
      message: `${metrics.workspacePackages} package.json files found but the root does not declare "workspaces".`,
      suggestion: 'Use npm/pnpm/yarn workspaces to manage the monorepo, or move packages out.',
    });
  }

  return { findings, metrics };
}
