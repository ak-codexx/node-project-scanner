export const SEVERITIES = ['info', 'low', 'medium', 'high', 'critical'];

export const RANK = {
  info: 0,
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export function severityRank(severity) {
  return RANK[severity] ?? 0;
}

export function maxSeverity(a, b) {
  return severityRank(a) >= severityRank(b) ? a : b;
}

export function isValidSeverity(value) {
  return Object.prototype.hasOwnProperty.call(RANK, value);
}

export function clampSeverity(value) {
  return isValidSeverity(value) ? value : 'info';
}

export function severityWeight(severity) {
  switch (severity) {
    case 'critical': return 15;
    case 'high': return 10;
    case 'medium': return 5;
    case 'low': return 2;
    default: return 0;
  }
}
