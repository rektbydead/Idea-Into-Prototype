---
name: Swarm Loop
description: Run the continuous recon, panel, expansion, vote and implement loop over an idea and its prototype
---

# Swarm Loop

## When to use

Every round of the continuous improvement swarm, after the brief exists and the
prototype can be opened. The loop does not converge by design: it runs until the
user stops it. Round artifacts are JSON only.

## Round layout

```text
ideas/<slug>/
  state.json                 running, round, vote config, stop reason
  panel.json                 personas used, technical-depth mix, market adaptation
  history.json               append-only, one entry per round
  concept.md                 source of truth
  rounds/<NN>/
    round.json               open or closed
    recon/                   recon.json, recon-opinion.json, screenshots, a11y
    ideas/<persona>.json     20 idea reports
    votes-ideas.json         deterministic idea tally (I-### IDs)
    expansion-queue.json     passed ideas still to expand
    expanded/<I-XXX>.json    autonomous brainstorming
    votes/<persona>.json     20 vote reports
    votes-approvals.json     deterministic approval tally
    waves.json               approved ideas grouped into implementation waves
    decisions.json           what passed, what was held, dissent
    implementation/<I-XXX>.json
    validation.json          prototype gate + recon after
```

## Agent message protocol

Every subagent writes its own report file and returns only an envelope receipt
matching `templates/envelope.schema.json`:

```json
{ "type": "idea", "round": 3, "persona": "Marta", "status": "ok", "path": "rounds/03/ideas/marta-blind-a11y.json", "ids": [] }
```

No prose, no markdown, no pasted report in the reply. The orchestrator passes
paths, never file contents, and validates each file with
`node scripts/validate.mjs --schema <schema> --input <path>` before using it.
An invalid file is repaired by the same agent or rejected; it is never
interpreted.

The user sees one line per phase at most, for example
`Round 03: 20 ideas, 5 passed, 3 approved, 2 implemented`.

## Phase contract

| Phase | Who | Gate to continue |
| --- | --- | --- |
| Panel setup | `swarm-orchestrator` asks the user once | `panel.json` records the technical-depth mix |
| Recon | orchestrator runs `scripts/recon.mjs` | `recon.json` exists and every page was visited or the failure is recorded |
| Recon opinion | one `recon-analyst` subagent | `recon-opinion.json` exists, schema-valid, every priority cites evidence |
| Panel | 20 `panelist` subagents, parallel | 20 reports saved and schema-valid |
| Idea tally | `node scripts/round.mjs tally-ideas` | `votes-ideas.json` exists with assigned IDs |
| Expansion | `idea-expander` subagents, batches of 10 | every passed idea has an expanded JSON file |
| Vote | 20 `panelist` subagents, parallel | 20 vote reports saved |
| Approval tally | `node scripts/round.mjs tally-approvals` | every idea has `approved`, `rejected` or `hold` |
| Implementation queue | `node scripts/round.mjs implementation-queue` | `waves.json` groups approved ideas by flow or screen, max 3 per wave |
| Implement | `implementer` subagents, one wave at a time through OpenDesign | each approved idea has an implementation note |
| Validate | orchestrator | `validation.json` is schema-valid and the prototype gate passes |
| Finalize | `node scripts/round.mjs finalize` | state and history updated, round committed |

Start each round with `node scripts/round.mjs init --idea <slug> --round <NN>`.
Check the round with `node scripts/round.mjs validate --idea <slug> --round <NN>`.

## Panel setup

Ask once per idea, after the brief is approved and before round 1 (ask again
only if the ICP in `product-marketing.md` changes). One question, multiple
choice plus a free-form option:

> How should the 20 personas be profiled?
> - **A. Representative** - focus on end users; about 6 with a professional competence.
> - **B. Hybrid (recommended)** - keep the diversity, raise 8-10 personas to a technical competence (UI/UX, accessibility, frontend, design systems, content) so they can argue for a concrete UI.
> - **C. Technical** - majority design/product/engineering, a small representative minority, for prototypes whose main goal is interface quality.
> - **D. Custom** - the user names the mix.

Record in `panel.json`: `mix`, `competencesSwapped`, `rationale` and
`marketAdaptation`. The choice changes competences only, never identities, and
the coverage rules in `personas/panel/README.md` always survive it.

## Spawn templates

Recon opinion:

```text
Round <NN>.

Recon: <recon.json path> (screenshots in <dir>, ARIA in <dir>)
Concept: <concept path>
Business: <product-marketing path>
Schema: templates/recon-opinion.schema.json
Write: rounds/<NN>/recon/recon-opinion.json

Read what Playwright measured and give your opinion: what is missing, what is
weak, what must change, what strengths must survive. Cite evidence for every
priority. Do not read other agents' output. Return only the envelope receipt.
```

Panel (propose):

```text
Round <NN>. Mode: propose.

Persona: read <persona path> and adopt it exactly.
Concept: <concept path>
Business: <product-marketing path>
Recon: <recon.json path> (screenshots in <dir>)
Recon opinion: <recon-opinion.json path>
Schema: templates/idea.schema.json
Write: rounds/<NN>/ideas/<persona>.json

Find ideas that would improve this application for the people you represent.
You may agree with or contradict the recon opinion, but cite evidence.
Do not read another panelist's output. Return only the envelope receipt.
```

Expansion:

```text
Expand these ideas: <I-001, I-002, ...>
Idea entries: <from votes-ideas.json>
Concept: <path> | Business: <path> | Recon: <path>
Schema: templates/expansion.schema.json
Write each: rounds/<NN>/expanded/<I-XXX>.json

Follow the idea-expansion skill. Always fill `flow` and `screens`, they group
the implementation waves. Return one envelope receipt per idea, or one receipt
listing every path in ids.
```

Vote:

```text
Round <NN>. Mode: vote.

Persona: read <persona path> and adopt it exactly.
Catalog: <votes-ideas.json path>
Expanded ideas: <expanded dir>
Schema: templates/vote.schema.json
Write: rounds/<NN>/votes/<persona>.json

Approve or reject each idea, score 1-5, flag harm to a segment you represent.
Do not read another voter's output. Return only the envelope receipt.
```

Implementation wave:

```text
Round <NN>. Implement wave <W-01> (<key>): <I-XXX, I-YYY, I-ZZZ>.

Ideas (JSON): <expanded paths>
Approved in: <votes-approvals.json path>
Waves: <waves.json path>
Concept excerpt: <the screens and states involved>
Design system: <project path or tokens file>
OpenDesign project: <ideas/slug>
Schema: templates/implementation.schema.json
Write one note per idea: rounds/<NN>/implementation/<I-XXX>.json

Load refine-critique-loop (od-default only as fallback). Keep the design system
and direction already in the project: do not re-pick them. Make the changes
inside OpenDesign, never in prototype/index.html. Poll get_run every 30-60s;
never cancel or relaunch. Record polls, durationMs, runId and previewUrl in
every note. If one idea is blocked, continue with the others and mark it
blocked with the missing piece. Return one envelope receipt per wave.
```

## Majority rule

An idea is approved when, over valid votes:

```text
approvalShare > 0.5  AND  meanScore >= 3.5  AND  validVotes >= 14
```

`approvalShare = approvals / (approvals + rejections)`.

If at least 3 voters set `harmFlag`, the idea is `hold`, not approved. Run a
second vote that includes the harm notes. If it still passes with a majority,
record the dissent in `decisions.json` and let the user decide. Never implement
a `hold`.

## Implementation rules

- Build the waves first: `node scripts/round.mjs implementation-queue`. It groups
  approved ideas by `flow` (or the first screen) with at most three ideas per
  wave and respects dependencies.
- Only `approved` ideas, one wave at a time. OpenDesign has one project per idea
  and one artifact, so parallel waves would collide.
- The wave prompt is lean: idea JSON, concept excerpt, design-system path, the
  screens and states involved, acceptance criteria. No full recon, no full
  marketing doc, no pasted artifact. Pass paths, not contents.
- Keep the project and the visual direction already chosen. Load
  `refine-critique-loop` for targeted patches; `od-default` is only a fallback.
  Do not re-run `direction-picker` unless the direction is genuinely unresolved.
- Poll `get_run` every 30-60 seconds. Never cancel a run the user did not ask to
  cancel, never relaunch it, and reuse the same `requestId` after a timeout.
- The implementer commissions the change in OpenDesign. The orchestrator pulls
  the result with `get_artifact` once per wave and writes `prototype/index.html`;
  no agent edits that file directly.
- The implementer writes one `implementation/<I-XXX>.json` per idea with the
  shared OpenDesign `runId`, the `wave`, `polls`, `durationMs`, checks and a
  `conceptEntry`.
- The orchestrator appends `conceptEntry` to `concept.md` and updates
  `product-marketing.md` when the business framing changes.
- After a wave, run recon into `recon-after` and write `validation.json`
  (`templates/validation.schema.json`) when the round is done. A new axe
  violation, console error, broken link, overflow or missing alt is a
  regression: record it and feed it to the next round.
- If an idea is `blocked`, keep the note and continue with the rest of the wave.
  Do not fake the change.

## Finalize and commit

`node scripts/round.mjs finalize --idea <slug> --round <NN>` writes
`decisions.json`, appends `history.json`, closes `round.json`, advances
`state.json` and commits the idea folder
(`round NN: <a> approved, <i> implemented`). Add `--push` only when the user
asked. Add `--no-commit` only for a dry run.

## Stop and state

`state.json`:

```json
{
  "mode": "swarm",
  "round": 1,
  "running": true,
  "target": "prototype/index.html",
  "panel": 20,
  "panelMix": null,
  "artifacts": "json",
  "commit": true,
  "vote": { "rule": "majority", "quorum": 14, "threshold": 3.5 },
  "stopReason": null
}
```

Before each round: if `running` is false or a `STOP` file exists at the idea
root, stop and write the reason. Otherwise run the round and increment.

## Failure behavior

- A failed subagent: retry once, then record it in `history.json` and continue
  with the remaining reports. Quorum is 14 of 20, so up to 6 failures are
  tolerated; below that the round has no valid vote and is repeated.
- A failed recon: fix the target path or the prototype first. Never let the
  panel evaluate without evidence.
- A failed recon analyst: record it, let the panel work from the raw recon, and
  repeat the analyst next round. Never invent its opinion.
- An empty candidate list: report it, record which flows were covered, and next
  round rotate the emphasis (different personas lead, different pages, deeper
  states).
