import { APP } from '../constants.mjs';
import { R, B, DIM, fg } from '../theme.mjs';
import { RANK, isValidSeverity } from './severity.mjs';
import { CATEGORIES, CATEGORY_KEYS, getRule } from './rules.mjs';

const SEV_COLOR = {
  critical: fg.red,
  high: fg.bred,
  medium: fg.yellow,
  low: fg.gray,
  info: DIM,
};

const SEV_ICON = {
  critical: '🛑',
  high: '⛔',
  medium: '⚠',
  low: '○',
  info: '·',
};

const SARIF_LEVEL = {
  critical: 'error',
  high: 'error',
  medium: 'warning',
  low: 'note',
  info: 'note',
};

export function buildReport({ project, packageJson, findings, metrics, score, baseline, createdAt = new Date().toISOString() }) {
  const countBySeverity = findings.countBySeverity();
  const countByCategory = findings.countByCategory();

  return {
    schema: 'nps.analysis.v1',
    tool: { name: APP.name, version: APP.version },
    createdAt,
    project: {
      name: project.name,
      version: project.version,
      dir: project.dir,
      relDir: project.relDir,
    },
    summary: {
      score: score.total,
      grade: score.grade,
      totalFindings: findings.total,
      maxSeverity: findings.maxSeverity(),
      bySeverity: countBySeverity,
      byCategory: countByCategory,
    },
    metrics,
    findings: findings.list,
    baseline: baseline || null,
  };
}

export function toJson(report) {
  return JSON.stringify(report, null, 2);
}

export function severityOf(item) {
  return isValidSeverity(item.severity) ? item.severity : 'low';
}

export function toSarif(report) {
  const usedRules = new Map();
  for (const item of report.findings) {
    if (!usedRules.has(item.ruleId)) {
      const rule = getRule(item.ruleId) || {};
      usedRules.set(item.ruleId, {
        id: item.ruleId,
        name: rule.name || item.ruleId,
        shortDescription: { text: rule.description || item.message },
        defaultConfiguration: { level: SARIF_LEVEL[item.severity] || 'note' },
      });
    }
  }

  const results = report.findings.map((item) => {
    const result = {
      ruleId: item.ruleId,
      level: SARIF_LEVEL[severityOf(item)] || 'note',
      message: { text: item.message },
    };
    if (item.file) {
      const location = {
        physicalLocation: {
          artifactLocation: { uri: item.file.replace(/\\/g, '/') },
        },
      };
      if (item.line != null) location.physicalLocation.region = { startLine: item.line };
      result.locations = [location];
    }
    return result;
  });

  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: APP.name,
            version: APP.version,
            informationUri: 'https://github.com/',
            rules: [...usedRules.values()],
          },
        },
        results,
        properties: {
          score: report.summary.score,
          grade: report.summary.grade,
          projectName: report.project.name,
        },
      },
    ],
  };
}

export function formatText(report, { width = 100 } = {}) {
  const lines = [];
  const { summary, project } = report;

  const sep = '─'.repeat(Math.min(width, 72));

  lines.push('');
  lines.push(`  ${fg.cyan}${sep}${R}`);
  lines.push(`  ${B}  🔍 ${APP.name} Analysis${R}  ${DIM}${project.name}${R} ${DIM}v${project.version}${R}`);
  lines.push(`  ${fg.cyan}${sep}${R}`);
  lines.push(`  ${DIM}Folder:${R}  ${project.dir}`);
  lines.push(`  ${DIM}Score:${R}   ${scoreColor(summary.grade)}${summary.score}/100 (${summary.grade})${R}`);
  lines.push(`  ${DIM}Issues:${R}  ${summary.totalFindings} total · ${formatSeverityCounts(summary.bySeverity)}`);
  lines.push(`  ${fg.cyan}${sep}${R}`);
  lines.push('');

  for (const category of CATEGORY_KEYS) {
    const items = report.findings.filter((f) => f.category === category);
    if (items.length === 0) continue;
    const label = CATEGORIES[category].label;
    lines.push(`  ${B}${label}${R} (${items.length})`);
    lines.push('');
    for (const item of items) {
      const sev = severityOf(item);
      const rank = RANK[sev];
      const tag = `${SEV_ICON[sev]} ${sev.toUpperCase()}`;
      const loc = item.file ? ` ${DIM}${item.file}${item.line != null ? `:${item.line}` : ''}${R}` : '';
      lines.push(`  ${SEV_COLOR[sev]}${tag}${R}  ${item.message}${loc}`);
      if (item.suggestion) {
        lines.push(`        ${DIM}→ ${item.suggestion}${R}`);
      }
      lines.push('');
    }
  }

  if (summary.totalFindings === 0) {
    lines.push(`  ${fg.green}No issues found. 🎉${R}`);
    lines.push('');
  }

  if (report.baseline) {
    lines.push(`  ${DIM}Baseline:${R} ${report.baseline.path} · ${report.baseline.added.length} new · ${report.baseline.fixed.length} fixed`);
    lines.push('');
  }

  return lines.join('\n');
}

function scoreColor(grade) {
  if (grade === 'A') return fg.bgreen;
  if (grade === 'B') return fg.green;
  if (grade === 'C') return fg.yellow;
  if (grade === 'D') return fg.magenta;
  return fg.red;
}

function formatSeverityCounts(bySeverity) {
  const parts = [];
  for (const sev of ['critical', 'high', 'medium', 'low', 'info']) {
    const n = bySeverity[sev] || 0;
    if (n > 0) parts.push(`${SEV_COLOR[sev]}${n} ${sev}${R}`);
  }
  return parts.length ? parts.join(' · ') : `${DIM}none${R}`;
}

export function formatSummary(report) {
  return `${report.summary.score}/100 ${report.summary.grade} · ${report.summary.totalFindings} finding(s)`;
}
