import fs from 'node:fs';
import path from 'node:path';
import { shouldSkipDir } from '../utils.mjs';

export const SOURCE_EXTS = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.vue', '.svelte']);

const EXTRA_SKIP = new Set(['certs', 'public', 'static', 'assets', 'test', 'tests', 'e2e', '__tests__']);

export function isSourceFile(file) {
  return SOURCE_EXTS.has(path.extname(file).toLowerCase());
}

const CONFIG_NAME_RE =
  /(vite|next|nuxt|svelte|astro|remix|eslint|prettier|babel|jest|vitest|playwright|webpack|rollup|tailwind|postcss|stylelint|storybook|tsup|nx)\.config|tsconfig\.|\.eslintrc|\.prettierrc/;

export function isConfigFile(rel, basename) {
  if (CONFIG_NAME_RE.test(basename)) return true;
  if (basename === 'package.json') return true;
  if (rel.includes('config/')) return true;
  return false;
}

export function isTestFile(basename) {
  return /\.(test|spec)\./.test(basename) || /\.(test|spec)(\.d)?\.(ts|tsx|js|jsx|mjs|cjs)$/.test(basename);
}

export function collectSourceFiles({ dir, capFiles = 4000 } = {}) {
  const files = [];
  const queue = [dir];

  while (queue.length > 0) {
    if (files.length >= capFiles) break;
    const current = queue.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (files.length >= capFiles) break;
      if (entry.isDirectory()) {
        if (shouldSkipDir(entry.name, new Set())) continue;
        if (EXTRA_SKIP.has(entry.name) && current === dir) continue;
        queue.push(path.join(current, entry.name));
        continue;
      }
      const full = path.join(current, entry.name);
      if (isSourceFile(entry.name)) {
        let stat;
        try {
          stat = fs.statSync(full);
        } catch {
          continue;
        }
        files.push({
          path: full,
          rel: path.relative(dir, full).replace(/\\/g, '/'),
          name: entry.name,
          size: stat.size,
          lines: 0,
        });
      }
    }
  }

  files.sort((a, b) => a.rel.localeCompare(b.rel));
  return { files, capped: files.length >= capFiles };
}

export function readLines(file) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split('\n');
    return { text, lines, count: lines.length };
  } catch {
    return { text: '', lines: [], count: 0 };
  }
}

const IMPORT_RE =
  /(?:^|\n|\s|;|})\s*(?:import\s*[^'"]*?['"]([^'"]+)['"]|export\s+(?:default\s+)?(?:[^'"]*?from\s*)?['"]([^'"]+)['"]|import\(['"]([^'"]+)['"]\)|require\(['"]([^'"]+)['"]\))/g;

export function extractSpecifiers(text) {
  const out = new Set();
  let m;
  IMPORT_RE.lastIndex = 0;
  while ((m = IMPORT_RE.exec(text)) !== null) {
    const spec = m[1] || m[2] || m[3] || m[4];
    if (spec) out.add(spec);
  }
  return out;
}

export function resolveRelative(fromDir, spec) {
  if (!spec || spec.startsWith('.')) {
    if (!spec) return null;
    const abs = path.resolve(fromDir, spec);
    const candidates = [abs, `${abs}.js`, `${abs}.mjs`, `${abs}.cjs`, `${abs}.ts`, `${abs}.tsx`, `${abs}.jsx`, `${abs}.vue`, `${abs}.svelte`];
    return candidates;
  }
  return null;
}
