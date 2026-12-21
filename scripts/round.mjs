#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const USAGE = `Usage:
  node scripts/round.mjs init            --idea <slug> --round <NN>
  node scripts/round.mjs tally-ideas     --idea <slug> --round <NN>
  node scripts/round.mjs expansion-queue --idea <slug> --round <NN>
  node scripts/round.mjs tally-approvals --idea <slug> --round <NN>
  node scripts/round.mjs validate        --idea <slug> --round <NN>
  node scripts/round.mjs status          --idea <slug>
  node scripts/round.mjs finalize        --idea <slug> --round <NN> [--no-commit] [--push]

All round artifacts are JSON. The orchestrator runs the phases it needs and
spawns the agents; this script does the deterministic work: folders, tallies,
schema checks, state, history and the round commit.`;

const args = process.argv.slice(2);
const command = args[0];
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};
const has = (name) => args.includes(`--${name}`);

if (!command || !existsSync('ideas')) {
  console.error(USAGE);
  process.exit(2);
}

const idea = flag('idea');
if (!idea) {
  console.error(USAGE);
  process.exit(2);
}

const ideaDir = join('ideas', idea);
if (!existsSync(ideaDir)) {
  console.error(`Unknown idea: ${ideaDir}`);
  process.exit(1);
}

const statePath = join(ideaDir, 'state.json');
const historyPath = join(ideaDir, 'history.json');
const panelPath = join(ideaDir, 'panel.json');

const readJson = (path, fallback) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
};
const writeJson = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
};
const state = readJson(statePath, {});
const roundNumber = Number(flag('round', state.round ?? 1));
const round = String(roundNumber).padStart(2, '0');
const roundDir = join(ideaDir, 'rounds', round);
const votesIdeasPath = join(roundDir, 'votes-ideas.json');
const votesApprovalsPath = join(roundDir, 'votes-approvals.json');

function run(script, scriptArgs, { exitOnFail = true } = {}) {
  const result = spawnSync(process.execPath, [join('scripts', script), ...scriptArgs], {
    stdio: 'inherit',
  });
  if (result.status !== 0 && exitOnFail) process.exit(result.status ?? 1);
  return result.status ?? 0;
}

function updateState(patch) {
  writeJson(statePath, { ...state, ...patch, updatedAt: new Date().toISOString() });
}

function requireRound() {
  if (!existsSync(roundDir)) {
    console.error(`Round folder does not exist: ${roundDir} (run "init" first)`);
    process.exit(1);
  }
}

function readApprovals() {
  const approvals = readJson(votesApprovalsPath, null);
  if (!approvals) {
    console.error(`Missing ${votesApprovalsPath} (run "tally-approvals" first)`);
    process.exit(1);
  }
  return approvals;
}

function implementationNotes() {
  const dir = join(roundDir, 'implementation');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => readJson(join(dir, name), null))
    .filter(Boolean)
    .map((note) => ({ ideaId: note.ideaId, status: note.status }));
}

function hasJson(path) {
  try {
    return readdirSync(path, { withFileTypes: true }).some(
      (entry) => entry.isFile() && entry.name.endsWith('.json'),
    );
  } catch {
    return existsSync(path);
  }
}

switch (command) {
  case 'init': {
    for (const dir of ['recon', 'ideas', 'expanded', 'votes', 'implementation']) {
      mkdirSync(join(roundDir, dir), { recursive: true });
    }
    if (!existsSync(historyPath)) writeJson(historyPath, []);
    if (!existsSync(panelPath)) {
      writeJson(panelPath, { idea, mix: null, competencesSwapped: [], marketAdaptation: [] });
    }
    writeJson(join(roundDir, 'round.json'), {
      round: roundNumber,
      status: 'open',
      startedAt: new Date().toISOString(),
    });
    updateState({ round: roundNumber, status: 'round', running: true });
    console.log(`Round ${round} started: ${ideaDir}`);
    break;
  }

  case 'tally-ideas': {
    requireRound();
    run('consensus.mjs', [
      'ideas',
      '--input',
      join(roundDir, 'ideas'),
      '--out',
      votesIdeasPath,
    ]);
    const tally = readJson(votesIdeasPath, { ranked: [] });
    const passed = tally.ranked.filter((entry) => entry.passed).length;
    console.log(`Round ${round} ideas: ${passed} passed / ${tally.ranked.length}`);
    break;
  }

  case 'expansion-queue': {
    requireRound();
    const tally = readJson(votesIdeasPath, null);
    if (!tally) {
      console.error(`Missing ${votesIdeasPath} (run "tally-ideas" first)`);
      process.exit(1);
    }
    const passed = tally.ranked.filter((entry) => entry.passed);
    const expanded = passed
      .map((entry) => entry.id)
      .filter((id) => existsSync(join(roundDir, 'expanded', `${id}.json`)));
    const queue = passed
      .map((entry) => entry.id)
      .filter((id) => !expanded.includes(id));
    writeJson(join(roundDir, 'expansion-queue.json'), {
      round: roundNumber,
      queue,
      expanded,
      dropped: tally.ranked.filter((entry) => !entry.passed).map((entry) => entry.id),
    });
    console.log(`Expansion queue (${round}): ${queue.length ? queue.join(' ') : 'empty'}`);
    break;
  }

  case 'tally-approvals': {
    requireRound();
    if (!existsSync(votesIdeasPath)) {
      console.error(`Missing ${votesIdeasPath} (run "tally-ideas" first)`);
      process.exit(1);
    }
    run('consensus.mjs', [
      'approvals',
      '--input',
      join(roundDir, 'votes'),
      '--catalog',
      votesIdeasPath,
      '--out',
      votesApprovalsPath,
      '--quorum',
      '14',
      '--threshold',
      '3.5',
    ]);
    const tally = readApprovals();
    const count = (decision) => tally.ranked.filter((entry) => entry.decision === decision).length;
    console.log(
      `Round ${round} approvals: ${count('approved')} approved, ${count('hold')} hold, ${count('rejected')} rejected`,
    );
    break;
  }

  case 'validate': {
    requireRound();
    const checks = [
      { path: join(roundDir, 'ideas'), schema: 'idea.schema.json' },
      { path: join(roundDir, 'votes'), schema: 'vote.schema.json' },
      { path: join(roundDir, 'expanded'), schema: 'expansion.schema.json' },
      { path: join(roundDir, 'implementation'), schema: 'implementation.schema.json' },
      { path: join(roundDir, 'recon', 'recon-opinion.json'), schema: 'recon-opinion.schema.json' },
      { path: join(roundDir, 'validation.json'), schema: 'validation.schema.json' },
    ];
    let failed = 0;
    for (const check of checks) {
      if (!hasJson(check.path)) continue;
      const status = run(
        'validate.mjs',
        ['--schema', join('templates', check.schema), '--input', check.path, '--quiet'],
        { exitOnFail: false },
      );
      if (status !== 0) {
        failed += 1;
        console.error(`FAIL ${check.path} against ${check.schema}`);
      }
    }
    if (failed) process.exit(1);
    console.log(`Round ${round}: every present artifact is schema-valid`);
    break;
  }

  case 'status': {
    const current = readJson(statePath, {});
    const ideas = readJson(votesIdeasPath, { ranked: [] });
    const approvals = readJson(votesApprovalsPath, { ranked: [] });
    if (!ideas.ranked.length && !approvals.ranked.length && current.lastRound) {
      const last = current.lastRound;
      const done = last.implemented.filter((note) => note.status === 'implemented').length;
      console.log(
        `Round ${String(current.round ?? roundNumber).padStart(2, '0')} | ${current.status ?? 'unknown'} | last round ${String(last.round).padStart(2, '0')}: ${last.approved.length} approved, ${last.hold.length} hold, ${done} implemented`,
      );
      break;
    }
    const passed = ideas.ranked.filter((entry) => entry.passed).length;
    const approved = approvals.ranked.filter((entry) => entry.decision === 'approved').length;
    const hold = approvals.ranked.filter((entry) => entry.decision === 'hold').length;
    const implemented = implementationNotes().filter((note) => note.status === 'implemented').length;
    console.log(
      `Round ${String(current.round ?? roundNumber).padStart(2, '0')} | ${current.status ?? 'unknown'} | ideas ${ideas.ranked.length} | passed ${passed} | approved ${approved} | hold ${hold} | implemented ${implemented}`,
    );
    break;
  }

  case 'finalize': {
    requireRound();
    const approvals = readApprovals();
    const implemented = implementationNotes();
    const pick = (entry) => ({
      id: entry.id,
      title: entry.title,
      approvalShare: entry.approvalShare,
      meanScore: entry.meanScore,
      validVotes: entry.validVotes,
      harmFlags: entry.harmFlags,
      harmNotes: entry.harmNotes,
      rationales: entry.rationales,
    });
    const approved = approvals.ranked.filter((entry) => entry.decision === 'approved');
    const hold = approvals.ranked.filter((entry) => entry.decision === 'hold');
    const rejected = approvals.ranked.filter((entry) => entry.decision === 'rejected');
    const entry = {
      round: roundNumber,
      at: new Date().toISOString(),
      approved: approved.map((item) => item.id),
      hold: hold.map((item) => item.id),
      rejected: rejected.map((item) => item.id),
      implemented,
      decision: `round ${round} closed`,
    };

    writeJson(join(roundDir, 'decisions.json'), {
      round: roundNumber,
      generatedAt: entry.at,
      approved: approved.map(pick),
      hold: hold.map(pick),
      rejected: rejected.map(pick),
      dissent: hold.map((item) => ({ id: item.id, harmNotes: item.harmNotes })),
    });

    const history = readJson(historyPath, []);
    history.push(entry);
    writeJson(historyPath, history);

    const roundFile = readJson(join(roundDir, 'round.json'), { round: roundNumber });
    writeJson(join(roundDir, 'round.json'), {
      ...roundFile,
      status: 'closed',
      finishedAt: entry.at,
    });

    writeJson(statePath, {
      ...readJson(statePath, {}),
      round: roundNumber + 1,
      status: 'running',
      running: true,
      lastRound: entry,
      updatedAt: entry.at,
    });

    const done = implemented.filter((note) => note.status === 'implemented').length;
    console.log(`Round ${round} closed: ${approved.length} approved, ${hold.length} hold, ${done} implemented`);

    if (!has('no-commit')) {
      const inRepo = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { encoding: 'utf8' });
      if (inRepo.status !== 0) {
        console.log('Not a git repository: skipping the round commit');
        break;
      }
      spawnSync('git', ['add', ideaDir], { stdio: 'inherit' });
      const staged = spawnSync('git', ['diff', '--cached', '--quiet']);
      if (staged.status === 0) {
        console.log('Nothing to commit for this round');
        break;
      }
      const message = `round ${round}: ${approved.length} approved, ${done} implemented`;
      const commit = spawnSync('git', ['commit', '-m', message], { stdio: 'inherit' });
      if (commit.status !== 0) process.exit(commit.status ?? 1);
      if (has('push')) {
        const push = spawnSync('git', ['push'], { stdio: 'inherit' });
        if (push.status !== 0) process.exit(push.status ?? 1);
      }
    }
    break;
  }

  default:
    console.error(USAGE);
    process.exit(2);
}
