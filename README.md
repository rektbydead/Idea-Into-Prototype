# Idea Into Prototype

A template for turning a rough application idea into a validated concept and a
clickable HTML prototype, then improving it forever with a **continuous swarm**
of 20 personas that inspect the app, propose ideas, vote and implement what the
majority approves.

Built for OpenCode (primary agent + subagents), but the workflow lives in plain
Markdown and JSON so it can be adapted to other agent harnesses.

## What it does

**Bootstrap (once):**

1. **Brainstorm** the idea with the user until a design brief is approved.
2. Optionally **evaluate** and **solve** it with the classic review pipeline.
3. **Prototype** the concept as a self-contained HTML app with OpenDesign.

**Swarm (continuous):**

1. **Recon** the prototype with Playwright: crawl, screenshots at 390/768/1440,
   accessibility tree and axe checks, console and network errors, broken links,
   forms, overflow, focus order and visual diff against the previous round.
2. **Opinion** from the recon analyst: an evidence-cited reading of what is
   missing, what is weak and what must change, ranked by urgency.
3. **Panel** of 20 personas - different regions, cultures, religions,
   languages, ages, abilities, migration status and competences - proposes
   ideas, each with evidence and a named segment. They may agree with or
   contradict the analyst.
4. **Expand** every passed idea with autonomous brainstorming, no user input.
5. **Vote**: every panelist approves or rejects each idea with a 1-5 score.
6. **Implement** approved ideas in the prototype, `concept.md` and the business
   context, using the design and marketing skills.
7. **Validate** with recon and a short browser check, then repeat.

The loop stops only when the user says stop (`state.json.running = false` or a
`STOP` file at the idea root). There is no maximum round.

## Requirements

| Requirement | Needed for | Notes |
| --- | --- | --- |
| [OpenCode](https://opencode.ai) (V2) | Everything | Runs the primary agent and the subagents. |
| Node.js 22+ | Scripts and MCPs | Checked by the setup script. |
| [OpenDesign](https://open-design.ai) desktop app | Prototype phase | Must be running; the MCP wrapper discovers its daemon. |
| Playwright + Chromium | Recon and browser MCPs | Installed by `npm run setup`. |
| Google Chrome (optional) | Chrome DevTools MCP | Only for the officially supported browser. By default the MCP uses Playwright's Chromium. |

On Windows, if PowerShell blocks `npm`/`npx`, use `npm.cmd` / `npx.cmd` or run:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## Setup

One command prepares the repository:

```sh
npm run setup
```

It checks Node 22+ and the OpenCode CLI, installs the npm dependencies,
installs the Playwright Chromium, verifies both browser MCP servers and checks
whether OpenDesign is reachable. It is safe to run again.

Useful variants:

```sh
npm run check:setup                 # diagnose only, install nothing
node scripts/setup.mjs --skip-browsers
```

Manual equivalent:

```sh
npm install
npx playwright install chromium
node scripts/pw-mcp.mjs --check
node scripts/cdp-mcp.mjs --check
opencode mcp list
```

## Quickstart

```sh
# 1. Prepare everything (dependencies, Chromium, MCP checks)
npm run setup

# 2. Create a workspace for an idea
node scripts/new-idea.mjs "Recipe Remix"

# 3. Open OpenCode in this repository and talk to the swarm orchestrator:
#    "Run the swarm for ideas/recipe-remix"

# 4. Or run the deterministic parts yourself:
node scripts/recon.mjs --target ideas/recipe-remix/prototype \
  --out ideas/recipe-remix/rounds/01/recon

node scripts/consensus.mjs ideas \
  --input ideas/recipe-remix/rounds/01/ideas \
  --out   ideas/recipe-remix/rounds/01/votes-ideas.json

node scripts/consensus.mjs approvals \
  --input   ideas/recipe-remix/rounds/01/votes \
  --catalog ideas/recipe-remix/rounds/01/votes-ideas.json \
  --out     ideas/recipe-remix/rounds/01/votes-approvals.json \
  --quorum 14 --threshold 3.5
```

## The panel

`personas/panel/` holds 20 fictional personas. Each combines an
identity/context layer (region, culture, religion, language, age, ability,
migration status, digital literacy) with a stakeholder competence (product, UX,
engineering, accessibility, security, legal, business, support, florist,
cemetery administrator, funeral director, or simply an impatient user).

They are lenses, not user research: every idea must cite an artifact, and no
persona may invent users, quotes or metrics. The roster is documented in
`personas/panel/README.md` and can be re-instantiated for another market from
the ICP in `product-marketing.md`.

## Voting

| Stage | Rule |
| --- | --- |
| Idea candidates | Weighted score (expectedValue 0.4, confidence 0.2, effort 0.2 inverted, risk 0.2 inverted); score >= 3.5 is expanded |
| Approval | Majority of valid votes (`approvalShare > 0.5`) **and** mean score >= 3.5 **and** at least 14 valid votes |
| Harm hold | 3+ voters flag harm: not approved, second vote with the harm notes |
| Tie-breaks | mean score, then approvals, then effort, then lexical ID - ruled by the chair, never re-scored |

All tallies come from `scripts/consensus.mjs`, never from a model deciding.

## Recon

`scripts/recon.mjs` serves the static prototype on localhost and inspects it
with Playwright. Per page it records:

- title, language, headings, landmarks, text inventory, word count
- links (internal, external, inert), broken internal links and missing anchors
- images without alt text and images that failed to load
- buttons, inputs and accessible names; forms with fields, labels and validation
- console errors, page errors, failed requests and 4xx/5xx responses
- axe-core accessibility violations with node targets
- ARIA snapshot (saved as YAML per page)
- keyboard focus order (first 15 stops)
- horizontal overflow at 390, 768 and 1440 px, with offending elements
- full-page screenshots per viewport
- pixel diff against a previous recon directory, when `--previous` is passed

Output: `recon.json`, `recon.md`, `screenshots/`, `a11y/` and
`screenshots-diff/`.

The raw recon is then read by the `recon-analyst` subagent. It forms an opinion
- missing features, missing content, weak existing screens, regressions and
risks - and returns `recon-opinion.json` with every priority citing the recon
evidence. The 20 panelists receive both the raw recon and that opinion, and are
free to disagree with it.

## Browser MCPs

Two local MCP servers let agents look at the running prototype. They are
auxiliary: `scripts/recon.mjs` remains the official evidence.

| Server | Package | What it is for |
| --- | --- | --- |
| `playwright` | `@playwright/mcp` | Interact: navigate, snapshot, click, fill, dialogs, resize to 390/768/1440, screenshots. |
| `chrome-devtools` | `chrome-devtools-mcp` | Diagnose: console messages with stack traces, network requests, CSS, Lighthouse, performance. |

Both are declared in `.opencode/opencode.jsonc`:

```jsonc
"playwright": {
  "type": "local",
  "command": ["node", "scripts/pw-mcp.mjs"]
},
"chrome-devtools": {
  "type": "local",
  "command": ["node", "scripts/cdp-mcp.mjs"]
}
```

Both wrappers resolve the MCP binary and point it at the Chromium installed by
Playwright, so there is only one browser download. `scripts/pw-mcp.mjs` also
enables `file://` navigation (restricted to what the agent opens) so the
self-contained prototype can be inspected without a server; both run headless,
isolated and with an idle timeout.

Google Chrome is the officially supported browser for the DevTools server, so
`scripts/cdp-mcp.mjs` accepts an override:

```sh
# Windows example
set CDP_CHROME_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe
node scripts/cdp-mcp.mjs --check
```

Checks:

```sh
opencode mcp list
node scripts/pw-mcp.mjs --check
node scripts/cdp-mcp.mjs --check
```

Who can use them:

- `implementer` and `prototype-builder`: full access to both.
- `panelist` (the 20 personas): limited, read-mostly access, propose mode only.
  They may navigate, snapshot, click, type, resize and read console/network, but
  not evaluate scripts, upload files or touch anything outside the prototype.
- `swarm-orchestrator`: allowed during validation to collect evidence.
- `recon-analyst`, `idea-expander`, `consensus-chair`, `solution-generator`: no
  access.

The `browser-verification` skill defines the procedure, evidence contract and
safety rules. Both servers run headless and isolated, with usage statistics and
CrUX lookups disabled for the DevTools server. Agents must only open the
prototype via `file://` or localhost, never external sites, and never handle
credentials or personal data. Screenshots used as evidence are saved under
`ideas/<slug>/rounds/<NN>/browser/`.

## External skills

The template includes adapted local skills. The design and prototype stack is
installed from the ecosystem into `.agents/skills/` (tracked in
`skills-lock.json`). To reinstall or update it:

```sh
npx skills add nexu-io/open-design -s od-default web-prototype discovery-question-form direction-picker refine-critique-loop
npx skills add anthropics/skills -s frontend-design
npx skills add emilkowalski/skills -s animate
npx skills add coreyhaines31/marketingskills -s product-marketing copywriting copy-editing cro
```

Or restore everything from the lockfile with `npx skills install`.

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

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `npm`/`npx` blocked in PowerShell | Use `npm.cmd`/`npx.cmd`, or `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. |
| `node_modules` missing or MCP binary not found | Run `npm install`, then `npm run check:setup`. |
| Playwright browser missing | `npx playwright install chromium`, then `node scripts/cdp-mcp.mjs --check`. |
| Chrome DevTools MCP misbehaves with Playwright's Chromium | Set `CDP_CHROME_PATH` to an installed Google Chrome and restart the MCP. |
| MCP server does not appear in `opencode mcp list` | Check the command path in `.opencode/opencode.jsonc`; run it manually to see the error. |
| OpenDesign MCP fails | Start the OpenDesign desktop app, then `node scripts/od-mcp.mjs --check`. |
| Prototype does not load via `file://` | It may use ES modules; report it and rely on recon screenshots, or serve the folder on localhost. |
| Setup passes but the swarm cannot run | Open OpenCode in the repository root so `.opencode/` config and agents are discovered. |

## Repository layout

```text
.opencode/
  opencode.jsonc              # default agent (swarm-orchestrator), OpenDesign MCP
  agents/                     # swarm-orchestrator, recon-analyst, panelist,
                              # idea-expander, implementer, consensus-chair,
                              # prototype-builder, solution-generator,
                              # legacy orchestrator
  skills/                     # swarm-loop, brainstorming, idea-expansion,
                              # idea-review, consensus-voting,
                              # solution-generation, opendesign-prototype,
                              # browser-verification
.agents/skills/               # external skills (OpenDesign, design, motion, marketing)
skills-lock.json              # external skill sources and versions
personas/
  panel/                      # 20 swarm personas (identity + competence)
  evaluators/                 # legacy review lenses
  solvers/                    # legacy solution lenses
rubrics/
  evaluation.md               # 1-5 scale anchors
  voting.md                   # weights, quorum, majority, stop criteria
  validation.md               # concept, prototype and swarm round gates
templates/                    # JSON schemas and artifact skeletons
scripts/
  setup.mjs                   # one-command environment setup and checks
  new-idea.mjs                # scaffold an idea workspace
  round.mjs                   # round phases, tallies, validation, state, commit
  validate.mjs                # JSON schema check for agent reports
  consensus.mjs               # deterministic vote tallying
  recon.mjs                   # Playwright inspection of the static prototype
  od-mcp.mjs                  # OpenDesign MCP wrapper
  pw-mcp.mjs                  # Playwright MCP wrapper (Playwright Chromium, file://)
  cdp-mcp.mjs                 # Chrome DevTools MCP wrapper (Playwright Chromium)
ideas/<slug>/                 # one workspace per idea
AGENTS.md                     # the contract every agent reads
```

## Per-idea workspace

```text
ideas/<slug>/
  idea.md                     # raw idea
  design.md                   # approved brief from brainstorming
  product-marketing.md        # positioning, ICP, audience
  panel.json                  # the 20 personas used, panel mix, market adaptation
  state.json                  # round, running flag, vote config, stop reason
  concept.md                  # living source of truth
  history.json                # iteration log (append-only)
  rounds/01/
    round.json                # round status
    recon/                    # recon.json, recon-opinion.json, screenshots, a11y
    ideas/                    # one JSON file per panelist
    votes-ideas.json
    expansion-queue.json
    expanded/                 # one JSON file per candidate idea
    votes/                    # one JSON ballot per panelist
    votes-approvals.json
    decisions.json
    implementation/           # one JSON note per approved idea
    validation.json
    recon-after/
  prototype/
    index.html
```

## Defaults

| Setting | Default |
| --- | --- |
| Panel size | 20 |
| Vote quorum | 14 valid votes |
| Approval threshold | mean score >= 3.5 |
| Approval rule | strict majority of valid votes |
| Harm hold | 3+ harm flags |
| Max rounds | none in swarm mode |
| Recon viewports | 390, 768, 1440 |
| Problem weights | impact 0.4, severity 0.3, importance 0.2, confidence 0.1 |
| Solution weights | effectiveness 0.35, feasibility 0.25, complexity 0.15, impact 0.15, new risk 0.10 |
| Idea weights | expected value 0.4, confidence 0.2, effort 0.2 inverted, risk 0.2 inverted |

All of these are configurable per run. See `rubrics/voting.md`.

## Design principles

- **Independence first.** Panelists never see each other's output before
  submitting.
- **Deterministic tallying.** Votes are aggregated by a script, not by an LLM.
- **Evidence over vibes.** Every idea cites the artifact or recon finding it
  came from.
- **Majority decides.** An idea is implemented only after it passes the vote.
- **Diverse panel.** Different lives produce different questions; the roster is
  a lens, never a stereotype.
- **One source of truth.** `concept.md` is updated after every accepted round.
- **Continuous by design.** The swarm has no convergence criterion; the user
  decides when it is done.

## License and attribution

See `ATTRIBUTION.md` for the origin and license of the skills referenced by this
template.
