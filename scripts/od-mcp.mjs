#!/usr/bin/env node
/**
 * OpenDesign MCP launcher.
 *
 * Resolves the OpenDesign daemon CLI and the daemon URL at runtime, then starts
 * the stdio MCP server. The desktop app picks a dynamic port, so hardcoding one
 * in the OpenCode config would break on every restart.
 *
 * Usage:
 *   node scripts/od-mcp.mjs          start the MCP server on stdio
 *   node scripts/od-mcp.mjs --check  print the resolved CLI/URL and exit
 *
 * Environment overrides:
 *   OD_CLI         path to daemon-cli.mjs
 *   OD_DAEMON_URL  daemon base URL (skips discovery)
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const isWindows = process.platform === 'win32';
const checkOnly = process.argv.includes('--check');

const localAppData = process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local');
const roamingAppData = process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming');

const defaultCli = join(
  localAppData,
  'Programs',
  'Open Design',
  'resources',
  'app',
  'prebundled',
  'daemon',
  'daemon-cli.mjs',
);

const cli = process.env.OD_CLI ?? defaultCli;

function latestHealthFile() {
  const namespaces = join(roamingAppData, 'Open Design', 'namespaces');
  if (!existsSync(namespaces)) return null;

  const candidates = [];
  for (const namespace of readdirSync(namespaces)) {
    const file = join(namespaces, namespace, 'data', 'diagnostics', 'daemon-health.json');
    if (existsSync(file)) {
      candidates.push({ file, mtime: statSync(file).mtimeMs });
    }
  }

  candidates.sort((a, b) => b.mtime - a.mtime);
  return candidates[0]?.file ?? null;
}

function daemonPid() {
  const file = latestHealthFile();
  if (!file) return null;
  try {
    const health = JSON.parse(readFileSync(file, 'utf8'));
    return Number.isInteger(health.pid) ? health.pid : null;
  } catch {
    return null;
  }
}

function listeningPort(pid) {
  if (!isWindows || pid == null) return null;

  let output;
  try {
    output = execFileSync('netstat', ['-ano'], {
      encoding: 'utf8',
      windowsHide: true,
    });
  } catch {
    return null;
  }

  const ports = [];
  for (const line of output.split(/\r?\n/)) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 5 || parts[0] !== 'TCP') continue;
    if (parts[3] !== 'LISTENING' || parts[4] !== String(pid)) continue;
    const port = Number(parts[1].split(':').pop());
    if (Number.isInteger(port) && port > 0) ports.push(port);
  }

  return ports[0] ?? null;
}

function resolveDaemonUrl() {
  if (process.env.OD_DAEMON_URL) {
    return { url: process.env.OD_DAEMON_URL.replace(/\/$/, ''), source: 'OD_DAEMON_URL' };
  }

  const pid = daemonPid();
  const port = listeningPort(pid);
  if (port) {
    return { url: `http://127.0.0.1:${port}`, source: `daemon-health.json (pid ${pid})` };
  }

  return { url: 'http://127.0.0.1:7456', source: 'default (daemon not discovered)' };
}

async function healthy(url) {
  try {
    const response = await fetch(`${url}/api/health`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

const { url, source } = resolveDaemonUrl();
const health = await healthy(url);

if (!existsSync(cli)) {
  console.error(`[od-mcp] OpenDesign CLI not found at:\n  ${cli}`);
  console.error('[od-mcp] Set OD_CLI to the path of daemon-cli.mjs.');
  process.exit(1);
}

if (checkOnly) {
  console.log(`CLI:    ${cli}`);
  console.log(`Daemon: ${url} (${source})`);
  console.log(`Health: ${health ? `ok, OpenDesign ${health.version ?? 'unknown'}` : 'unreachable'}`);
  process.exit(health ? 0 : 1);
}

if (!health) {
  console.error(`[od-mcp] OpenDesign daemon is not reachable at ${url}.`);
  console.error('[od-mcp] Open the Open Design app and retry, or set OD_DAEMON_URL.');
  process.exit(1);
}

const child = spawn(process.execPath, [cli, 'mcp', '--daemon-url', url], {
  stdio: 'inherit',
  env: process.env,
});

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
