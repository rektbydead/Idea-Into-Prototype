#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);

const USAGE = `Usage:
  node scripts/pw-mcp.mjs [--check] [playwright-mcp options]

Starts the Playwright MCP server with the Chromium that Playwright installed,
and allows opening the local prototype through file:// URLs.

  --check   Print the resolved versions and paths, then exit.`;

const args = process.argv.slice(2);
const check = args.includes('--check');

const packageJsonPath = require.resolve('@playwright/mcp/package.json');
const packageJson = require('@playwright/mcp/package.json');
const binEntry =
  typeof packageJson.bin === 'string' ? packageJson.bin : packageJson.bin?.['playwright-mcp'];
if (!binEntry) {
  console.error('@playwright/mcp does not expose a playwright-mcp binary.');
  process.exit(1);
}
const serverBin = resolve(dirname(packageJsonPath), binEntry);
const chromePath = chromium.executablePath();

if (check) {
  console.log(`@playwright/mcp: ${packageJson.version}`);
  console.log(`server: ${serverBin}`);
  console.log(`server exists: ${existsSync(serverBin)}`);
  console.log(`browser: ${chromePath}`);
  console.log(`browser exists: ${existsSync(chromePath)}`);
  process.exit(existsSync(serverBin) && existsSync(chromePath) ? 0 : 1);
}

if (args.includes('--help') || args.includes('-h')) {
  console.log(USAGE);
  process.exit(0);
}

if (!existsSync(serverBin)) {
  console.error(`Playwright MCP server not found at ${serverBin}. Run npm install.`);
  process.exit(1);
}
if (!existsSync(chromePath)) {
  console.error(`Chromium not found at ${chromePath}. Run "npx playwright install chromium".`);
  process.exit(1);
}

const defaults = [
  '--headless',
  '--isolated',
  '--allow-unrestricted-file-access',
  '--viewport-size', '1440x900',
  '--output-dir', '.playwright-mcp',
  '--idle-timeout', '600000',
];

const child = spawn(
  process.execPath,
  [serverBin, '--executable-path', chromePath, ...defaults, ...args.filter((arg) => arg !== '--check')],
  { stdio: 'inherit', env: process.env },
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}

child.on('error', (error) => {
  console.error(`Failed to start Playwright MCP: ${error.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
