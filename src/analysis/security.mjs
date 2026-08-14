import { execFile } from 'node:child_process';

const DANGEROUS_PATTERNS = [
  { re: /\brm\s+(?:-[a-zA-Z]*[rf][a-zA-Z]*\s*)+/i, label: 'recursive force delete (rm -rf)' },
  { re: /\brm\s+-[a-zA-Z]*r[a-zA-Z]*\s/i, label: 'recursive delete (rm -r)' },
  { re: /\b(?:rmdir|del)\s+\/s/i, label: 'recursive delete' },
  { re: /\b(curl|wget)\b[^|&]*\|\s*(sh|bash)\b/i, label: 'remote script piped to shell' },
  { re: /\b(sudo|pkexec)\b/i, label: 'privilege escalation (sudo)' },
  { re: /\bchmod\s+(?:-R\s+)?7{3,}/i, label: 'world-writable chmod 777' },
  { re: /:\(\)\s*\{\s*:\|\s*:\s*&\s*\}\s*:/, label: 'fork bomb' },
  { re: /\b>\s*\/dev\/(sda|sdb|hda)\b/, label: 'raw disk write' },
  { re: /\bmkfs\b/, label: 'filesystem format' },
];

const INSTALL_SCRIPTS = ['preinstall', 'install', 'postinstall'];
const SKIP_SCRIPTS = new Set(['dev', 'start', 'build', 'test', 'lint', 'preview', 'typecheck']);

export function runNpmAudit(dir) {
  return new Promise((resolve, reject) => {
    execFile(
      process.platform === 'win32' ? 'npm.cmd' : 'npm',
      ['audit', '--json'],
      { cwd: dir, windowsHide: true, timeout: 90000 },
      (err, stdout) => {
        if (stdout) {
          try {
            resolve(JSON.parse(stdout));
            return;
          } catch {
            /* fall through to reject */
          }
        }
        reject(err || new Error('npm audit produced no parseable output'));
      }
    );
  });
}

export function analyzeSecurity({ packageJson, sourceFiles = [] }) {
  const findings = [];

  const scripts = packageJson.scripts || {};
  for (const [name, cmd] of Object.entries(scripts)) {
    if (typeof cmd !== 'string' || cmd.length === 0) continue;

    if (INSTALL_SCRIPTS.includes(name)) {
      findings.push({
        ruleId: 'sec-install-script',
        message: `Script "${name}" runs during install: ${cmd.slice(0, 80)}${cmd.length > 80 ? '…' : ''}`,
        suggestion: 'Only use install scripts when absolutely necessary; audit them for supply-chain risk.',
        data: { name, command: cmd },
      });
      continue;
    }

    if (SKIP_SCRIPTS.has(name)) continue;
    for (const p of DANGEROUS_PATTERNS) {
      if (p.re.test(cmd)) {
        findings.push({
          ruleId: 'sec-dangerous-script',
          message: `Script "${name}" contains ${p.label}: ${cmd.slice(0, 100)}${cmd.length > 100 ? '…' : ''}`,
          suggestion: 'Remove destructive commands from package scripts or gate them behind explicit flags.',
          data: { name, command: cmd, pattern: p.label },
        });
        break;
      }
    }
  }

  if (!packageJson.engines || Object.keys(packageJson.engines).length === 0) {
    findings.push({
      ruleId: 'sec-no-engines',
      message: 'package.json does not declare a Node engine range.',
      suggestion: 'Add an "engines" field (e.g. "node": ">=18") to pin supported versions.',
    });
  }

  const evalPatterns = [
    { re: /\beval\s*\(/, label: 'eval(' },
    { re: /\bnew\s+Function\s*\(/, label: 'new Function(' },
  ];

  for (const file of sourceFiles) {
    if (!file.content) continue;
    for (const p of evalPatterns) {
      if (p.re.test(file.content)) {
        findings.push({
          ruleId: 'sec-unsafe-pattern',
          message: `${p.label} found in ${file.rel}`,
          suggestion: 'Avoid dynamic code evaluation; use safe parsers or explicit allowlists.',
          file: file.rel,
          code: p.label,
        });
        break;
      }
    }
  }

  return findings;
}

export function mapAuditVulnerabilities(auditJson) {
  const findings = [];
  if (!auditJson || !auditJson.vulnerabilities) return findings;

  const sevMap = { critical: 'critical', high: 'high', moderate: 'medium', low: 'low', info: 'info' };

  for (const [name, info] of Object.entries(auditJson.vulnerabilities)) {
    if (!info || info.severity === 'info' || info.via == null) continue;
    if (info.isDirect === false && info.severity !== 'critical') continue;

    const advisoryCount = Array.isArray(info.via) ? info.via.filter((v) => v && typeof v === 'object').length : 0;
    findings.push({
      ruleId: 'sec-npm-audit',
      severity: sevMap[info.severity] || 'high',
      message: `Vulnerability in "${name}" (${info.severity}, ${info.range || '?'}) — ${info.title || advisoryCount + ' advisory(ies)'}.`,
      suggestion: info.fixAvailable?.isSemVerMajor
        ? 'Update to the fixed major version; review breaking changes.'
        : 'Run the package manager audit fix to upgrade to a patched version.',
      data: { name, severity: info.severity, range: info.range, title: info.title, isDirect: info.isDirect },
    });
  }

  return findings;
}
