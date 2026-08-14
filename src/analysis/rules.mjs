import { SEVERITIES, RANK } from './severity.mjs';

export const CATEGORIES = {
  deps: { label: 'Dependencies', helpText: 'Dependency graph, lockfile and version hygiene' },
  security: { label: 'Security', helpText: 'Supply-chain and script risk indicators' },
  deadcode: { label: 'Dead code', helpText: 'Unreferenced files and unused dependencies' },
  architecture: { label: 'Architecture', helpText: 'Structure, complexity and maintainability signals' },
  performance: { label: 'Performance', helpText: 'Dependency weight and build health' },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES);

export const CATEGORY_WEIGHT = {
  security: 2.0,
  deps: 1.5,
  deadcode: 0.8,
  performance: 0.8,
  architecture: 0.6,
};

export const RULES = {
  // --- dependencies ---
  'dep-lockfile-missing': {
    category: 'deps',
    severity: 'medium',
    name: 'Missing lockfile',
    description: 'No package-lock.json / yarn.lock / pnpm-lock.yaml found; installs are not reproducible.',
  },
  'dep-missing': {
    category: 'deps',
    severity: 'high',
    name: 'Missing dependency',
    description: 'A dependency declared in package.json is not present in the installed tree or lockfile.',
  },
  'dep-extraneous': {
    category: 'deps',
    severity: 'low',
    name: 'Extraneous package',
    description: 'A top-level installed package is not reachable from any declared dependency.',
  },
  'dep-range-mismatch': {
    category: 'deps',
    severity: 'high',
    name: 'Resolved version out of range',
    description: 'The resolved lockfile version does not satisfy the declared semver range.',
  },
  'dep-version-conflict': {
    category: 'deps',
    severity: 'medium',
    name: 'Version conflict',
    description: 'The same package resolves to different versions across the tree.',
  },
  'dep-duplicate-major': {
    category: 'deps',
    severity: 'low',
    name: 'Duplicate major version',
    description: 'Multiple major versions of the same package are present in the tree.',
  },
  'dep-local-reference': {
    category: 'deps',
    severity: 'low',
    name: 'Local dependency',
    description: 'A dependency points at a local file/workspace path instead of a registry version.',
  },
  'dep-heavy-tree': {
    category: 'deps',
    severity: 'medium',
    name: 'Large dependency tree',
    description: 'The resolved dependency tree is very large, increasing install time and attack surface.',
  },
  'dep-deep-tree': {
    category: 'deps',
    severity: 'low',
    name: 'Deep dependency tree',
    description: 'The dependency tree is deeply nested, which slows installs and resolution.',
  },
  'dep-missing-peer': {
    category: 'deps',
    severity: 'medium',
    name: 'Missing peer dependency',
    description: 'A peer dependency is not installed anywhere in the tree.',
  },

  // --- security ---
  'sec-dangerous-script': {
    category: 'security',
    severity: 'high',
    name: 'Dangerous script command',
    description: 'A package script contains destructive or unsafe shell commands (rm -rf, curl|sh, sudo, …).',
  },
  'sec-install-script': {
    category: 'security',
    severity: 'low',
    name: 'Install script',
    description: 'preinstall/install/postinstall scripts run code on install — a supply-chain risk.',
  },
  'sec-unsafe-pattern': {
    category: 'security',
    severity: 'medium',
    name: 'Unsafe eval pattern',
    description: 'Source code uses eval / new Function / exec of concatenated input.',
  },
  'sec-no-engines': {
    category: 'security',
    severity: 'info',
    name: 'No engines field',
    description: 'package.json does not pin a Node engine range.',
  },
  'sec-npm-audit': {
    category: 'security',
    severity: 'high',
    name: 'Known vulnerability',
    description: 'npm audit reported a vulnerability in the installed dependency tree.',
  },

  // --- dead code ---
  'dc-broken-entry': {
    category: 'deadcode',
    severity: 'high',
    name: 'Broken entry point',
    description: 'A declared entry point (main / bin / exports) points at a missing file.',
  },
  'dc-unreferenced-file': {
    category: 'deadcode',
    severity: 'low',
    name: 'Unreferenced file',
    description: 'A source file is not imported by any other file in the project.',
  },
  'dc-unused-dependency': {
    category: 'deadcode',
    severity: 'medium',
    name: 'Unused dependency',
    description: 'A devDependency is not referenced by any source or config file.',
  },

  // --- architecture ---
  'arch-large-file': {
    category: 'architecture',
    severity: 'low',
    name: 'Large source file',
    description: 'A source file is very large, which hurts readability and maintainability.',
  },
  'arch-no-lint-script': {
    category: 'architecture',
    severity: 'info',
    name: 'No lint script',
    description: 'package.json has no lint / format script for automated checks.',
  },
  'arch-no-test-script': {
    category: 'architecture',
    severity: 'info',
    name: 'No test script',
    description: 'package.json has no test script.',
  },
  'arch-workspace-without-workspaces': {
    category: 'architecture',
    severity: 'medium',
    name: 'Monorepo without workspaces',
    description: 'Multiple package.json files were found but the root does not declare workspaces.',
  },

  // --- performance ---
  'perf-tree-size': {
    category: 'performance',
    severity: 'medium',
    name: 'Large installed tree',
    description: 'node_modules contains a large number of packages, slowing installs and cold starts.',
  },
  'perf-node-modules-size': {
    category: 'performance',
    severity: 'low',
    name: 'Large node_modules size',
    description: 'The installed node_modules directory is very large on disk.',
  },
  'perf-duplicate-versions': {
    category: 'performance',
    severity: 'low',
    name: 'Duplicate versions',
    description: 'The tree contains multiple copies of the same package, wasting disk and memory.',
  },
  'perf-old-node-engine': {
    category: 'performance',
    severity: 'low',
    name: 'Outdated Node engine',
    description: 'The declared Node engine is older than the current active LTS line.',
  },
};

export function getRule(ruleId) {
  return RULES[ruleId] || null;
}

export function ruleDefaults(ruleId) {
  const rule = RULES[ruleId];
  if (!rule) return { category: 'deps', severity: 'low' };
  return { category: rule.category, severity: rule.severity };
}

export function categoryLabel(category) {
  return CATEGORIES[category]?.label || category;
}

export function isValidCategory(category) {
  return Object.prototype.hasOwnProperty.call(CATEGORIES, category);
}
