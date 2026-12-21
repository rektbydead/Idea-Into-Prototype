---
name: Consensus Voting
description: Deterministic scoring, quorum, tie-breaking and stop criteria for problem, solution and idea votes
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

**Ideas** (candidate ranking, default weights):

| Criterion | Weight | Meaning |
| --- | --- | --- |
| expectedValue | 0.4 | How much it improves the app for the segment |
| confidence | 0.2 | How sure the panelist is, given the evidence |
| effort | 0.2 | Inverted: `6 - value` |
| risk | 0.2 | Inverted: `6 - value` |

Ideas are then approved by a separate vote: each panelist votes
`approve`/`reject` plus a 1-5 score. An idea passes with a majority of valid
votes (`approvalShare > 0.5`), a mean score `>= 3.5` and at least 14 valid votes.
If at least 3 voters flag harm, the idea is `hold`, not approved, and goes to a
second vote that includes the harm notes.

## Running the tally

```sh
node scripts/consensus.mjs problems \
  --input ideas/<slug>/rounds/<NN>/evaluations \
  --out   ideas/<slug>/rounds/<NN>/votes-problems.json

node scripts/consensus.mjs solutions \
  --input ideas/<slug>/rounds/<NN>/solutions \
  --out   ideas/<slug>/rounds/<NN>/votes-solutions.json

node scripts/consensus.mjs ideas \
  --input ideas/<slug>/rounds/<NN>/ideas \
  --out   ideas/<slug>/rounds/<NN>/votes-ideas.json

node scripts/consensus.mjs approvals \
  --input   ideas/<slug>/rounds/<NN>/votes \
  --catalog ideas/<slug>/rounds/<NN>/votes-ideas.json \
  --out     ideas/<slug>/rounds/<NN>/votes-approvals.json \
  --quorum 14 --threshold 3.5
```

Options: `--threshold <n>` (default 4.0 for problems/solutions, 3.5 for
ideas/approvals), `--quorum <n>` (default 3 for problems/solutions, 1 for ideas,
14 for approvals), `--weights impact=0.4,severity=0.3,...`.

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
- For approvals, an entry is implemented only when `decision` is `approved`.
  `hold` (harm flagged by 3+ voters) goes to a second vote. `rejected` is not
  implemented, but its dissent is kept for the next round.

## Tie-breaks (chair)

Applied in order, only at the cut line or for duplicates:

1. Higher `severity` (problems), `effectiveness` (solutions) or `meanScore`
   (approvals).
2. Higher `impact`.
3. More agents raised it (or more approvals).
4. Lower `complexity` (solutions) or lower `effort` (ideas).
5. Lower lexical ID.

The chair writes the ruling to `rounds/<NN>/chair.json` (`decisions.json` when
the orchestrator folds it in); it never re-scores the round.

## Dissent

Record dissent when an agent scored a passed item below 3, or a rejected item
above 4. Dissent is information, not a blocker: it goes in the tally
(`decisions.json`) with the agent's persona.

## Stop criteria

**Classic review mode** stops when any of these is true, and validation has
passed:

- No open problem with `passed: true` and `score >= 4.0` remains.
- The maximum number of rounds (`state.json > maxRounds`, default 3) is reached.
- Two consecutive rounds produce no new passed problem.

If the maximum is reached with open high-priority problems, say so explicitly in
the final report instead of declaring success.

**Swarm mode** does not converge by design. It stops only when the user says
stop, `state.json.running` is false, or a `STOP` file exists at the idea root.
There is no maximum round. If a round approves nothing, report it and continue
with a different emphasis; never present a stalled round as progress.

## Round transitions

After the tally and the chair ruling:

1. Update `state.json` (`round`, `status`, `history`).
2. Let `scripts/round.mjs finalize` append the `history.json` entry: round,
   problems passed, solutions selected, changes to the concept, open questions.
3. Update `concept.md` before the next evaluation round.
