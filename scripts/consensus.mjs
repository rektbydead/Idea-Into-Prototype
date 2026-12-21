#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const USAGE = `Usage:
  node scripts/consensus.mjs <problems|solutions|ideas|approvals> --input <dir> [--out <file>]
    [--threshold <n>] [--quorum <n>] [--weights key=value,...] [--catalog <ideas.json>]

Modes:
  problems   Aggregate evaluator findings (problem.schema.json).
  solutions  Aggregate solver proposals (solution.schema.json).
  ideas      Aggregate panelist idea reports and assign I-### IDs.
  approvals  Aggregate approve/reject + score votes. An idea passes with a
             majority of valid votes, mean score >= threshold and quorum.

Defaults:
  problems   threshold 4    quorum 3
  solutions  threshold 4    quorum 3
  ideas      threshold 3.5  quorum 1
  approvals  threshold 3.5  quorum 14
`;

const MODES = {
  problems: {
    itemsKey: 'problems',
    prefix: 'P',
    threshold: 4,
    quorum: 3,
    weights: { impact: 0.4, severity: 0.3, importance: 0.2, confidence: 0.1 },
    inverted: [],
  },
  solutions: {
    itemsKey: 'solutions',
    prefix: 'S',
    threshold: 4,
    quorum: 3,
    weights: { effectiveness: 0.35, feasibility: 0.25, complexity: 0.15, impact: 0.15, newRisk: 0.1 },
    inverted: ['complexity', 'newRisk'],
  },
  ideas: {
    itemsKey: 'ideas',
    prefix: 'I',
    threshold: 3.5,
    quorum: 1,
    weights: { expectedValue: 0.4, confidence: 0.2, effort: 0.2, risk: 0.2 },
    inverted: ['effort', 'risk'],
  },
  approvals: {
    itemsKey: 'votes',
    prefix: 'I',
    threshold: 3.5,
    quorum: 14,
    weights: {},
    inverted: [],
  },
};

const args = process.argv.slice(2);
const mode = args[0];

if (!MODES[mode]) {
  console.error(USAGE);
  process.exit(2);
}

const config = MODES[mode];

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
const threshold = Number(flag('threshold', config.threshold));
const quorum = Number(flag('quorum', config.quorum));

const weights = flag('weights')
  ? Object.fromEntries(
      flag('weights')
        .split(',')
        .map((pair) => {
          const [key, value] = pair.split('=');
          return [key.trim(), Number(value)];
        }),
    )
  : config.weights;

const inverted = new Set(config.inverted);
const normalize = (value) =>
  String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const round2 = (value) => Math.round(value * 100) / 100;
const mean = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);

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

function writeResult(result) {
  if (out) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(result, null, 2)}\n`);
  }
}

const escapeCell = (value) => String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

// ---------------------------------------------------------------------------
// Approval votes: approve/reject + 1-5 score per idea.
// ---------------------------------------------------------------------------
if (mode === 'approvals') {
  const catalogPath = flag('catalog');
  const catalogById = new Map();
  if (catalogPath) {
    const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
    for (const entry of catalog.ranked ?? []) {
      if (entry.id) catalogById.set(String(entry.id).toUpperCase(), entry);
    }
  }

  const groups = new Map();

  for (const report of reports) {
    const agent = report.persona ?? report.agent ?? 'unknown';
    for (const vote of report.votes ?? []) {
      const id = String(vote.ideaId ?? '').toUpperCase();
      if (!id) continue;
      if (!groups.has(id)) {
        const catalogEntry = catalogById.get(id) ?? {};
        groups.set(id, {
          id,
          title: catalogEntry.title ?? id,
          category: catalogEntry.category ?? 'other',
          segment: catalogEntry.segment ?? '',
          approvals: 0,
          rejections: 0,
          scores: [],
          harmFlags: 0,
          harmNotes: [],
          rationales: [],
          agents: [],
        });
      }
      const group = groups.get(id);
      if (vote.decision === 'approve') group.approvals += 1;
      else if (vote.decision === 'reject') group.rejections += 1;
      if (typeof vote.score === 'number' && !Number.isNaN(vote.score)) group.scores.push(vote.score);
      if (vote.harmFlag) {
        group.harmFlags += 1;
        if (vote.harmNote) group.harmNotes.push(`${agent}: ${vote.harmNote}`);
      }
      if (vote.rationale) group.rationales.push(`${agent}: ${vote.rationale}`);
      group.agents.push(agent);
    }
  }

  const ranked = [...groups.values()]
    .map((group) => {
      const validVotes = group.approvals + group.rejections;
      const meanScore = round2(mean(group.scores));
      const approvalShare = validVotes === 0 ? 0 : round2(group.approvals / validVotes);
      const quorumMet = validVotes >= quorum;
      const majority = approvalShare > 0.5;
      const scoreMet = meanScore >= threshold;
      const passed = quorumMet && majority && scoreMet;
      const escalated = group.harmFlags >= 3;
      return {
        id: group.id,
        title: group.title,
        category: group.category,
        segment: group.segment,
        approvals: group.approvals,
        rejections: group.rejections,
        validVotes,
        approvalShare,
        meanScore,
        quorumMet,
        majority,
        scoreMet,
        passed,
        escalated,
        decision: passed && escalated ? 'hold' : passed ? 'approved' : 'rejected',
        harmFlags: group.harmFlags,
        harmNotes: group.harmNotes,
        agents: [...new Set(group.agents)],
        rationales: group.rationales,
      };
    })
    .sort((a, b) => b.approvalShare - a.approvalShare || b.meanScore - a.meanScore || a.id.localeCompare(b.id));

  ranked.forEach((entry, index) => {
    entry.rank = index + 1;
  });

  const result = {
    mode,
    input,
    catalog: catalogPath ?? null,
    config: { threshold, quorum },
    ranked,
  };
  writeResult(result);

  console.log('# Consensus tally: approvals');
  console.log('');
  console.log(`Quorum: ${quorum} valid votes | threshold: mean score >= ${threshold} | rule: majority > 50%`);
  console.log('');
  console.log('| Rank | ID | Title | Approve | Reject | Share | Score | Quorum | Harm | Decision |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const entry of ranked) {
    console.log(
      `| ${entry.rank} | ${entry.id} | ${escapeCell(entry.title)} | ${entry.approvals} | ${entry.rejections} | ${entry.approvalShare.toFixed(2)} | ${entry.meanScore.toFixed(2)} | ${entry.quorumMet ? 'yes' : 'no'} | ${entry.harmFlags} | ${entry.decision} |`,
    );
  }
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Reports: problems, solutions and ideas.
// ---------------------------------------------------------------------------
const groups = new Map();
const itemsKey = config.itemsKey;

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
        segment: item.segment ?? '',
        scores: [],
        agents: [],
        description: item.description ?? '',
        evidence: item.evidence ?? [],
      });
    }

    const group = groups.get(key);
    group.scores.push(scoreOf(item));
    group.agents.push(agent);
    if (item.description && !group.description) group.description = item.description;
    if (item.category) group.category = item.category;
    if (item.segment && !group.segment) group.segment = item.segment;
    if (item.evidence?.length && group.evidence.length === 0) group.evidence = item.evidence;
    if (mode === 'solutions' && problemRef !== 'unassigned') group.problem = problemRef;
  }
}

const ranked = [...groups.values()]
  .map((group) => {
    const score = mean(group.scores);
    const votes = group.scores.length;
    return {
      title: group.title,
      category: group.category,
      ...(mode === 'solutions' ? { problem: group.problem ?? 'unassigned' } : {}),
      ...(mode === 'ideas' ? { segment: group.segment } : {}),
      score: round2(score),
      votes,
      dissent: group.scores.filter((value) => value < 3).length,
      quorumMet: votes >= quorum,
      flagged: score >= threshold,
      passed: score >= threshold && votes >= quorum,
      agents: [...new Set(group.agents)],
      description: group.description,
      ...(mode === 'ideas' ? { evidence: group.evidence } : {}),
    };
  })
  .sort((a, b) => b.score - a.score || b.votes - a.votes || a.title.localeCompare(b.title));

const counters = new Map();

ranked.forEach((entry, index) => {
  entry.rank = index + 1;
  entry.id = `${config.prefix}-${String(index + 1).padStart(3, '0')}`;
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
writeResult(result);

const problemCell = (entry) => (mode === 'solutions' ? ` ${escapeCell(entry.problem)} |` : '');
const segmentCell = (entry) => (mode === 'ideas' ? ` ${escapeCell(entry.segment)} |` : '');

console.log(`# Consensus tally: ${mode}`);
console.log('');
console.log(
  `Weights: ${Object.entries(weights)
    .map(([key, value]) => `${key}=${value}`)
    .join(', ')} | quorum=${quorum} | threshold=${threshold}`,
);
console.log('');
console.log(
  `| Rank | ID |${mode === 'solutions' ? ' Problem |' : ''}${mode === 'ideas' ? ' Segment |' : ''} Title | Score | Votes | Dissent | Pass |`,
);
console.log(
  `| --- | --- |${mode === 'solutions' ? ' --- |' : ''}${mode === 'ideas' ? ' --- |' : ''} --- | --- | --- | --- | --- |`,
);
for (const entry of ranked) {
  console.log(
    `| ${entry.rank} | ${entry.id} |${problemCell(entry)}${segmentCell(entry)} ${escapeCell(entry.title)} | ${entry.score.toFixed(2)} | ${entry.votes} | ${entry.dissent} | ${entry.passed ? 'yes' : 'no'} |`,
  );
}
