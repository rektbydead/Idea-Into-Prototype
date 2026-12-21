---
name: OpenDesign Prototype
description: Build the final self-contained HTML prototype from an approved concept with OpenDesign and design skills
---

# OpenDesign Prototype

## Purpose

Turn the validated `concept.md` into a clickable HTML prototype. This skill is
the thin contract around OpenDesign: what goes in, what comes out, who has
precedence, and when the result is acceptable.

## Prerequisites

- OpenDesign desktop app installed and running. The MCP server is launched by
  `scripts/od-mcp.mjs`, which finds the bundled daemon CLI and discovers the
  daemon's dynamic port. Check with `node scripts/od-mcp.mjs --check` and
  `opencode mcp list`.
- The OpenDesign workflow skills installed:
  `npx skills add nexu-io/open-design -s od-default web-prototype discovery-question-form direction-picker refine-critique-loop`.
- Optional design skills: `frontend-design`, `animate`, `copywriting`,
  `copy-editing`, `cro`.

If a prerequisite is missing, stop and report it. Do not fake the prototype.

## Inputs

- `ideas/<slug>/concept.md` - approved concept, features and decisions.
- `ideas/<slug>/product-marketing.md` - positioning, ICP, audience.
- `ideas/<slug>/rounds/<NN>/decisions.json` - accepted solutions and their
  rationale.

## Precedence

1. **OpenDesign design system** - authoritative for visual identity, tokens,
   typography, spacing and components.
2. **`frontend-design`** - critique and polish only. It may fix hierarchy,
   contrast, copy and generic AI tells; it may not replace the design system.
3. **`animate`** - motion only, with reduced-motion and hover gating.
4. **Marketing skills** - copy and conversion improvements only.

None of them may add, remove or change a feature from the approved concept.

## Implementer handoff

Two phases use this skill:

- **Bootstrap (`prototype-builder`)** - builds the first prototype. It may save
  the artifact to `ideas/<slug>/prototype/index.html` itself.
- **Swarm (`implementer`)** - improves one approved **wave** of at most three
  ideas. It never edits `prototype/index.html` directly. It commissions the
  change in the idea's OpenDesign project, records the project, run ID, preview
  URL, polls and duration in `rounds/<NN>/implementation/<I-XXX>.json`, and
  returns the envelope. The orchestrator pulls the artifact with `get_artifact`
  once per wave and writes the file.

One OpenDesign project per idea means one wave at a time: parallel writers
would overwrite each other.

## Lean swarm context

For an implementation wave, send only what the run needs: the idea JSON, the
concept excerpt for the screens and states involved, the design-system path,
the acceptance criteria and the project name. Pass paths instead of file
contents. Keep the existing design system and direction; load
`refine-critique-loop` for targeted patches and use `od-default` only as a
fallback.

Poll `get_run` every 30-60 seconds. Never cancel or relaunch a run the user did
not ask to cancel, and reuse the same `requestId` after a timeout.

## Daemon discovery and project isolation

- The desktop app runs one shared daemon for every project. Never start a second
  daemon and never stop the existing one.
- `scripts/od-mcp.mjs` resolves the daemon URL at startup: `OD_DAEMON_URL`, then
  the pid in `daemon-health.json`, then that pid's listening port, then the
  7456 fallback. If the app is closed, it exits with an error.
- The daemon may contain other projects. Create or select a project named after
  the idea (`ideas/<slug>`), pass it explicitly in every tool call, and never
  read, write or delete another project.
- `delete_project` requires explicit confirmation from the user.

## Procedure

1. Read the concept and product context. List the core flows and the screens
   needed to cover them.
2. Create or open the OpenDesign project named after the idea. Use `od-default` as the fallback
   scenario, `web-prototype` as the base prototype workflow,
   `discovery-question-form` for unresolved requirements, `direction-picker` for
   the visual direction and `refine-critique-loop` for revisions. Select a design
   system that fits the product's domain and justify the choice in one line.
3. Generate the screens, core flows first, then secondary screens. Include the
   states the concept requires: empty, loading, error, success.
4. Apply `frontend-design` as a critique pass and fix what it flags.
5. Apply `animate` to transitions that earn their place.
6. Tighten UI copy with `copywriting` / `copy-editing`; use `cro` on conversion
   screens.
7. Save the artifact to `ideas/<slug>/prototype/index.html` (bootstrap), or
   report the OpenDesign run so the orchestrator saves it (swarm). Keep it
   self-contained: inline CSS/JS, no build step, no required network access.
8. When browser access is available, run a short smoke test with the
   `browser-verification` skill: open the file, walk one core flow, resize to
   390/768/1440, and read console and network. Record what was checked.
9. Run the acceptance checklist and report each item as pass, fail or N/A.

## Acceptance checklist

- [ ] The file opens directly in a browser, offline.
- [ ] Every core flow named in the concept is navigable.
- [ ] No dead links or buttons without behavior.
- [ ] One design system throughout: tokens, type scale, spacing, components.
- [ ] Clear typographic hierarchy and readable line lengths.
- [ ] Responsive at 390, 768 and 1440 px.
- [ ] Empty, loading, error and success states where relevant.
- [ ] Visible keyboard focus; controls have accessible names; images have alt.
- [ ] `prefers-reduced-motion` respected; hover motion gated to fine pointers.
- [ ] No placeholder copy, lorem ipsum or TODO.
- [ ] No invented metrics, testimonials or users presented as real.
- [ ] The copy matches the product's voice from `product-marketing.md`.

## Notes

- Prefer a small number of coherent screens over many shallow ones.
- If the concept is too vague to prototype, go back to the orchestrator: that is
  a validation failure, not a design problem.
- Record the design system, the flows covered and the open items in the final
  report.
