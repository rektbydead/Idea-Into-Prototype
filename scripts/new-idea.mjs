#!/usr/bin/env node
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const name = process.argv.slice(2).join(' ').trim();

if (!name) {
  console.error('Usage: node scripts/new-idea.mjs "<Idea name>"');
  process.exit(2);
}

const slug = name
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

const dir = join('ideas', slug);

if (existsSync(dir)) {
  console.error(`Already exists: ${dir}`);
  process.exit(1);
}

mkdirSync(join(dir, 'rounds'), { recursive: true });
mkdirSync(join(dir, 'prototype'), { recursive: true });

writeFileSync(
  join(dir, 'idea.md'),
  `# ${name}\n\n> Write the raw idea here: what it is, who it is for, why now.\n>\n> Then ask the swarm orchestrator to brainstorm it into a brief.\n`,
);

writeFileSync(
  join(dir, 'state.json'),
  `${JSON.stringify(
    {
      idea: name,
      slug,
      mode: 'swarm',
      status: 'brainstorm',
      round: 0,
      running: true,
      target: 'prototype/index.html',
      panel: 20,
      vote: { rule: 'majority', quorum: 14, threshold: 3.5 },
      maxRounds: null,
      stopReason: null,
      history: [],
    },
    null,
    2,
  )}\n`,
);

writeFileSync(
  join(dir, 'panel.md'),
  `# Panel - ${name}\n\n20 personas from \`personas/panel/\` (see its README for the roster).\n\n> Record here any market adaptation: which regions, religions, languages or\n> migration situations were swapped to match the ICP in \`product-marketing.md\`.\n`,
);

writeFileSync(join(dir, 'history.md'), `# Iteration history: ${name}\n`);

console.log(`Created ${dir}`);
