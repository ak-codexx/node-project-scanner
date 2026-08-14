import path from 'node:path';
import { exists } from '../utils.mjs';
import { extractSpecifiers, resolveRelative, isConfigFile, isTestFile } from './source.mjs';

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function entryPathsFromJson(packageJson) {
  const out = [];
  const push = (value) => {
    if (typeof value === 'string') out.push(value);
    else if (value && typeof value === 'object') {
      for (const v of Object.values(value)) push(v);
    }
  };
  push(packageJson.main);
  push(packageJson.bin);
  push(packageJson.exports);
  return out;
}

function resolveEntryCandidates(dir, entry) {
  if (!entry) return [];
  if (entry.startsWith('./')) entry = entry.slice(2);
  const abs = path.resolve(dir, entry);
  return [
    abs,
    `${abs}.js`,
    `${abs}.mjs`,
    `${abs}.cjs`,
    `${abs}.ts`,
    `${abs}.tsx`,
    `${abs}.jsx`,
    path.join(abs, 'index.js'),
    path.join(abs, 'index.mjs'),
    path.join(abs, 'index.cjs'),
    path.join(abs, 'index.ts'),
    path.join(abs, 'index.tsx'),
  ];
}

const BIN_TO_PACKAGE = {
  tsc: 'typescript',
  eslint: 'eslint',
  prettier: 'prettier',
  vite: 'vite',
  vitest: 'vitest',
  jest: 'jest',
  mocha: 'mocha',
  next: 'next',
  nuxt: 'nuxt',
  tsx: 'tsx',
  'ts-node': 'ts-node',
  rimraf: 'rimraf',
  stylelint: 'stylelint',
  webpack: 'webpack',
  rollup: 'rollup',
  tsup: 'tsup',
  nx: 'nx',
  playwright: '@playwright/test',
  storybook: 'storybook',
  sass: 'sass',
  husky: 'husky',
  postcss: 'postcss',
  tailwindcss: 'tailwindcss',
  astro: 'astro',
  svelte: 'svelte',
};

export function packagesUsedByScripts(scripts) {
  const used = new Set();
  for (const cmd of Object.values(scripts || {})) {
    if (typeof cmd !== 'string') continue;
    for (const token of cmd.split(/\s+/)) {
      const bin = token.replace(/^[^a-zA-Z@_-]*/, '').split(/[/:]|@\d/)[0];
      if (BIN_TO_PACKAGE[bin]) used.add(BIN_TO_PACKAGE[bin]);
    }
  }
  return used;
}

const CONFIG_DEPS = {
  typescript: ['tsconfig.json'],
  eslint: ['.eslintrc', '.eslintrc.json', 'eslint.config.js', 'eslint.config.mjs', 'eslint.config.ts'],
  prettier: ['.prettierrc', '.prettierrc.json', 'prettier.config.js', 'prettier.config.mjs'],
  vite: ['vite.config.js', 'vite.config.mjs', 'vite.config.ts'],
  next: ['next.config.js', 'next.config.mjs', 'next.config.ts'],
  vitest: ['vitest.config.js', 'vitest.config.mjs', 'vitest.config.ts'],
  jest: ['jest.config.js', 'jest.config.mjs', 'jest.config.ts'],
  webpack: ['webpack.config.js', 'webpack.config.mjs'],
  tailwindcss: ['tailwind.config.js', 'tailwind.config.mjs', 'tailwind.config.ts'],
  svelte: ['svelte.config.js', 'svelte.config.mjs'],
  astro: ['astro.config.js', 'astro.config.mjs', 'astro.config.ts'],
};

export function analyzeDeadCode({ dir, packageJson, sourceFiles }) {
  const findings = [];
  const referencedRel = new Set();
  const usedPackages = new Set();
  const byRel = new Map(sourceFiles.map((f) => [f.rel, f]));

  for (const file of sourceFiles) {
    if (!file.content) continue;
    const fromDir = path.dirname(file.path);
    for (const spec of extractSpecifiers(file.content)) {
      if (spec.startsWith('.')) {
        const candidates = resolveRelative(fromDir, spec);
        for (const candidate of candidates) {
          const rel = path.relative(dir, candidate).replace(/\\/g, '/');
          if (byRel.has(rel)) {
            referencedRel.add(rel);
            break;
          }
        }
      } else {
        const pkgName = spec.split('/')[0].startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
        usedPackages.add(pkgName);
      }
    }
  }

  const entrySet = new Set();
  for (const entry of entryPathsFromJson(packageJson)) {
    const found = resolveEntryCandidates(dir, entry).find((c) => exists(c));
    if (found) {
      const rel = path.relative(dir, found).replace(/\\/g, '/');
      referencedRel.add(rel);
      entrySet.add(rel);
    } else {
      findings.push({
        ruleId: 'dc-broken-entry',
        message: `Entry point "${entry}" (declared in package.json) does not resolve to a file.`,
        suggestion: 'Fix the main/bin/exports path or add the missing file.',
        data: { entry },
      });
    }
  }

  const configDepFiles = new Map();
  for (const [dep, names] of Object.entries(CONFIG_DEPS)) {
    if (names.some((n) => exists(path.join(dir, n)))) configDepFiles.set(dep, true);
  }

  const devDeps = Object.keys(packageJson.devDependencies || {});
  const scriptPackages = packagesUsedByScripts(packageJson.scripts);
  const scriptCommands = Object.values(packageJson.scripts || {}).filter((c) => typeof c === 'string').join('\n');
  for (const dep of devDeps) {
    if (dep.startsWith('@types/')) continue;
    if (usedPackages.has(dep)) continue;
    if (configDepFiles.has(dep)) continue;
    if (scriptPackages.has(dep)) continue;
    if (new RegExp(`(?:^|[\\s"'/:])${escapeRegExp(dep)}(?:\\b|[\\s"'/]|$)`, 'i').test(scriptCommands)) continue;
    findings.push({
      ruleId: 'dc-unused-dependency',
      message: `devDependency "${dep}" is not referenced by any source, config file or script.`,
      suggestion: 'Remove it if it is not needed, or add it to the scripts that use it.',
      data: { name: dep },
    });
  }

  for (const file of sourceFiles) {
    if (referencedRel.has(file.rel)) continue;
    if (entrySet.has(file.rel)) continue;
    if (isConfigFile(file.rel, file.name)) continue;
    if (isTestFile(file.name)) continue;
    if (file.name.startsWith('index.')) continue;
    findings.push({
      ruleId: 'dc-unreferenced-file',
      message: `${file.rel} is not imported by any other file.`,
      suggestion: 'Delete it, or wire it up if it is meant to be part of the module graph.',
      file: file.rel,
    });
  }

  return findings;
}
