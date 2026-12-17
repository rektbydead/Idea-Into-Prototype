#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const USAGE = `Usage:
  node scripts/consensus.mjs <problems|solutions> --input <dir> [--out <file>]
    [--threshold 4] [--quorum 3] [--weights key=value,...]`;

const args = process.argv.slice(2);
const mode = args[0];

if (!['problems', 'solutions'].includes(mode)) {
  console.error(USAGE);
  process.exit(2);
}

function flag(name, fallback) {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
}

const input = flag('input');
if (!input) {
  console.error(USAGE);
  process.exit(2);
}

const out = flag('out');
const threshold = Number(flag('threshold', 4));
const quorum = Number(flag('quorum', 3));

const defaultWeights =
  mode === 'problems'
    ? { impact: 0.4, severity: 0.3, importance: 0.2, confidence: 0.1 }
    : { effectiveness: 0.35, feasibility: 0.25, complexity: 0.15, impact: 0.15, newRisk: 0.1 };

const weights = flag('weights')
  ? Object.fromEntries(
      flag('weights')
        .split(',')
        .map((pair) => {
          const [key, value] = pair.split('=');
          return [key.trim(), Number(value)];
        }),
    )
  : defaultWeights;

const inverted = new Set(['complexity', 'newRisk']);

const normalize = (value) =>
  String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const round2 = (value) => Math.round(value * 100) / 100;

function collectJson(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return collectJson(path);
    return entry.isFile() && entry.name.endsWith('.json') ? [path] : [];
  });
}

const files = collectJson(input).sort();
if (files.length === 0) {
  console.error(`No JSON files found in ${input}`);
  process.exit(1);
}

const reports = files.map((file) => JSON.parse(readFileSync(file, 'utf8')));
const itemsKey = mode === 'problems' ? 'problems' : 'solutions';

function scoreOf(item) {
  let weighted = 0;
  let totalWeight = 0;
  for (const [criterion, weight] of Object.entries(weights)) {
    let value = item[criterion];
    if (typeof value !== 'number' || Number.isNaN(value)) continue;
    if (inverted.has(criterion)) value = 6 - value;
    weighted += value * weight;
    totalWeight += weight;
  }
  return totalWeight === 0 ? 0 : weighted / totalWeight;
}

const groups = new Map();

for (const report of reports) {
  const agent = report.persona ?? report.agent ?? 'unknown';
  for (const item of report[itemsKey] ?? []) {
    const title = normalize(item.title);
    const problemRef = item.problem ?? report.problem ?? 'unassigned';
    const key =
      mode === 'solutions'
        ? `${normalize(problemRef)}::${item.id ? String(item.id).toUpperCase() : title}`
        : item.id
          ? String(item.id).toUpperCase()
          : title;

    if (!groups.has(key)) {
      groups.set(key, {
        title: item.title,
        category: item.category ?? 'other',
        problem: mode === 'solutions' ? problemRef : undefined,
        scores: [],
        agents: [],
        description: item.description ?? '',
      });
    }

    const group = groups.get(key);
    group.scores.push(scoreOf(item));
    group.agents.push(agent);
    if (item.description && !group.description) group.description = item.description;
    if (item.category) group.category = item.category;
    if (mode === 'solutions' && problemRef !== 'unassigned') group.problem = problemRef;
  }
}

const ranked = [...groups.values()]
  .map((group) => {
    const score = group.scores.reduce((sum, value) => sum + value, 0) / group.scores.length;
    const votes = group.scores.length;
    return {
      title: group.title,
      category: group.category,
      ...(mode === 'solutions' ? { problem: group.problem ?? 'unassigned' } : {}),
      score: round2(score),
      votes,
      dissent: group.scores.filter((value) => value < 3).length,
      quorumMet: votes >= quorum,
      flagged: score >= threshold,
      passed: score >= threshold && votes >= quorum,
      agents: [...new Set(group.agents)],
      description: group.description,
    };
  })
  .sort((a, b) => b.score - a.score || b.votes - a.votes || a.title.localeCompare(b.title));

const counters = new Map();

ranked.forEach((entry, index) => {
  entry.rank = index + 1;
  entry.id = `${mode === 'problems' ? 'P' : 'S'}-${String(index + 1).padStart(3, '0')}`;
  if (mode === 'solutions') {
    const key = normalize(entry.problem);
    const next = (counters.get(key) ?? 0) + 1;
    counters.set(key, next);
    entry.rankWithinProblem = next;
  }
});

const result = {
  mode,
  input,
  config: { weights, threshold, quorum },
  ranked,
};

if (out) {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
}

const escapeCell = (value) => String(value).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const problemCell = (entry) =>
  mode === 'solutions' ? ` ${escapeCell(entry.problem)} |` : '';

console.log(`# Consensus tally: ${mode}`);
console.log('');
console.log(
  `Weights: ${Object.entries(weights)
    .map(([key, value]) => `${key}=${value}`)
    .join(', ')} | quorum=${quorum} | threshold=${threshold}`,
);
console.log('');
console.log(
  `| Rank | ID |${mode === 'solutions' ? ' Problem |' : ''} Title | Score | Votes | Dissent | Pass |`,
);
console.log(`| --- | --- |${mode === 'solutions' ? ' --- |' : ''} --- | --- | --- | --- | --- |`);
for (const entry of ranked) {
  console.log(
    `| ${entry.rank} | ${entry.id} |${problemCell(entry)} ${escapeCell(entry.title)} | ${entry.score.toFixed(2)} | ${entry.votes} | ${entry.dissent} | ${entry.passed ? 'yes' : 'no'} |`,
  );
}
