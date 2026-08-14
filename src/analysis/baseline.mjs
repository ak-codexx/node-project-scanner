import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fingerprint } from './findings.mjs';

export const BASELINE_DEFAULT_NAME = '.nps-analysis-baseline.json';

export function hashFingerprint(finding) {
  return createHash('sha256').update(fingerprint(finding)).digest('hex').slice(0, 16);
}

export function buildBaselineSnapshot(findings) {
  const out = {};
  for (const item of findings.list) {
    const key = hashFingerprint(item);
    out[key] = {
      ruleId: item.ruleId,
      severity: item.severity,
      file: item.file,
      message: item.message,
    };
  }
  return out;
}

export function loadBaseline(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(raw.replace(/^\uFEFF/, ''));
    if (data && data.schema === 'nps.baseline.v1' && data.findings && typeof data.findings === 'object') {
      return data.findings;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeBaseline(filePath, snapshot) {
  const data = {
    schema: 'nps.baseline.v1',
    createdAt: new Date().toISOString(),
    findings: snapshot,
  };
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  return filePath;
}

export function diffBaseline(snapshot, baseline) {
  const currentKeys = new Set(Object.keys(snapshot));
  const baselineKeys = new Set(Object.keys(baseline || {}));

  const added = [];
  const fixed = [];

  for (const key of currentKeys) {
    if (!baselineKeys.has(key)) added.push(snapshot[key]);
  }
  for (const key of baselineKeys) {
    if (!currentKeys.has(key)) fixed.push(baseline[key]);
  }

  return { added, fixed, presentCount: currentKeys.size };
}
