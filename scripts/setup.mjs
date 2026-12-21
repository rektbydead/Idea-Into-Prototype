#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const USAGE = `Usage:
  node scripts/setup.mjs [--check] [--skip-browsers]

Prepares the repository for use: dependencies, the Playwright Chromium, and a
verification of the browser MCP servers.

  --check          Only diagnose; install nothing.
  --skip-browsers  Do not install or verify the Playwright Chromium.`;

const args = new Set(process.argv.slice(2));
const checkOnly = args.has('--check');
const skipBrowsers = args.has('--skip-browsers');
const known = new Set(['--check', '--skip-browsers', '--help', '-h']);
const unknown = [...args].filter((arg) => !known.has(arg));

if (args.has('--help') || args.has('-h')) {
  console.log(USAGE);
  process.exit(0);
}
if (unknown.length) {
  console.error(`Unknown option(s): ${unknown.join(', ')}\n`);
  console.error(USAGE);
  process.exit(2);
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';
const npm = isWindows ? 'npm.cmd' : 'npm';
const npx = isWindows ? 'npx.cmd' : 'npx';

const failures = [];
const warnings = [];

function note(message) {
  console.log(`- ${message}`);
}

function fail(message) {
  failures.push(message);
  console.log(`  FAIL ${message}`);
}

function warn(message) {
  warnings.push(message);
  console.log(`  WARN ${message}`);
}

function run(command, commandArgs, label) {
  console.log(`\n> ${label}`);
  const result = spawnSync(command, commandArgs, {
    cwd: root,
    stdio: 'inherit',
    shell: isWindows,
  });
  if (result.error) {
    fail(`${label}: ${result.error.message}`);
    return false;
  }
  if (result.status !== 0) {
    fail(`${label} exited with code ${result.status}`);
    return false;
  }
  return true;
}

console.log(`Idea Into Prototype setup${checkOnly ? ' (check only)' : ''}`);
console.log(`Repository: ${root}\n`);

// Node version
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor >= 22) {
  note(`Node.js ${process.versions.node}`);
} else {
  fail(`Node.js 22+ is required (found ${process.versions.node}).`);
}

// OpenCode CLI
const opencode = spawnSync('opencode', ['--version'], {
  cwd: root,
  encoding: 'utf8',
  shell: isWindows,
});
if (opencode.status === 0) {
  note(`OpenCode ${String(opencode.stdout).trim()}`);
} else {
  warn('OpenCode CLI not found. Install it from https://opencode.ai before using the template.');
}

// Dependencies
if (!existsSync(resolve(root, 'node_modules'))) {
  if (checkOnly) {
    fail('node_modules is missing. Run npm install (or npm run setup).');
  } else {
    run(npm, ['install'], 'npm install');
  }
} else {
  note('node_modules present');
}

// Playwright Chromium
if (skipBrowsers) {
  note('Browser install skipped (--skip-browsers)');
} else if (!checkOnly) {
  run(npx, ['playwright', 'install', 'chromium'], 'npx playwright install chromium');
}

// MCP binaries (these checks also verify the browser executable)
for (const [label, script] of [
  ['Playwright MCP', 'scripts/pw-mcp.mjs'],
  ['Chrome DevTools MCP', 'scripts/cdp-mcp.mjs'],
]) {
  const result = spawnSync(process.execPath, [script, '--check'], {
    cwd: root,
    encoding: 'utf8',
  });
  if (result.status === 0) {
    for (const line of String(result.stdout).trim().split('\n')) note(line);
  } else {
    const message = `${label} check failed:\n${String(result.stdout || result.stderr).trim()}`;
    if (skipBrowsers) warn(message);
    else fail(message);
  }
}

const od = spawnSync(process.execPath, ['scripts/od-mcp.mjs', '--check'], {
  cwd: root,
  encoding: 'utf8',
});
if (od.status === 0) {
  note('OpenDesign MCP wrapper OK');
} else {
  warn('OpenDesign is not reachable. Start the OpenDesign desktop app to use the prototype phase.');
}

// Summary
console.log('\nSummary');
if (failures.length === 0) {
  console.log('- Ready.');
} else {
  console.log(`- ${failures.length} blocking issue(s):`);
  for (const failure of failures) console.log(`  - ${failure}`);
}
if (warnings.length) {
  console.log(`- ${warnings.length} warning(s):`);
  for (const warning of warnings) console.log(`  - ${warning}`);
}

if (failures.length === 0 && !checkOnly) {
  console.log('\nNext steps:');
  console.log('  1. opencode mcp list');
  console.log('  2. node scripts/new-idea.mjs "<Idea name>"');
  console.log('  3. Open OpenCode here and ask the swarm orchestrator to run the idea.');
}

process.exit(failures.length === 0 ? 0 : 1);
