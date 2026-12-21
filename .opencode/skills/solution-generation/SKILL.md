---
name: Solution Generation
description: Research and structure solution proposals for one prioritized problem
---

# Solution Generation

## When

After the problem tally, for passed problems only. Never before `problems.md`
and `votes-problems.json` exist.

## Spawning

For each problem (top 5 by default), spawn **two** `solution-generator`
subagents with different solver personas, in parallel. Give each prompt:

```text
Problem <P-001>: <title> - <description>
Score <n> | votes <n> | dissent <n>

Persona: read <persona path> and adopt its lens.

Context:
- <design/concept path>
- <product-marketing path, if any>

Output: one JSON object matching templates/solution.schema.json.
Return the JSON only. Do not read other solvers' output. Do not write files.
```

## What a good proposal looks like

- 2-3 **genuinely different** approaches, not three shades of the same idea.
- Concrete pros and cons: what it fixes, what it costs, who it affects.
- Smallest change that solves the problem well comes first.
- Concept-level, not implementation code. No frameworks, no file names, no
  pseudo-code unless the concept itself is technical.
- Assumptions marked as assumptions.
- Honest scores. A solution that solves the problem but is unbuildable is a
  low feasibility score, not a high effectiveness one.

## Output contract

```json
{
  "agent": "solution-generator",
  "persona": "Solution Architect",
  "problem": "P-001",
  "solutions": [
    {
      "title": "Short name",
      "description": "The proposal",
      "approach": "How it works at concept level",
      "pros": ["..."],
      "cons": ["..."],
      "effectiveness": 5,
      "feasibility": 4,
      "complexity": 2,
      "impact": 4,
      "newRisk": 1,
      "risks": ["New problem this could introduce"],
      "evidence": ["concept.md > Core flows"]
    }
  ]
}
```

The orchestrator saves each report as
`rounds/<NN>/solutions/<persona>-<problem-id>.json`.

## After

Run the solution tally (`consensus-voting`), then write the tally to
`decisions.json`. Do not integrate a solution that was not selected.
