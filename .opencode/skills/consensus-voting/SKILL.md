---
name: Consensus Voting
description: Deterministic scoring, quorum, tie-breaking and stop criteria for problem and solution votes
---

# Consensus Voting

Votes are aggregated by `scripts/consensus.mjs`, never by asking a model to
decide. The script is deterministic and the rules below are its contract.

## Scoring

Every criterion is scored 1-5 by each agent. An item's score is the weighted
average of its criteria, then the mean across agents.

**Problems** (default weights):

| Criterion | Weight | Meaning |
| --- | --- | --- |
| impact | 0.4 | How much it hurts the user or the business |
| severity | 0.3 | How bad it is when it happens |
| importance | 0.2 | How much it matters for the app's success |
| confidence | 0.1 | How sure the agent is, given the evidence |

**Solutions** (default weights):

| Criterion | Weight | Meaning |
| --- | --- | --- |
| effectiveness | 0.35 | Does it solve the problem |
| feasibility | 0.25 | Can it be done with the resources at hand |
| complexity | 0.15 | Inverted: `6 - value` |
| impact | 0.15 | Effect on the application as a whole |
| newRisk | 0.10 | Inverted: `6 - value` |

## Running the tally

```sh
node scripts/consensus.mjs problems \
  --input ideas/<slug>/rounds/<NN>/evaluations \
  --out   ideas/<slug>/rounds/<NN>/votes-problems.json

node scripts/consensus.mjs solutions \
  --input ideas/<slug>/rounds/<NN>/solutions \
  --out   ideas/<slug>/rounds/<NN>/votes-solutions.json
```

Options: `--threshold <n>` (default 4.0), `--quorum <n>` (default 3),
`--weights impact=0.4,severity=0.3,...`.

## Reading the output

Each ranked entry has `id`, `rank`, `score`, `votes`, `dissent`, `quorumMet`,
`flagged` (score >= threshold) and `passed` (score >= threshold AND votes >=
quorum).

## Decision rules

- A problem **passes** when `passed` is true.
- A high-score item without quorum stays on the **watch list** in
  `problems.md`. It does not enter the solution round unless the chair rules
  that it should (for example a single-agent critical security finding).
- For solutions, the **selected** entry per problem is the highest-ranked one
  that passed. Record the runner-up.
- Entries with no votes are not ranked.

## Tie-breaks (chair)

Applied in order, only at the cut line or for duplicates:

1. Higher `severity` (problems) or `effectiveness` (solutions).
2. Higher `impact`.
3. More agents raised it.
4. Lower `complexity` (solutions).
5. Lower lexical ID.

The chair writes the ruling to `decisions.md`; it never re-scores the round.

## Dissent

Record dissent when an agent scored a passed item below 3, or a rejected item
above 4. Dissent is information, not a blocker: it goes in `problems.md` /
`decisions.md` with the agent's persona.

## Stop criteria

The loop stops when any of these is true, and validation has passed:

- No open problem with `passed: true` and `score >= 4.0` remains.
- The maximum number of rounds (`state.json > maxRounds`, default 3) is reached.
- Two consecutive rounds produce no new passed problem.

If the maximum is reached with open high-priority problems, say so explicitly in
the final report instead of declaring success.

## Round transitions

After the tally and the chair ruling:

1. Update `state.json` (`round`, `status`, `history`).
2. Append a `history.md` entry: round, problems passed, solutions selected,
   changes to the concept, open questions.
3. Update `concept.md` before the next evaluation round.
