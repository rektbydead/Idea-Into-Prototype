---
name: Idea Review
description: Run one independent multi-persona evaluation round of an application idea and produce structured findings
---

# Idea Review

## When to use

At the start of every round, after the brief is approved and before any solution
work. One round = one independent evaluation of the current idea version.

## Inputs

Read, in this order:

1. `ideas/<slug>/design.md` (or `concept.md` after the first integration).
2. `ideas/<slug>/product-marketing.md`, if it exists.
3. `ideas/<slug>/concept.md`, if it exists.
4. Previous rounds' `decisions.json` and `votes-problems.json`, to know what is
   already resolved.

## Roster

Use every persona in `personas/evaluators/` by default (six). The orchestrator
may add or remove personas per round, but must record why in `history.json`.

## Spawning

Spawn all evaluators **in the same message** so they run in parallel. Each prompt
must contain:

```text
Round <NN> of the idea at <idea paths>.

Persona: read <persona path> and adopt its lens exactly.

Artifacts:
- <design/concept path>
- <product-marketing path, if any>

Already resolved problems (do not re-raise without new evidence):
- <P-001 title> ...

Output: one JSON object matching templates/problem.schema.json.
In swarm mode write it to the path you are given and return only the envelope
receipt (templates/envelope.schema.json). Return the JSON only. Do not read
other evaluations.
```

## Output contract

Each evaluator returns:

```json
{
  "agent": "evaluator",
  "persona": "Product Strategist",
  "round": 1,
  "problems": [
    {
      "title": "Specific problem statement",
      "description": "What is wrong and why it matters",
      "category": "product",
      "severity": 4,
      "impact": 5,
      "importance": 4,
      "confidence": 4,
      "evidence": ["design.md > Target user"],
      "proposedDirection": "Optional hint, not a solution"
    }
  ]
}
```

The orchestrator saves each report as
`rounds/<NN>/evaluations/<persona>.json`. In swarm mode the agent writes that
file itself and returns only the envelope receipt; in the legacy pipeline it
returns the JSON and the orchestrator saves it.

## Quality bar

- Findings are concrete and falsifiable, not "could be better".
- One finding per root cause; symptoms go in `evidence`.
- Scores use the anchors in `rubrics/evaluation.md`, not relative ranking.
- The persona lens must be visible: a security reviewer and a UX researcher
  should not produce the same list.
- Strengths are not required in the output; if a persona wants to note one, it
  goes in the finding's `description` as context, not as a problem.

## After the round

Run the tally as described in `consensus-voting`, write the tally JSON, and only
then move to solution generation.
