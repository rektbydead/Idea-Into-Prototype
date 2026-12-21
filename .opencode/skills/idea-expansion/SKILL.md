---
name: Idea Expansion
description: Deepen a candidate idea through autonomous brainstorming, answering the questions from artifacts instead of the user
---

# Idea Expansion

A thin autonomous layer over the `brainstorming` skill. The brainstorming
conversation normally asks the user one question at a time. Here nobody can
answer, so you answer from the artifacts and mark what you could not verify.

## Procedure

1. Restate the idea in one sentence: what changes, for whom, and why now.
2. Ask the brainstorming questions, in order:
   - What kind of thing is this, and what makes it special?
   - Why now, and what does success look like?
   - Goals, non-goals and anti-goals?
   - What prior art exists in the concept or the prototype?
   - What is the current state, and what was already tried?
   - What details matter to the segment it serves?
3. For each question, answer from `concept.md`, `product-marketing.md`,
   `recon.json`, screenshots or the expanded idea itself. If the artifact does
   not answer, write `Assumption:` with a confidence level.
4. Put two or three real ways to implement it on the table, with trade-offs.
   Recommend one and say why.
5. Play the idea back in 200-300 words: what it is for, who it serves, how it
   behaves. Only artifact-supported statements go in as fact.
6. Size the work: a slice for this round, and what is deferred.
7. Write the acceptance criteria as testable statements.
8. Produce the markdown in the format requested by the `idea-expander` agent.

## Quality bar

- Deeper, not different: the idea keeps its identity.
- Every claim is traceable, or explicitly an assumption.
- Include the states: empty, loading, error, success.
- Include who might be excluded or harmed.
- If it duplicates an existing feature or an already-resolved problem, say so
  and recommend dropping it.

## Red flags

| Thought | Reality |
| --- | --- |
| "The user would probably want..." | That is an assumption. Label it. |
| "I'll add this other feature too" | No. Expand this idea, do not replace it. |
| "The evidence is obvious" | Then cite it. |
| "Everyone will love it" | Name the segment and the dissent. |
