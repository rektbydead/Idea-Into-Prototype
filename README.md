# Idea Into Prototype

A template for turning a rough application idea into a validated concept through a
**multi-agent review and consensus loop**, then into a **clickable HTML prototype**
with [OpenDesign](https://open-design.ai).

The system is built for OpenCode (primary agent + subagents), but the workflow
lives in plain Markdown so it can be adapted to other agent harnesses.

## What it does

1. **Brainstorm** the idea with the user until a design brief is approved.
2. **Evaluate** the idea independently from several personas (product, UX,
   engineering, security, business, red team).
3. **Vote on problems** and keep the ones that matter.
4. **Generate solutions** for the prioritized problems.
5. **Vote on solutions** and pick the best one per problem.
6. **Integrate** the decisions into the concept and repeat until the resolution
   criteria are met.
7. **Prototype** the final concept as a self-contained HTML app with OpenDesign.

## Requirements

- [OpenCode](https://opencode.ai) (V2)
- Node.js 22+
- [OpenDesign](https://open-design.ai) installed for the prototype phase
  (desktop app). `scripts/od-mcp.mjs` finds the bundled daemon CLI and the
  running daemon automatically; no `od` on `PATH` is required.

## Quickstart

```sh
# 1. Create a workspace for an idea
node scripts/new-idea.mjs "Recipe Remix"

# 2. Open OpenCode in this repository and talk to the orchestrator:
#    "Run the review loop for ideas/recipe-remix"

# 3. After an evaluation round, tally the votes
node scripts/consensus.mjs problems \
  --input ideas/recipe-remix/rounds/01/evaluations \
  --out   ideas/recipe-remix/rounds/01/votes-problems.json
```

## External skills

The template includes an adapted `brainstorming` skill. The design and prototype
stack is installed from the ecosystem into `.agents/skills/` (tracked in
`skills-lock.json`). To reinstall or update it:

```sh
npx skills add nexu-io/open-design -s od-default web-prototype discovery-question-form direction-picker refine-critique-loop
npx skills add anthropics/skills -s frontend-design
npx skills add emilkowalski/skills -s animate
npx skills add coreyhaines31/marketingskills -s product-marketing copywriting copy-editing cro
```

Or restore everything from the lockfile with `npx skills install`.

On Windows, if PowerShell blocks `npx`:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## Wiring OpenDesign

The MCP server is declared in `.opencode/opencode.jsonc` and launched through
`scripts/od-mcp.mjs`:

```jsonc
"open-design": { "type": "local", "command": ["node", "scripts/od-mcp.mjs"] }
```

The wrapper resolves the daemon CLI inside the OpenDesign install and discovers
the daemon URL at runtime (the desktop app uses a dynamic port). Check it with:

```sh
node scripts/od-mcp.mjs --check
```

It prints the CLI path, the daemon URL and its health. If the app is closed it
exits with a clear error instead of starting a second daemon.

Environment overrides: `OD_CLI` (path to `daemon-cli.mjs`) and `OD_DAEMON_URL`
(daemon base URL, skips discovery).

Verify the MCP registration with `opencode mcp list`.

## Repository layout

```text
.opencode/
  opencode.jsonc              # default agent, OpenDesign MCP server
  agents/                     # orchestrator + subagents
  skills/                     # brainstorming, idea-review, consensus-voting,
                              # solution-generation, opendesign-prototype
.agents/skills/               # external skills (OpenDesign, design, motion, marketing)
skills-lock.json              # external skill sources and versions
personas/
  evaluators/                 # review lenses
  solvers/                    # solution lenses
rubrics/
  evaluation.md               # 1-5 scale anchors
  voting.md                   # weights, quorum, stop criteria
  validation.md               # final concept and prototype checklists
templates/                    # JSON schemas and artifact skeletons
scripts/
  new-idea.mjs                # scaffold an idea workspace
  consensus.mjs               # deterministic vote tallying
ideas/<slug>/                 # one workspace per idea
AGENTS.md                     # the contract every agent reads
```

## Per-idea workspace

```text
ideas/<slug>/
  idea.md                     # raw idea
  design.md                   # approved brief from brainstorming
  product-marketing.md        # positioning, ICP, audience (optional phase)
  state.json                  # round, status, resolution criteria
  concept.md                  # living source of truth
  history.md                  # iteration log
  rounds/01/
    evaluations/              # one JSON file per evaluator
    problems.md
    votes-problems.json
    solutions/                # one JSON file per solver
    votes-solutions.json
    decisions.md
  prototype/
    index.html
```

## Consensus defaults

| Setting | Default |
| --- | --- |
| Evaluators per round | 6 |
| Solvers per problem | 2 |
| Maximum rounds | 3 |
| Problem quorum | 3 votes |
| Problem score threshold | 4.0 |
| Problem weights | impact 0.4, severity 0.3, importance 0.2, confidence 0.1 |
| Solution weights | effectiveness 0.35, feasibility 0.25, complexity 0.15, impact 0.15, new risk 0.10 |

All of these are configurable per run. See `rubrics/voting.md`.

## Design principles

- **Independence first.** Evaluators never see each other's output.
- **Deterministic tallying.** Votes are aggregated by a script, not by an LLM.
- **Evidence over vibes.** Every finding cites the artifact it came from.
- **One source of truth.** `concept.md` is updated after every accepted round.
- **Prototype last.** Nothing is built before the concept passes validation.

## License and attribution

See `ATTRIBUTION.md` for the origin and license of the skills referenced by this
template.
