# Validation Rubric

Two gates: the **concept gate** before prototyping, and the **prototype gate**
before the run is declared complete.

A gate passes when every required item is checked. An item can be waived only
with a written reason in `concept.md` or `history.json`.

## Concept gate

Required:

- [ ] The intent and the why are stated.
- [ ] The target user and the core job are named.
- [ ] Goals, non-goals and anti-goals are listed.
- [ ] Core flows are described end to end.
- [ ] Core features map to flows and to user value.
- [ ] Each passed problem has a selected solution or an explicit decision to
      defer it, with a reason.
- [ ] Decisions made by consensus are recorded with their rationale.
- [ ] Key risks are named with a mitigation or an accepted-risk note.
- [ ] Success criteria are outcomes, not activity.
- [ ] Open questions are listed, with what would answer them.

Recommended:

- [ ] Positioning and ICP are documented (`product-marketing.md`).
- [ ] Non-functional requirements (privacy, accessibility, performance, cost)
      are addressed.
- [ ] The concept fits on a few pages and a new collaborator could build from it.

## Prototype gate

Required:

- [ ] `ideas/<slug>/prototype/index.html` opens offline in a browser.
- [ ] Every core flow is navigable.
- [ ] No dead links or controls without behavior.
- [ ] Empty, loading, error and success states where relevant.
- [ ] Responsive at 390, 768 and 1440 px.
- [ ] Keyboard focus visible; controls named; images have alt text.
- [ ] Interactive flows exercised in a browser (forms, dialogs, keyboard);
      console and network are clean, or every error has a recorded follow-up.
- [ ] Reduced motion respected.
- [ ] No placeholder copy, lorem ipsum or TODO.
- [ ] No invented metrics, users or testimonials presented as real.
- [ ] One design system throughout.
- [ ] The prototype does not add or remove features from the concept.

## Swarm round gate

Every round of the continuous swarm passes this before the next round starts:

- [ ] `recon/recon.json` exists for the current prototype; every page was visited or the failure is recorded.
- [ ] `recon/recon-opinion.json` exists, is schema-valid, and every priority cites recon evidence.
- [ ] 20 panel idea reports saved and valid against `templates/idea.schema.json`.
- [ ] `votes-ideas.json` exists and every passed idea has an expanded JSON file (`templates/expansion.schema.json`).
- [ ] 20 vote reports saved; at least 14 valid votes per idea.
- [ ] `votes-approvals.json` exists and only `approved` ideas were implemented.
- [ ] Every approved idea has an implementation note (`templates/implementation.schema.json`) with the OpenDesign project, run ID and checks.
- [ ] `prototype/index.html` was saved from the OpenDesign artifact; no agent edited it directly.
- [ ] `concept.md` updated; `product-marketing.md` updated when the idea changes the business framing.
- [ ] `recon-after` shows no new axe violation, console error, broken link, overflow, missing alt or unnamed control without a recorded follow-up.
- [ ] Browser check recorded in `validation.json` (or waived with a reason); no new console or network error.
- [ ] `validation.json` is schema-valid and `state.json`, `history.json` and `decisions.json` are updated, including dissent and holds.
- [ ] `node scripts/round.mjs finalize` ran and committed the round.

## Final report

When both gates pass, the run's report contains:

- The concept summary.
- Problems found and the solutions selected (with IDs).
- Decisions made by consensus and recorded dissent.
- Iteration history.
- Open items and known limits.
- Prototype path and the design system used.
