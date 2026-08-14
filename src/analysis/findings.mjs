import { RANK, isValidSeverity, clampSeverity } from './severity.mjs';
import { RULES, CATEGORIES, CATEGORY_KEYS } from './rules.mjs';

export function normalizeFinding(input) {
  const rule = RULES[input.ruleId];
  const severity = isValidSeverity(input.severity) ? input.severity : (rule?.severity || 'low');

  return {
    ruleId: input.ruleId,
    category: input.category || rule?.category || 'deps',
    severity,
    message: input.message || rule?.name || input.ruleId,
    file: input.file || null,
    line: input.line ?? null,
    code: input.code ?? null,
    suggestion: input.suggestion || rule?.description || null,
    data: input.data ?? null,
  };
}

export function fingerprint(finding) {
  return [finding.ruleId, finding.file, finding.message].join('|');
}

export class Findings {
  constructor() {
    this.items = [];
  }

  add(input) {
    const finding = normalizeFinding(input);
    this.items.push(finding);
    return finding;
  }

  addMany(inputs) {
    for (const input of inputs) this.add(input);
  }

  get list() {
    return this.items;
  }

  sort() {
    this.items.sort((a, b) => {
      const byRank = RANK[b.severity] - RANK[a.severity];
      if (byRank !== 0) return byRank;
      const byCat = CATEGORY_KEYS.indexOf(a.category) - CATEGORY_KEYS.indexOf(b.category);
      if (byCat !== 0) return byCat;
      return (a.file || '').localeCompare(b.file || '') || a.message.localeCompare(b.message);
    });
    return this.items;
  }

  byCategory() {
    const out = {};
    for (const category of CATEGORY_KEYS) out[category] = [];
    for (const item of this.items) {
      (out[item.category] ||= []).push(item);
    }
    return out;
  }

  countBySeverity() {
    const out = { info: 0, low: 0, medium: 0, high: 0, critical: 0 };
    for (const item of this.items) {
      const sev = isValidSeverity(item.severity) ? item.severity : 'low';
      out[sev] += 1;
    }
    return out;
  }

  countByCategory() {
    const out = {};
    for (const category of CATEGORY_KEYS) out[category] = 0;
    for (const item of this.items) out[item.category] = (out[item.category] || 0) + 1;
    return out;
  }

  get total() {
    return this.items.length;
  }

  maxSeverity() {
    let max = 'info';
    for (const item of this.items) {
      if (RANK[item.severity] > RANK[max]) max = item.severity;
    }
    return max;
  }

  filter({ minSeverity, categories } = {}) {
    const minRank = minSeverity ? RANK[clampSeverity(minSeverity)] : 0;
    const catSet = categories && categories.length ? new Set(categories) : null;
    return this.items.filter(
      (item) => RANK[item.severity] >= minRank && (!catSet || catSet.has(item.category))
    );
  }

  dedupe() {
    const seen = new Set();
    this.items = this.items.filter((item) => {
      const key = fingerprint(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return this.items;
  }
}
