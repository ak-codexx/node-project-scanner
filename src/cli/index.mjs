import path from 'path';
import { Command } from 'commander';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { buildProjects, findProject } from '../scanner.mjs';
import { launchProject } from '../runner.mjs';
import { hasScript, canRunAction, ACTION, actionLabel } from '../project.mjs';
import { APP } from '../constants.mjs';
import { buildExcludeSet, parseExcludeList } from '../utils.mjs';
import { runInteractive } from '../ui/router.mjs';
import { printProjectTable, formatAnsiDetails } from '../ui/format.mjs';
import { MSG, msgEmpty, msgNonInteractiveTip } from '../messages.mjs';
import { R, fg, DIM } from '../theme.mjs';
import { getMemoryInfo, getMemoryGb, setMemoryGb, resetMemoryGb, clampMemoryGb } from '../memory.mjs';
import { getDefaultUi, setDefaultUi } from '../config.mjs';
import {
  createSslCertificate,
  formatExpiry,
  formatSslResult,
  getSslExpiryInfo,
  parseExpiry,
  resetSslExpiry,
  setSslExpiry,
} from '../ssl.mjs';
import { killPort, validatePort } from '../port.mjs';
import {
  msgPortAlreadyFree,
  msgPortKilled,
  msgPortKillFailed,
  msgPortKillNotFound,
} from '../messages.mjs';
import { runDoctor } from '../doctor.mjs';
import { runUpdate } from '../update.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(path.join(__dirname, '../../package.json'), 'utf8'));

function getProjects(dir, exclude) {
  const rootDir = path.resolve(dir || '.');
  const excludeSet = buildExcludeSet(exclude);
  const projects = buildProjects(rootDir, excludeSet);
  return { rootDir, excludeSet, projects };
}

export async function runCli(argv) {
  const program = new Command();

  program
    .name(APP.bin)
    .description(`${APP.name} — ${APP.tagline}`)
    .version(pkg.version)
    .option('--update', 'update nps to the latest npm version')
    .option('--doctor', 'check installation and environment health')
    .option('-e, --exclude <dirs>', 'comma-separated directories to exclude')
    .option('--no-tui', 'force ANSI menu instead of blessed TUI')
    .option('--json', 'output machine-readable JSON')
    .option('-m, --memory <gb>', 'Node.js heap memory in GB (safe limits apply)', parseFloat);

  program.hook('preAction', async () => {
    const opts = program.opts();
    if (opts.doctor) {
      process.exit(await runDoctor());
    }
    if (opts.update) {
      process.exit(await runUpdate());
    }
  });

  program
    .command('memory [gb]')
    .description('Show or set Node.js heap memory limit (GB)')
    .option('--reset', 'reset to device default')
    .action((gb, opts) => {
      const info = getMemoryInfo();

      if (opts.reset) {
        const val = resetMemoryGb();
        console.log(`\n  ${fg.green}Memory reset to device default: ${val} GB${R}\n`);
        return;
      }

      if (gb != null) {
        const val = setMemoryGb(clampMemoryGb(parseFloat(gb)));
        console.log(`\n  ${fg.green}Memory set to ${val} GB (${Math.round(val * 1024)} MB)${R}\n`);
        return;
      }

      console.log(`
  ${DIM}Device RAM:${R}      ${info.deviceGb} GB
  ${DIM}Safe range:${R}      ${info.minGb} – ${info.maxGb} GB
  ${DIM}Recommended:${R}     ${info.deviceDefault} GB
  ${DIM}Current heap:${R}    ${fg.cyan}${info.current} GB${R} (${info.currentMb} MB)
  ${DIM}Mode:${R}            ${info.isCustom ? 'custom' : 'auto (device default)'}
  ${DIM}Config:${R}          ${info.configPath}
`);
    });

  program
    .command('ssl-expiry [duration]')
    .description('Show or set default SSL certificate expiry (min 7 days; units: day, week, month, year)')
    .option('--reset', 'reset to built-in default (1 year)')
    .action((duration, opts) => {
      const info = getSslExpiryInfo();

      if (opts.reset) {
        const val = resetSslExpiry();
        console.log(`\n  ${fg.green}SSL expiry reset to default: ${formatExpiry(val)} (${val.days} days)${R}\n`);
        return;
      }

      if (duration != null) {
        const parsed = parseExpiry(duration);
        if (!parsed) {
          console.error(`\n  ${fg.red}Invalid expiry: ${duration}${R}`);
          console.error(`  ${DIM}Use units: day, week, month, year (min ${info.minDays} days)${R}\n`);
          process.exit(1);
        }
        const val = setSslExpiry(parsed);
        console.log(`\n  ${fg.green}Default SSL expiry set to ${formatExpiry(val)} (${val.days} days)${R}\n`);
        return;
      }

      console.log(`
  ${DIM}Built-in default:{R}  ${formatExpiry(info.defaultExpiry)}
  ${DIM}Current default:{R}  ${fg.cyan}${formatExpiry(info.current)}${R} (${info.current.days} days)
  ${DIM}Minimum:{R}          ${info.minDays} days
  ${DIM}Units:{R}            ${info.units.join(', ')}
  ${DIM}Mode:{R}             ${info.isCustom ? 'custom' : 'built-in default'}
  ${DIM}Config:{R}           ${info.configPath}
`);
    });

  program
    .command('ssl <project> [dir]')
    .description('Create or renew a local HTTPS certificate in <project>/certs/')
    .option('-e, --expiry <duration>', 'certificate lifetime, e.g. "30 day", "2 week", "1 year"')
    .option('-f, --force', 'replace existing certificate files')
    .action(async (project, dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const { projects } = getProjects(dir, parseExcludeList(global.exclude));
      const proj = findProject(projects, project);

      if (!proj) {
        console.error(`\n  ${MSG.projectNotFound(project)}${R}\n`);
        process.exit(1);
      }

      let expiry = null;
      if (opts.expiry != null) {
        expiry = parseExpiry(opts.expiry);
        if (!expiry) {
          const info = getSslExpiryInfo();
          console.error(`\n  ${fg.red}Invalid expiry: ${opts.expiry}${R}`);
          console.error(`  ${DIM}Use units: day, week, month, year (min ${info.minDays} days)${R}\n`);
          process.exit(1);
        }
      }

      const result = await createSslCertificate(proj.dir, { expiry, force: opts.force });
      if (!result.ok) {
        console.error(`\n  ${fg.red}${result.error}${R}\n`);
        process.exit(1);
      }

      console.log(`\n  ${fg.green}${formatSslResult(result)}${R}\n`);
      process.exit(0);
    });

  program
    .command('scan [dir]')
    .description('Scan directory — interactive picker in terminal, or table with --list-only')
    .option('--list-only', 'print table only, do not open interactive picker')
    .action(async (dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const exclude = parseExcludeList(global.exclude);
      const rootDir = path.resolve(dir || '.');
      const excludeSet = buildExcludeSet(exclude);
      const isInteractiveTerminal = process.stdin.isTTY && process.stdout.isTTY;
      const wantsPicker = isInteractiveTerminal && !opts.listOnly && !global.json;

      if (wantsPicker) {
        const code = await runInteractive(rootDir, excludeSet, { noTui: global.noTui });
        if (code != null) process.exit(code);
        return;
      }

      const { projects } = getProjects(dir, exclude);

      if (global.json) {
        console.log(JSON.stringify(projects, null, 2));
        return;
      }

      if (projects.length === 0) {
        console.log(msgEmpty());
        return;
      }

      printProjectTable(projects, rootDir);

      if (!isInteractiveTerminal) {
        console.log(msgNonInteractiveTip());
      }
    });

  program
    .command('list [dir]')
    .description('List projects as JSON')
    .action((dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const { projects } = getProjects(dir, parseExcludeList(global.exclude));
      console.log(JSON.stringify(projects, null, 2));
    });

  program
    .command('info <project> [dir]')
    .description('Show metadata for a project')
    .action((project, dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const { projects } = getProjects(dir, parseExcludeList(global.exclude));
      const proj = findProject(projects, project);

      if (!proj) {
        console.error(`\n  ${MSG.projectNotFound(project)}${R}\n`);
        process.exit(1);
      }

      if (global.json) {
        console.log(JSON.stringify(proj, null, 2));
        return;
      }

      console.log(formatAnsiDetails(proj));
    });

  program
    .command('kill-port <port>')
    .description('Free a port by terminating the process listening on it')
    .action(async (portArg) => {
      const port = validatePort(portArg);
      if (port == null) {
        console.error(`\n  ${fg.red}Invalid port: ${portArg}${R}\n`);
        process.exit(1);
      }

      const result = await killPort(port);

      if (result.wasFree) {
        console.log(`\n  ${msgPortAlreadyFree(port)}\n`);
        process.exit(0);
      }

      if (result.killed.length === 0) {
        console.error(`\n  ${msgPortKillNotFound(port)}\n`);
        process.exit(1);
      }

      console.log(`\n  ${msgPortKilled(port, result.killed)}`);
      if (!result.nowFree) {
        console.log(`  ${msgPortKillFailed(port)}`);
      }
      console.log('');
      process.exit(result.nowFree ? 0 : 1);
    });

  program
    .command('run <project> [dir]')
    .description('Run a script for a project (dev, start, test, lint, ci, …)')
    .option('-s, --script <name>', 'script to run', 'dev')
    .option('-p, --port <number>', 'port override (dev/start only)', parseInt)
    .option('--kill-port', 'kill any process using the target port before launch')
    .action(async (project, dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const { projects } = getProjects(dir, parseExcludeList(global.exclude));
      const proj = findProject(projects, project);

      if (!proj) {
        console.error(`\n  ${MSG.projectNotFound(project)}${R}\n`);
        process.exit(1);
      }

      const script = opts.script === 'install' ? ACTION.INSTALL
        : opts.script === 'reinit' ? ACTION.REINIT
        : opts.script === 'ci' ? ACTION.CI
        : opts.script;

      if (!canRunAction(proj, script)) {
        console.error(`\n  ${MSG.noScript(actionLabel(script))}${R}\n`);
        process.exit(1);
      }

      const memoryGb = global.memory ?? getMemoryGb();
      const code = await launchProject(proj, script, {
        port: opts.port,
        memoryGb,
        killPort: opts.killPort,
      });
      process.exit(code);
    });

  program
    .command('install <project> [dir]')
    .description('Install dependencies for a project')
    .action(async (project, dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const { projects } = getProjects(dir, parseExcludeList(global.exclude));
      const proj = findProject(projects, project);

      if (!proj) {
        console.error(`\n  ${MSG.projectNotFound(project)}${R}\n`);
        process.exit(1);
      }

      const memoryGb = global.memory ?? getMemoryGb();
      const code = await launchProject(proj, ACTION.INSTALL, { memoryGb });
      process.exit(code);
    });

  program
    .command('reinit <project> [dir]')
    .description('Remove node_modules, build artifacts, and reinstall dependencies')
    .action(async (project, dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const { projects } = getProjects(dir, parseExcludeList(global.exclude));
      const proj = findProject(projects, project);

      if (!proj) {
        console.error(`\n  ${MSG.projectNotFound(project)}${R}\n`);
        process.exit(1);
      }

      const memoryGb = global.memory ?? getMemoryGb();
      const code = await launchProject(proj, ACTION.REINIT, { memoryGb });
      process.exit(code);
    });

  program
    .command('build <project> [dir]')
    .description('Run build script for a project')
    .action(async (project, dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const { projects } = getProjects(dir, parseExcludeList(global.exclude));
      const proj = findProject(projects, project);

      if (!proj) {
        console.error(`\n  ${MSG.projectNotFound(project)}${R}\n`);
        process.exit(1);
      }

      if (!hasScript(proj, 'build')) {
        console.error(`\n  ${MSG.noScript('build')}${R}\n`);
        process.exit(1);
      }

      const memoryGb = global.memory ?? getMemoryGb();
      const code = await launchProject(proj, 'build', { memoryGb });
      process.exit(code);
    });

  program
    .command('default-ui [ui]')
    .description('Show or set the default UI used by `nps` (web|tui)')
    .action((ui, opts, cmd) => {
      const current = getDefaultUi();

      if (ui == null) {
        console.log(`\n  ${DIM}Default UI:${R}  ${fg.cyan}${current}${R}  (${current === 'web' ? 'browser dashboard' : 'terminal UI'})`);
        console.log(`  ${DIM}Change:${R}     ${fg.green}nps default-ui web${R} | ${fg.green}nps default-ui tui${R}\n`);
        return;
      }

      const value = ui === 'dashboard' ? 'web' : ui.toLowerCase();
      if (value !== 'web' && value !== 'tui') {
        console.error(`\n  ${fg.red}Invalid UI: ${ui}${R} (use "web" or "tui")\n`);
        process.exit(1);
      }

      const set = setDefaultUi(value);
      console.log(`\n  ${fg.green}Default UI set to ${set}${R} (${set === 'web' ? 'browser dashboard' : 'terminal UI'})\n`);
    });

  program
    .command('web [dir]', { isDefault: true })
    .alias('dashboard')
    .description('Launch the project analytics dashboard in your browser (default)')
    .option('-p, --port <number>', 'dashboard port (default: first free port)', parseInt)
    .option('--no-open', 'do not open the browser automatically')
    .action(async (dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const rootDir = path.resolve(dir || '.');
      const excludeSet = buildExcludeSet(parseExcludeList(global.exclude));

      const explicit = (process.argv.slice(2) || []).some((a) => a === 'web' || a === 'dashboard');
      if (!explicit && getDefaultUi() === 'tui') {
        const code = await runInteractive(rootDir, excludeSet, { noTui: global.noTui });
        if (code != null) process.exit(code);
        return;
      }

      const { startDashboard } = await import('../web/server.mjs');
      try {
        const { url, port } = await startDashboard({ rootDir, excludeSet, port: opts.port, open: opts.open });
        console.log(`\n  ${fg.green}${APP.displayName} dashboard${R} → ${fg.cyan}${url}${R}`);
        console.log(`  ${DIM}Scanning:${R} ${rootDir}  ·  ${DIM}port:${R} ${port}  ·  ${DIM}default UI:${R} ${getDefaultUi()}  ·  ${DIM}press Ctrl+C to stop${R}\n`);
        console.log(`  ${DIM}Tip:${R} change the default with ${fg.green}nps default-ui tui${R}${R}\n`);
      } catch (err) {
        console.error(`\n  ${fg.red}Dashboard failed: ${err.message}${R}\n`);
        process.exit(1);
      }
    });

  program
    .command('tui [dir]')
    .alias('interactive')
    .alias('ui')
    .description('Launch the terminal project scanner')
    .action(async (dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const rootDir = path.resolve(dir || '.');
      const excludeSet = buildExcludeSet(parseExcludeList(global.exclude));
      const code = await runInteractive(rootDir, excludeSet, { noTui: global.noTui });
      if (code != null) process.exit(code);
    });

  program
    .command('analyze [dir]')
    .description('Analyze a project: dependencies, security, dead code, architecture, performance, health score')
    .option('--all', 'analyze every project found in the directory tree')
    .option('--json', 'output the full report as JSON')
    .option('--sarif', 'output a SARIF 2.1.0 report')
    .option('-s, --severity <level>', 'only report findings at or above this severity (info|low|medium|high|critical)')
    .option('-c, --categories <list>', 'only report findings in these categories (deps,security,deadcode,architecture,performance)')
    .option('--baseline', 'compare findings against the stored baseline')
    .option('--baseline-write [file]', 'write (or update) a baseline file and exit')
    .option('--network', 'run npm audit against the registry for known vulnerabilities')
    .option('--fail-on <severity>', 'exit 1 if any reported finding is at or above this severity')
    .action(async (dir, opts, cmd) => {
      const global = cmd.parent.opts();
      const rootDir = path.resolve(dir || '.');
      const excludeSet = buildExcludeSet(parseExcludeList(global.exclude));

      const { analyzeDir, applyBaselineToResult } = await import('../analysis/index.mjs');
      const { buildReport, toJson, toSarif, formatText } = await import('../analysis/report.mjs');
      const { isValidSeverity, severityRank } = await import('../analysis/severity.mjs');
      const { Findings } = await import('../analysis/findings.mjs');

      let minRank = 0;
      if (opts.severity != null) {
        if (!isValidSeverity(opts.severity)) {
          console.error(`\n  ${fg.red}Invalid severity: ${opts.severity}${R} (info|low|medium|high|critical)\n`);
          process.exit(2);
        }
        minRank = severityRank(opts.severity);
      }

      const categories = opts.categories
        ? opts.categories.split(',').map((s) => s.trim()).filter(Boolean)
        : null;

      let results;
      try {
        results = await analyzeDir(rootDir, {
          all: opts.all,
          excludeSet,
          runAudit: opts.network,
        });
      } catch (err) {
        console.error(`\n  ${fg.red}Analysis failed: ${err.message}${R}\n`);
        process.exit(2);
      }

      if (results.length === 0) {
        console.log(`\n  ${fg.yellow}No projects found to analyze.${R}\n`);
        process.exit(0);
      }

      let failSeverityRank = -1;
      if (opts.failOn != null) {
        if (!isValidSeverity(opts.failOn)) {
          console.error(`\n  ${fg.red}Invalid --fail-on severity: ${opts.failOn}${R}\n`);
          process.exit(2);
        }
        failSeverityRank = severityRank(opts.failOn);
      }

      const reports = [];
      let exitCode = 0;
      const isJson = Boolean(opts.json) || Boolean(global.json);

      for (const result of results) {
        let r = result;
        if (opts.baseline || opts.baselineWrite != null) {
          r = applyBaselineToResult(r, {
            baselinePath: typeof opts.baselineWrite === 'string' ? opts.baselineWrite : null,
            write: opts.baselineWrite != null,
          });
        }

        const filtered = new Findings();
        for (const item of r.findings.list) {
          if (severityRank(item.severity) < minRank) continue;
          if (categories && !categories.includes(item.category)) continue;
          filtered.add(item);
        }
        filtered.sort();

        const report = buildReport({
          project: r.project,
          packageJson: r.packageJson,
          findings: filtered,
          metrics: r.metrics,
          score: r.score,
          baseline: r.baseline,
        });
        reports.push(report);

        if (failSeverityRank >= 0) {
          for (const item of filtered.list) {
            if (severityRank(item.severity) >= failSeverityRank) {
              exitCode = 1;
              break;
            }
          }
        }
        if (exitCode === 1) break;
      }

      if (isJson) {
        console.log(JSON.stringify(reports.length === 1 ? reports[0] : reports, null, 2));
      } else if (opts.sarif) {
        const sarif = {
          $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
          version: '2.1.0',
          runs: reports.map((r) => toSarif(r).runs[0]),
        };
        console.log(JSON.stringify(sarif, null, 2));
      } else {
        for (const report of reports) {
          console.log(formatText(report));
        }
      }

      process.exit(exitCode);
    });

  await program.parseAsync(argv);
}
