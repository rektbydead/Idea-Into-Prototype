# Validation Rubric

Two gates: the **concept gate** before prototyping, and the **prototype gate**
before the run is declared complete.

A gate passes when every required item is checked. An item can be waived only
with a written reason in `concept.md` or `history.md`.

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
- [ ] Reduced motion respected.
- [ ] No placeholder copy, lorem ipsum or TODO.
- [ ] No invented metrics, users or testimonials presented as real.
- [ ] One design system throughout.
- [ ] The prototype does not add or remove features from the concept.

## Final report

When both gates pass, the run's report contains:

- The concept summary.
- Problems found and the solutions selected (with IDs).
- Decisions made by consensus and recorded dissent.
- Iteration history.
- Open items and known limits.
- Prototype path and the design system used.
