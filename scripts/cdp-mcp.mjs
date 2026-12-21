#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);

const USAGE = `Usage:
  node scripts/cdp-mcp.mjs [--check] [chrome-devtools-mcp options]

Starts the Chrome DevTools MCP server using the Chromium that Playwright
installed. Set CDP_CHROME_PATH to point it at a Google Chrome binary instead
(the officially supported browser).

  --check   Print the resolved versions and paths, then exit.`;

const args = process.argv.slice(2);
const check = args.includes('--check');

const packageJsonPath = require.resolve('chrome-devtools-mcp/package.json');
const packageJson = require('chrome-devtools-mcp/package.json');
const binEntry =
  typeof packageJson.bin === 'string'
    ? packageJson.bin
    : packageJson.bin?.['chrome-devtools-mcp'];
if (!binEntry) {
  console.error('chrome-devtools-mcp does not expose a chrome-devtools-mcp binary.');
  process.exit(1);
}
const serverBin = resolve(dirname(packageJsonPath), binEntry);
const chromePath = process.env.CDP_CHROME_PATH || chromium.executablePath();

if (check) {
  console.log(`chrome-devtools-mcp: ${packageJson.version}`);
  console.log(`server: ${serverBin}`);
  console.log(`server exists: ${existsSync(serverBin)}`);
  console.log(`browser: ${chromePath}`);
  console.log(`browser exists: ${existsSync(chromePath)}`);
  console.log(`browser source: ${process.env.CDP_CHROME_PATH ? 'CDP_CHROME_PATH' : 'playwright chromium'}`);
  process.exit(existsSync(serverBin) && existsSync(chromePath) ? 0 : 1);
}

if (!existsSync(serverBin)) {
  console.error(`Chrome DevTools MCP server not found at ${serverBin}. Run npm install.`);
  process.exit(1);
}
if (!existsSync(chromePath)) {
  console.error(
    `Browser not found at ${chromePath}. Run "npx playwright install chromium" or set CDP_CHROME_PATH.`,
  );
  process.exit(1);
}

const defaults = [
  '--headless',
  '--isolated',
  '--viewport', '1440x900',
  '--no-usage-statistics',
  '--no-performance-crux',
  '--category-performance=false',
  '--category-memory=false',
  '--idle-timeout', '10m',
];

if (args.includes('--help') || args.includes('-h')) {
  console.log(USAGE);
  process.exit(0);
}

const child = spawn(
  process.execPath,
  [serverBin, '--executablePath', chromePath, ...defaults, ...args.filter((arg) => arg !== '--check')],
  { stdio: 'inherit', env: process.env },
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}

child.on('error', (error) => {
  console.error(`Failed to start Chrome DevTools MCP: ${error.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
