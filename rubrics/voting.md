# Voting Rubric

The consensus contract. `scripts/consensus.mjs` implements it; this document
explains it and defines the defaults.

## Score

For each item, per agent:

```text
agent_score = sum(criterion * weight) / sum(weights present)
item_score  = mean(agent_score across agents)
```

Inverted criteria (solutions): `complexity` and `newRisk` contribute `6 - value`.

## Default weights

**Problems**

| Criterion | Weight |
| --- | --- |
| impact | 0.4 |
| severity | 0.3 |
| importance | 0.2 |
| confidence | 0.1 |

**Solutions**

| Criterion | Weight |
| --- | --- |
| effectiveness | 0.35 |
| feasibility | 0.25 |
| complexity (inverted) | 0.15 |
| impact | 0.15 |
| newRisk (inverted) | 0.10 |

Override per run with `--weights key=value,...`.

## Quorum and threshold

- `threshold` (default 4.0): minimum score for an item to be considered.
- `quorum` (default 3): minimum number of agents that must raise it.
- An item **passes** when `score >= threshold AND votes >= quorum`.
- An item is **flagged** when `score >= threshold` but it lacks quorum. It goes
  to the watch list, not automatically to the solution round.

## Tally output

```json
{
  "mode": "problems",
  "config": { "weights": {}, "threshold": 4, "quorum": 3 },
  "ranked": [
    {
      "id": "P-001",
      "rank": 1,
      "title": "...",
      "category": "security",
      "score": 4.55,
      "votes": 4,
      "dissent": 0,
      "quorumMet": true,
      "flagged": true,
      "passed": true,
      "agents": ["Security & Privacy Reviewer", "..."],
      "description": "..."
    }
  ]
}
```

For solutions, entries also include `problem` and `rankWithinProblem`.

## Selection

- Problems: all passed entries, top 5 by default.
- Solutions: within each problem group, the highest-ranked passed entry is
  selected; the next one is the runner-up.

## Tie-breaks

Only at the cut line, or for duplicate entries, and only by the chair:

1. Higher `severity` (problems) / `effectiveness` (solutions).
2. Higher `impact`.
3. More agents raised it.
4. Lower `complexity` (solutions).
5. Lower lexical ID.

The chair's ruling is recorded in `decisions.md`; the chair never re-scores.

## Dissent

Record when:

- an agent scored a passed item below 3, or
- an agent scored a rejected item above 4.

Dissent goes in `problems.md` / `decisions.md` with the persona name. It is
information for the next round, not a blocker.

## Round lifecycle

```text
evaluate -> tally problems -> (chair) -> solve -> tally solutions
        -> (chair) -> integrate -> update concept -> next round
```

After each tally: update `state.json`, append `history.md`, update `concept.md`
before the next evaluation.

## Stop criteria

Stop when any is true **and** validation passes:

- No open problem with `passed: true` and `score >= 4.0`.
- `round >= maxRounds` (default 3).
- Two consecutive rounds with no new passed problem.

If you stop because of `maxRounds` while high-priority problems remain open, the
final report must say so. Never present a capped run as a converged one.
