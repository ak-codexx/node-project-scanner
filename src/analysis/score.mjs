import { severityWeight } from './severity.mjs';
import { CATEGORY_KEYS, CATEGORY_WEIGHT } from './rules.mjs';

export function gradeFor(score) {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

export function computeScore(findings) {
  const byCategory = findings.byCategory();
  const categoryScores = {};
  let weightSum = 0;
  let weightedSum = 0;

  for (const category of CATEGORY_KEYS) {
    const items = byCategory[category] || [];
    let score = 100;
    for (const item of items) score -= severityWeight(item.severity);
    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    categoryScores[category] = clamped;

    const weight = CATEGORY_WEIGHT[category] || 1;
    weightSum += weight;
    weightedSum += clamped * weight;
  }

  const total = Math.round(weightedSum / weightSum);
  return {
    total,
    grade: gradeFor(total),
    categories: categoryScores,
    penalties: Object.fromEntries(
      CATEGORY_KEYS.map((category) => [category, 100 - categoryScores[category]])
    ),
  };
}
