# AGENTS.md

This repository is a template for a multi-agent application-idea review and
consensus system. Agents refine an idea through independent evaluation, voting,
solution generation and validation, then build an HTML prototype with OpenDesign.

## Pipeline

```text
0. Brainstorm         user + orchestrator -> design brief approved
1. Evaluate           evaluator personas, independent, in parallel
2. Problem consensus  deterministic tally -> prioritized problem list
3. Solve              solution personas, independent, per problem
4. Solution consensus deterministic tally -> best solution per problem
5. Integrate          update concept.md, re-evaluate, repeat
6. Prototype          OpenDesign + frontend polish -> prototype/index.html
```

## Agent roles

| Agent | Mode | Responsibility |
| --- | --- | --- |
| `orchestrator` | primary | Runs the loop, spawns subagents, tallies votes, updates artifacts, enforces gates. Never evaluates or decides on its own. |
| `evaluator` | subagent | Evaluates the idea from one persona's perspective and returns structured findings. |
| `solution-generator` | subagent | Proposes solutions for one prioritized problem from one persona's perspective. |
| `consensus-chair` | subagent | Resolves ties and classification conflicts only; records dissent. |
| `prototype-builder` | subagent | Builds the final HTML prototype with OpenDesign and design skills. |

## Workspace contract

Every run lives in its own folder:

```text
ideas/<slug>/
  idea.md  design.md  product-marketing.md  state.json
  concept.md  history.md
  rounds/<NN>/
    evaluations/<persona>.json
    problems.md
    votes-problems.json
    solutions/<persona>-<problem>.json
    votes-solutions.json
    decisions.md
  prototype/index.html
```

- `concept.md` is the single source of truth for the current version of the idea.
- `history.md` is append-only: one entry per round with decisions and changes.
- Never edit files inside another idea's folder.

## Non-negotiable rules

1. **Independence.** Evaluators and solvers must not see each other's output
   before submitting their own.
2. **Structured output.** Findings follow `templates/problem.schema.json` and
   proposals follow `templates/solution.schema.json`.
3. **Evidence.** Every finding cites the artifact (file and section) it comes
   from. No invented facts, users, quotes or metrics.
4. **Stable IDs.** Reuse an existing problem ID when a finding is about a known
   problem. New problems get a title; the tally assigns IDs.
5. **Deterministic consensus.** Aggregate votes with
   `node scripts/consensus.mjs`, never by asking a model to "decide".
6. **Gates.**
   - No solution generation before the problem tally.
   - No integration before the solution tally.
   - No prototype before `rubrics/validation.md` passes for the concept.
7. **Prototype precedence.** The OpenDesign design system is authoritative for
   visual identity. `frontend-design` critiques, `animate` handles motion,
   marketing skills improve copy and conversion. None of them may change the
   approved concept.
8. **Language.** Repository docs and generated artifacts are written in English.
9. **Prototype output.** A self-contained HTML file that opens in a browser
   without a build step or network access.
10. **OpenDesign isolation.** The OpenDesign daemon is shared. Create and use
    only the project for the current idea, pass it explicitly in every tool
    call, and never read, write or delete another project.

## Commands

```sh
node scripts/new-idea.mjs "<Idea name>"
node scripts/consensus.mjs problems  --input <evaluations dir> --out <votes.json>
node scripts/consensus.mjs solutions --input <solutions dir>   --out <votes.json>
```

## Skills

| Skill | Used by | Purpose |
| --- | --- | --- |
| `brainstorming` | orchestrator | Turn the raw idea into an approved brief. |
| `idea-review` | evaluator | Persona roster, evaluation rubric, output contract. |
| `consensus-voting` | orchestrator, chair | Scoring, quorum, tie-breaks, stop criteria. |
| `solution-generation` | solution-generator | How to research and structure proposals. |
| `opendesign-prototype` | prototype-builder | OpenDesign handoff, precedence, acceptance checklist. |

External skills used in the prototype phase: OpenDesign workflow skills
(`od-default`, `web-prototype`, `discovery-question-form`, `direction-picker`,
`refine-critique-loop`), `frontend-design`, `animate`, and selected marketing
skills (`product-marketing`, `copywriting`, `copy-editing`, `cro`).
