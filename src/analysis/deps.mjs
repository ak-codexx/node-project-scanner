import fs from 'node:fs';
import path from 'node:path';
import { exists } from '../utils.mjs';
import { detectPkgManagerAndLock } from '../detect.mjs';
import { satisfies, isRegistryRange } from './semver.mjs';

const NODE_MODULES = 'node_modules/';

export function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

function entriesFromV1(node, out = [], prefix = NODE_MODULES) {
  for (const [name, info] of Object.entries(node || {})) {
    const pkgPath = `${prefix}${name}`;
    out.push({
      path: pkgPath,
      name,
      version: info.version || null,
      dev: !!info.dev,
      optional: !!info.optional,
      link: !!info.link,
      resolved: info.resolved || null,
      dependencies: info.requires || {},
      peerDependencies: {},
      hasInstallScript: false,
    });
    entriesFromV1(info.dependencies, out, `${pkgPath}/node_modules/`);
  }
  return out;
}

function parseLockfile(lock) {
  if (!lock || typeof lock !== 'object') return null;

  const version = lock.lockfileVersion;

  if (version >= 2 && lock.packages) {
    const entries = [];
    let rootDeps = {};
    for (const [key, info] of Object.entries(lock.packages)) {
      if (!info || typeof info !== 'object') continue;
      if (key === '') {
        rootDeps = info.dependencies || {};
        continue;
      }
      if (!key.startsWith(NODE_MODULES)) continue;
      const name = key.slice(key.lastIndexOf('/node_modules/') + NODE_MODULES.length);
      entries.push({
        path: key,
        name,
        version: info.version || null,
        dev: !!info.dev,
        optional: !!info.optional,
        link: !!info.link,
        resolved: info.resolved || null,
        dependencies: info.dependencies || {},
        peerDependencies: info.peerDependencies || {},
        hasInstallScript: !!(info.hasInstallScript || info.installScripts),
      });
    }
    return { format: version >= 3 ? 3 : 2, entries, rootDeps, isLegacy: false };
  }

  if (version === 1 || lock.dependencies) {
    const entries = entriesFromV1(lock.dependencies);
    return { format: 1, entries, rootDeps: {}, isLegacy: true };
  }

  return null;
}

function parentBase(pkgPath) {
  const idx = pkgPath.lastIndexOf('/node_modules/');
  if (idx === -1) return null;
  return pkgPath.slice(0, idx);
}

function resolveTarget(map, name, fromPath) {
  if (fromPath) {
    let base = fromPath;
    while (base) {
      const candidate = `${base}/node_modules/${name}`;
      if (map.has(candidate)) return candidate;
      base = parentBase(base);
    }
  }
  const top = `${NODE_MODULES}${name}`;
  return map.has(top) ? top : null;
}

function classifyRange(range) {
  if (!isRegistryRange(range)) return 'local';
  return 'registry';
}

function buildGraph({ entries, rootDeps, packageJson }) {
  const byPath = new Map(entries.map((e) => [e.path, e]));
  const directNames = new Set([
    ...Object.keys(packageJson.dependencies || {}),
    ...Object.keys(packageJson.optionalDependencies || {}),
    ...Object.keys(packageJson.devDependencies || {}),
    ...Object.keys(packageJson.peerDependencies || {}),
  ]);

  const direct = new Map();
  for (const group of ['dependencies', 'optionalDependencies', 'devDependencies', 'peerDependencies']) {
    for (const [name, range] of Object.entries(packageJson[group] || {})) {
      direct.set(name, { name, range, group });
    }
  }

  const visited = new Set();
  const depth = new Map();
  const versionsByName = new Map();
  const queue = [];
  const edgeTargets = new Set();

  const visit = (pkgPath, d) => {
    if (visited.has(pkgPath)) return;
    visited.add(pkgPath);
    depth.set(pkgPath, d);
    const entry = byPath.get(pkgPath);
    if (entry?.version) {
      const list = versionsByName.get(entry.name) || new Map();
      list.set(entry.version, (list.get(entry.version) || 0) + 1);
      versionsByName.set(entry.name, list);
    }
    queue.push(pkgPath);
  };

  for (const name of directNames) {
    const target = resolveTarget(byPath, name, '');
    if (target) {
      edgeTargets.add(target);
      visit(target, 1);
    }
  }

  const missing = [];
  for (const { name, group } of direct.values()) {
    const target = resolveTarget(byPath, name, '');
    if (!target && group !== 'peerDependencies') {
      missing.push({ name, group });
    }
  }

  let maxDepth = 0;
  while (queue.length > 0) {
    const pkgPath = queue.shift();
    const entry = byPath.get(pkgPath);
    maxDepth = Math.max(maxDepth, depth.get(pkgPath));
    if (!entry) continue;

    for (const [name, range] of Object.entries(entry.dependencies || {})) {
      const target = resolveTarget(byPath, name, pkgPath);
      if (target) {
        edgeTargets.add(target);
        visit(target, depth.get(pkgPath) + 1);
      }
    }
    for (const [name] of Object.entries(entry.peerDependencies || {})) {
      const target = resolveTarget(byPath, name, '');
      if (!target) {
        missing.push({ name, group: 'peerDependency', of: entry.name });
      }
    }
  }

  const topLevel = new Map();
  for (const entry of entries) {
    if (!entry.path.includes(`${NODE_MODULES}`)) continue;
    const rest = entry.path.slice(NODE_MODULES.length);
    if (rest.includes('/node_modules/')) continue;
    topLevel.set(entry.name, entry);
  }

  const extraneous = [];
  for (const [name, entry] of topLevel) {
    if (directNames.has(name)) continue;
    if (visited.has(entry.path)) continue;
    if (entry.link) continue;
    extraneous.push({ name, version: entry.version });
  }

  const rangeMismatch = [];
  for (const { name, range, group } of direct.values()) {
    if (classifyRange(range) !== 'registry') continue;
    const target = resolveTarget(byPath, name, '');
    const version = target ? byPath.get(target)?.version : null;
    if (version && !satisfies(version, range)) {
      rangeMismatch.push({ name, group, range, version });
    }
  }

  const localRefs = [];
  for (const { name, range } of direct.values()) {
    if (classifyRange(range) === 'local') localRefs.push({ name, range });
  }

  const duplicateMajors = [];
  const versionConflicts = [];
  for (const [name, versions] of versionsByName) {
    if (versions.size <= 1) continue;
    const majors = new Set([...versions.keys()].map((v) => String(v).split('.')[0]));
    if (majors.size > 1) duplicateMajors.push({ name, versions: [...versions.keys()] });
    versionConflicts.push({ name, versions: [...versions.keys()] });
  }

  return {
    byPath,
    visited,
    totalPackages: visited.size,
    maxDepth,
    versionsByName,
    missing,
    extraneous,
    rangeMismatch,
    localRefs,
    duplicateMajors,
    versionConflicts,
    entryCount: entries.length,
  };
}

export function analyzeDeps({ dir, packageJson, lockData }) {
  const findings = [];
  const metrics = {
    lockfile: null,
    totalPackages: 0,
    depth: 0,
    direct: Object.keys(packageJson.dependencies || {}).length,
    devDirect: Object.keys(packageJson.devDependencies || {}).length,
    duplicateVersions: 0,
  };

  let lock = lockData ?? readJson(path.join(dir, 'package-lock.json'));
  const lockInfo = detectPkgManagerAndLock(dir);
  metrics.lockfile = lockInfo.hasLock ? lockInfo.pkgMgr : null;

  if (!lock && !lockInfo?.hasLock) {
    findings.push({
      ruleId: 'dep-lockfile-missing',
      message: 'No lockfile found; installs are not reproducible.',
      suggestion: 'Run the package manager install once to generate a lockfile and commit it.',
    });
  }

  const parsed = lock ? parseLockfile(lock) : null;
  const rootDeps = parsed?.rootDeps || {};

  if (parsed) {
    const graph = buildGraph({ entries: parsed.entries, rootDeps, packageJson });
    metrics.totalPackages = graph.totalPackages;
    metrics.depth = graph.maxDepth;
    metrics.duplicateVersions = graph.versionConflicts.length;

    for (const m of graph.missing) {
      findings.push({
        ruleId: m.group === 'peerDependency' ? 'dep-missing-peer' : 'dep-missing',
        message: m.group === 'peerDependency'
          ? `Peer dependency "${m.name}" (required by ${m.of}) is not installed.`
          : `Dependency "${m.name}" is declared in package.json but missing from the installed tree.`,
        suggestion: 'Run the package manager install to restore missing packages.',
        data: { name: m.name, group: m.group },
      });
    }

    for (const e of graph.extraneous) {
      findings.push({
        ruleId: 'dep-extraneous',
        message: `"${e.name}" is installed but not reachable from any declared dependency.`,
        suggestion: 'Remove it with the package manager to keep the tree clean.',
        data: { name: e.name, version: e.version },
      });
    }

    for (const r of graph.rangeMismatch) {
      findings.push({
        ruleId: 'dep-range-mismatch',
        message: `"${r.name}" resolves to ${r.version} but package.json requires ${r.range}.`,
        suggestion: 'Update the lockfile so the resolved version satisfies the declared range.',
        data: r,
      });
    }

    for (const l of graph.localRefs) {
      findings.push({
        ruleId: 'dep-local-reference',
        message: `"${l.name}" uses a local reference (${l.range}).`,
        suggestion: 'Prefer registry versions for runtime dependencies unless intentionally a workspace link.',
        data: l,
      });
    }

    for (const d of graph.duplicateMajors) {
      findings.push({
        ruleId: 'dep-duplicate-major',
        message: `"${d.name}" exists in multiple major versions: ${d.versions.join(', ')}.`,
        suggestion: 'Dedupe the tree so only one major version ships.',
        data: d,
      });
    }

    for (const c of graph.versionConflicts) {
      findings.push({
        ruleId: 'dep-version-conflict',
        message: `"${c.name}" resolves to different versions in the tree: ${c.versions.join(', ')}.`,
        suggestion: 'Align versions to reduce install size and runtime surprises.',
        data: c,
      });
    }

    if (graph.totalPackages > 300) {
      findings.push({
        ruleId: 'dep-heavy-tree',
        message: `Dependency tree contains ${graph.totalPackages} packages.`,
        suggestion: 'Consider splitting apps or replacing heavy transitive dependencies.',
      });
    }
    if (graph.maxDepth > 8) {
      findings.push({
        ruleId: 'dep-deep-tree',
        message: `Dependency tree is ${graph.maxDepth} levels deep.`,
        suggestion: 'Dedupe and align versions to flatten the tree.',
      });
    }
  }

  return { metrics, findings };
}

export function readLockfile(dir) {
  const lockInfo = detectPkgManagerAndLock(dir);
  const pkgLock = readJson(path.join(dir, 'package-lock.json'));
  return { lockInfo, lockData: pkgLock };
}
