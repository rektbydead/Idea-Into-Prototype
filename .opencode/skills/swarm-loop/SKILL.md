---
name: Swarm Loop
description: Run the continuous recon, panel, expansion, vote and implement loop over an idea and its prototype
---

# Swarm Loop

## When to use

Every round of the continuous improvement swarm, after the brief exists and the
prototype can be opened. The loop does not converge by design: it runs until the
user stops it.

## Round layout

```text
ideas/<slug>/
  state.json                 running, round, vote config, stop reason
  concept.md                 source of truth
  history.md                 append-only
  rounds/<NN>/
    recon/                   recon.json, recon.md, recon-opinion.json, screenshots, a11y
    ideas/<persona>.json     20 idea reports
    votes-ideas.json         deterministic idea tally (I-### IDs)
    expanded/<I-XXX>.md      autonomous brainstorming
    votes/<persona>.json     20 vote reports
    votes-approvals.json     deterministic approval tally
    decisions.md             what passed, what was held, dissent
    implementation/<I-XXX>.md
    validation.md            prototype gate + recon after
    browser/                 optional screenshots/snapshots from the browser check
```

## Phase contract

| Phase | Who | Gate to continue |
| --- | --- | --- |
| Panel setup | `swarm-orchestrator` asks the user once | `panel.md` records the technical-depth mix |
| Recon | orchestrator runs `scripts/recon.mjs` | `recon.json` exists and every page was visited or the failure is recorded |
| Recon opinion | one `recon-analyst` subagent | `recon-opinion.json` exists, schema-valid, every priority cites evidence |
| Panel | 20 `panelist` subagents, parallel | 20 reports saved and schema-valid |
| Idea tally | `scripts/consensus.mjs ideas` | `votes-ideas.json` exists with assigned IDs |
| Expansion | `idea-expander` subagents, batches of 5 | every passed idea has an expanded file |
| Vote | 20 `panelist` subagents, parallel | 20 vote reports saved |
| Approval tally | `scripts/consensus.mjs approvals --quorum 14 --threshold 3.5` | every idea has `approved`, `rejected` or `hold` |
| Implement | `implementer` subagents, batches of 3 | each approved idea has an implementation note |
| Validate | orchestrator | prototype gate passes; recon after recorded; browser check recorded or waived with a reason |

## Panel setup

Ask once per idea, after the brief is approved and before round 1 (ask again
only if the ICP in `product-marketing.md` changes). One question, multiple
choice plus a free-form option:

> How should the 20 personas be profiled?
> - **A. Representative** - focus on end users; about 6 with a professional competence.
> - **B. Hybrid (recommended)** - keep the diversity, raise 8-10 personas to a technical competence (UI/UX, accessibility, frontend, design systems, content) so they can argue for a concrete UI.
> - **C. Technical** - majority design/product/engineering, a small representative minority, for prototypes whose main goal is interface quality.
> - **D. Custom** - the user names the mix.

Record in `panel.md`: the chosen mix, which personas swapped competence, and
the rationale. The choice changes competences only, never identities, and the
coverage rules in `personas/panel/README.md` always survive it.

## Spawn templates

Recon opinion:

```text
Round <NN>.

Recon: <recon.json path> (screenshots in <dir>, ARIA in <dir>)
Concept: <concept path>
Business: <product-marketing path>
Schema: templates/recon-opinion.schema.json

Read what Playwright measured and give your opinion: what is missing, what is
weak, what must change, what strengths must survive. Cite evidence for every
priority. Return JSON only. Do not read other agents' output.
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

Find ideas that would improve this application for the people you represent.
You may agree with or contradict the recon opinion, but cite evidence.
Do not read another panelist's output. Do not write files. Return JSON only.
```

Vote:

```text
Round <NN>. Mode: vote.

Persona: read <persona path> and adopt it exactly.
Catalog: <votes-ideas.json path>
Expanded ideas: <expanded dir>
Schema: templates/vote.schema.json

Approve or reject each idea, score 1-5, flag harm to a segment you represent.
Do not read another voter's output. Do not write files. Return JSON only.
```

Expansion:

```text
Expand these ideas: <I-001, I-002, ...>
Idea entries: <from votes-ideas.json>
Concept: <path> | Business: <path> | Recon: <path>
Follow the idea-expansion skill. Return markdown only.
```

## Majority rule

An idea is approved when, over valid votes:

```text
approvalShare > 0.5  AND  meanScore >= 3.5  AND  validVotes >= 14
```

`approvalShare = approvals / (approvals + rejections)`.

If at least 3 voters set `harmFlag`, the idea is `hold`, not approved. Run a
second vote that includes the harm notes. If it still passes with a majority,
the orchestrator records the dissent in `decisions.md` and may implement it;
if the harm is about a protected or vulnerable segment, leave it to the user to
decide.

## Implementation rules

- Only `approved` ideas.
- Each implementer updates the prototype, `concept.md`, and
  `product-marketing.md` when the business framing changes.
- After implementation, run recon into `recon-after` and compare the visual
  diff. A new axe violation, console error, broken link, overflow or missing alt
  is a regression: record it and feed it to the next round.
- Then run a short browser check with the `browser-verification` skill: exercise
  the flows the approved ideas touched, read console and network, and save
  screenshots under `browser/`. Record the result in `validation.md`. Recon
  remains the official evidence; the browser check only adds what recon cannot
  see (interaction, dialogs, submitted states).
- If an idea is `blocked`, keep the note and move on. Do not fake the change.

## Stop and state

`state.json`:

```json
{
  "mode": "swarm",
  "round": 1,
  "running": true,
  "target": "prototype/index.html",
  "panel": 20,
  "vote": { "rule": "majority", "quorum": 14, "threshold": 3.5 },
  "stopReason": null
}
```

Before each round: if `running` is false or a `STOP` file exists at the idea
root, stop and write the reason. Otherwise run the round and increment.

## Failure behavior

- A failed subagent: retry once, then record it in `history.md` and continue
  with the remaining reports. Quorum is 14 of 20, so up to 6 failures are
  tolerated; below that the round has no valid vote and is repeated.
- A failed recon: fix the target path or the prototype first. Never let the
  panel evaluate without evidence.
- A failed recon analyst: record it, let the panel work from the raw recon, and
  repeat the analyst next round. Never invent its opinion.
- An empty candidate list: report it, record which flows were covered, and next
  round rotate the emphasis (different personas lead, different pages, deeper
  states).
