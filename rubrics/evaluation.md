# Evaluation Rubric

Every finding is scored 1-5 on four criteria. These anchors keep different
personas comparable without forcing them to agree.

## Scale anchors

### Severity - how bad is it when it happens

| Score | Anchor |
| --- | --- |
| 1 | Cosmetic. Nobody changes behavior. |
| 2 | Annoying. Some users notice, work continues. |
| 3 | Real friction. Users lose time or get confused. |
| 4 | Blocks a core task, or loses data, or undermines trust. |
| 5 | Harm to people, money, security or privacy; or the product cannot work. |

### Impact - how much of the product or audience it touches

| Score | Anchor |
| --- | --- |
| 1 | One edge case, one screen, rare user. |
| 2 | A secondary flow or a small segment. |
| 3 | A main flow for some users. |
| 4 | A core flow for most users, or the whole first-run experience. |
| 5 | The product's reason to exist, or every user. |

### Importance - how much it matters for the app's success

| Score | Anchor |
| --- | --- |
| 1 | Nice to fix someday. |
| 2 | Improves polish. |
| 3 | Should be fixed before a public launch. |
| 4 | Must be fixed before the concept is validated. |
| 5 | The idea cannot succeed without addressing it. |

### Confidence - how sure are you, given the evidence

| Score | Anchor |
| --- | --- |
| 1 | Speculation. The concept says nothing. |
| 2 | Plausible inference from a related part. |
| 3 | The concept implies it but does not show it. |
| 4 | The concept states it, with a clear flaw. |
| 5 | Directly demonstrated by the artifact. |

## Categories

`product`, `ux`, `technical`, `security`, `business`, `accessibility`,
`performance`, `other`.

## Evidence rules

- Cite artifact and section: `design.md > Target user`, `concept.md > Core flows`.
- Quote or paraphrase the actual text. Do not invent it.
- If the evidence is absence ("the concept never mentions retention"), say so
  explicitly: `concept.md - no retention section`.
- External claims (law, competitors, standards) need a source or must be marked
  as an assumption.

## Finding quality

A good finding:

- States the problem, not the solution.
- Is falsifiable: someone could check it against the artifact.
- Names who is hurt and how.
- Is one root cause, not a list of symptoms.
- Fits in one or two sentences.

Bad: "The app could be more engaging."
Good: "The first screen asks for a workout history before showing any value, so
a new user has nothing to do (design.md > Onboarding)."
