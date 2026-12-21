# AGENTS.md

This repository is a template for a multi-agent application-idea review and
**continuous swarm improvement** system. A panel of 20 personas inspects a
running prototype, proposes ideas, deepens them, votes, and implements what the
majority approves. The loop keeps going until the user stops it.

## Modes

- **Bootstrap** - turn a raw idea into an approved brief and a first prototype.
- **Swarm** - improve that prototype round after round with recon, panel,
  expansion, voting, implementation and validation.

## Pipeline

```text
Bootstrap  brainstorm -> brief -> (optional evaluate/solve) -> first prototype
Swarm      recon -> recon opinion -> panel (20) -> expand -> vote -> implement -> validate -> repeat
Stop       only when the user says stop, running=false or a STOP file exists
```

## Agent roles

| Agent | Mode | Responsibility |
| --- | --- | --- |
| `swarm-orchestrator` | primary | Runs the swarm loop, spawns subagents, tallies votes, updates artifacts, enforces gates. Never evaluates or decides on its own. |
| `recon-analyst` | subagent | Reads the Playwright recon and gives an opinionated, evidence-cited brief of what is missing, weak or risky. |
| `panelist` | subagent | One of 20 personas; proposes ideas from its background or votes on them. |
| `idea-expander` | subagent | Deepens a passed idea with autonomous brainstorming, without user input. |
| `implementer` | subagent | Implements approved ideas through OpenDesign, in the prototype, concept and business context. |
| `consensus-chair` | subagent | Resolves ties and classification conflicts only; records dissent. |
| `prototype-builder` | subagent | Builds the first full HTML prototype with OpenDesign and design skills. |
| `solution-generator` | subagent | Proposes alternatives when an approved idea needs options. |
| `orchestrator` | primary (legacy) | The original finite review pipeline. Superseded by the swarm; kept for compatibility. |

## Workspace contract

Every run lives in its own folder:

```text
ideas/<slug>/
  idea.md  design.md  product-marketing.md  concept.md  state.json
  panel.json  history.json
  rounds/<NN>/
    round.json             status of this round
    recon/                 recon.json, recon-opinion.json, screenshots, a11y
    ideas/<persona>.json   20 idea reports
    votes-ideas.json       idea tally with I-### IDs
    expanded/<I-XXX>.json  autonomous brainstorming
    votes/<persona>.json   20 vote reports
    votes-approvals.json   approval tally
    decisions.json
    implementation/<I-XXX>.json
    validation.json
    recon-after/           recon after implementation
  prototype/index.html
```

- `concept.md` is the single source of truth for the current version of the idea.
- `history.json` is append-only: one entry per round with decisions and changes.
- `panel.json` records the 20 personas used, the technical-depth mix chosen at
  the start and any market adaptation.
- Round artifacts are JSON only. `recon.md` is an optional byproduct of
  `scripts/recon.mjs`; `recon.json` is the contract.
- Never edit files inside another idea's folder.

## Non-negotiable rules

1. **Independence.** Panelists, evaluators and solvers must not see each
   other's output before submitting their own. Voters see the candidate catalog,
   never another voter's ballot.
2. **Structured output.** Findings follow `templates/problem.schema.json`,
   proposals follow `templates/solution.schema.json`, panel ideas follow
   `templates/idea.schema.json`, votes follow `templates/vote.schema.json`,
   expansions follow `templates/expansion.schema.json`, implementation notes
   follow `templates/implementation.schema.json` and round validation follows
   `templates/validation.schema.json`. Between agents every message is JSON: an
   agent writes its report file and returns only an envelope receipt
   (`templates/envelope.schema.json`) with the path, status and IDs. No prose,
   no markdown mirrors.
3. **Evidence.** Every finding or idea cites the artifact (file and section) it
   comes from. No invented facts, users, quotes or metrics.
4. **Stable IDs.** Reuse an existing problem or idea ID when a finding is about
   a known item. New items get a title; the tally assigns IDs.
5. **Deterministic consensus.** Aggregate votes with
   `node scripts/consensus.mjs`, never by asking a model to "decide".
6. **Majority rule.** An idea is approved only when `approvalShare > 0.5`,
   `meanScore >= 3.5` and at least 14 valid votes. A `hold` is never
   implemented.
7. **Gates.**
   - No expansion before the idea tally.
   - No implementation before the approval tally.
   - No next round before the swarm round gate in `rubrics/validation.md`.
8. **Prototype precedence.** The OpenDesign design system is authoritative for
   visual identity. `frontend-design` critiques, `animate` handles motion,
   marketing skills improve copy and conversion. None of them may change an
   approved idea's scope. Implementers never edit `prototype/index.html`
   directly: they commission the change in OpenDesign and the orchestrator
   saves the resulting artifact. Approved ideas are implemented in waves of at
   most three that share a flow or screen.
9. **Language.** Repository docs and generated artifacts are written in English.
10. **Prototype output.** A self-contained HTML file that opens in a browser
    without a build step or network access.
11. **OpenDesign isolation.** The OpenDesign daemon is shared. Create and use
    only the project for the current idea, pass it explicitly in every tool
    call, and never read, write or delete another project.
12. **Panel diversity.** The 20 personas differ by region, culture, religion,
    language, age, ability, digital literacy and migration status, and each also
    carries a stakeholder competence. They are lenses, not stereotypes, and
    their output is never presented as user research. Before round 1 the
    orchestrator asks the user how technically deep the panel should be
    (representative, hybrid or technical) and records the choice in
    `panel.json`;
    the diversity coverage rules always survive that choice.
13. **Skills first.** Before a phase, load the skill mapped to it in the table
    below. If no existing skill fits, record why in `history.json` before
    improvising.
14. **Stop only on the user.** Swarm mode has no maximum round. It stops on the
    user's instruction, `state.json.running = false` or a `STOP` file.
15. **Commits.** Every round ends with `node scripts/round.mjs finalize`, which
    closes the round, updates `state.json` and `history.json` and commits the
    idea folder. Push only when the user asks.

## Commands

```sh
npm run setup            # install dependencies and Chromium, check the MCPs
npm run check:setup      # diagnose the setup without installing anything

node scripts/new-idea.mjs "<Idea name>"

node scripts/round.mjs init --idea <slug> --round 01
node scripts/round.mjs tally-ideas --idea <slug> --round 01
node scripts/round.mjs expansion-queue --idea <slug> --round 01
node scripts/round.mjs tally-approvals --idea <slug> --round 01
node scripts/round.mjs implementation-queue --idea <slug> --round 01
node scripts/round.mjs validate --idea <slug> --round 01
node scripts/round.mjs status --idea <slug>
node scripts/round.mjs finalize --idea <slug> --round 01

node scripts/validate.mjs --schema templates/idea.schema.json \
  --input ideas/<slug>/rounds/01/ideas

node scripts/recon.mjs --target ideas/<slug>/prototype \
  --out ideas/<slug>/rounds/01/recon \
  --previous ideas/<slug>/rounds/00/recon

node scripts/consensus.mjs problems \
  --input ideas/<slug>/rounds/01/evaluations --out ideas/<slug>/rounds/01/votes-problems.json
```

On Windows, if PowerShell blocks `npm`/`npx`, use `npm.cmd` / `npx.cmd` (or change
the execution policy). Playwright's Chromium is installed with
`npx.cmd playwright install chromium`.

## Skills

| Skill | Used by | Purpose |
| --- | --- | --- |
| `swarm-loop` | swarm-orchestrator | Recon, panel, expansion, vote, implement, validate. |
| `brainstorming` | swarm-orchestrator, panelist, idea-expander | Brief and autonomous deepening. |
| `idea-expansion` | idea-expander | Brainstorming questions answered from artifacts, no user. |
| `idea-review` | panelist, recon-analyst | Persona evaluation rubric and output contract. |
| `consensus-voting` | swarm-orchestrator, panelist, chair | Scoring, quorum, majority, tie-breaks, stop criteria. |
| `solution-generation` | solution-generator | Alternatives for an approved idea. |
| `opendesign-prototype` | prototype-builder, implementer | OpenDesign handoff, precedence, acceptance checklist. |
| `browser-verification` | implementer, prototype-builder, panelist, swarm-orchestrator | Interactive checks with the Playwright and Chrome DevTools MCPs. |

External skills used in the prototype phase: OpenDesign workflow skills
(`od-default`, `web-prototype`, `discovery-question-form`, `direction-picker`,
`refine-critique-loop`), `frontend-design`, `animate`, and marketing skills
(`product-marketing`, `copywriting`, `copy-editing`, `cro`, `humanizer`).

Browser MCP servers are declared in `.opencode/opencode.jsonc`: `playwright`
for interaction and `chrome-devtools` for diagnostics. The Chrome DevTools
server runs through `scripts/cdp-mcp.mjs` against Playwright's Chromium (set
`CDP_CHROME_PATH` to use Google Chrome). `scripts/recon.mjs` remains the
official evidence for the swarm; the MCPs only add what recon cannot see.

## Personas

- `personas/panel/` - the 20 swarm personas (identity + competence).
- `personas/evaluators/` - legacy review lenses for the finite pipeline.
- `personas/solvers/` - legacy solution lenses.
