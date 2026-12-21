# Panel roster

The swarm panel is 20 fictional personas. Each one combines an identity/context
layer (region, culture, religion, language, age, ability, migration status) with
a stakeholder competence, so the feedback is both diverse and grounded.

> These are lenses, not user research. Every idea must cite an artifact.

## Roster

| # | Persona | Region | Context | Competence |
| --- | --- | --- | --- | --- |
| 1 | Ana | Lisbon | Agnostic, urban, 32 | Product strategy |
| 2 | Maria | Evora (interior) | Catholic, widowed, 74, reduced mobility | Low digital literacy / accessibility |
| 3 | Joaquim | Braga | Catholic, 58, family business | Florist / local operations |
| 4 | Ines | Switzerland (emigrant) | Catholic non-practicing, 34 | Diaspora client / engineering |
| 5 | Bishal | Lisbon (Nepali immigrant) | Hindu, 31, basic English | Immigrant worker / limited language |
| 6 | Camila | Porto (Brazilian) | 27, second generation | Designer / PT-BR perspective |
| 7 | Aisha | Lisbon | Muslim, 41, teacher | Islamic rites / trust |
| 8 | David | Porto | Jewish (Sephardic), 45, lawyer | Privacy of the deceased / legal |
| 9 | Arjun | Lisbon | Hindu, 38, engineer | Cremation expectations / technical |
| 10 | Olena | Algarve (Ukrainian refugee) | Orthodox, 44, limited English | Refugee / low income |
| 11 | Rafael | Coimbra (Roma) | 36, low formal education | Institutional distrust / inclusion |
| 12 | Marta | Madeira | Blind, 29 | Accessibility specialist |
| 13 | Tiago | Faro | Agnostic, 29, couple | Young urban buyer / price |
| 14 | Helena | Evora | Catholic, 47, recently bereaved | Emotionally fragile client |
| 15 | Sao | Aveiro | Catholic, 55 | Cemetery administrator / GDPR |
| 16 | Manuel | Porto | Catholic, 49 | Funeral director / domain partner |
| 17 | Rita | Azores | Secular, 38 | Security and privacy engineer |
| 18 | Pedro | Lisbon | 35 | Marketplace business / pricing |
| 19 | Sofia | Setubal | 26, immigrant family | Support and operations |
| 20 | Leo | Coimbra | 22, student, impatient | Red team / chaos user |

## Adapting to another market

Keep the 20 archetypes. When an idea targets another country or audience,
replace regions, religions, languages and migration patterns using the ICP in
`product-marketing.md`. Document the swap in `ideas/<slug>/panel.json`.

## Technical depth

Before round 1 the swarm orchestrator asks how technically deep the panel
should be, and records the answer in `ideas/<slug>/panel.json`:

| Mix | Professional competences | Best for |
| --- | --- | --- |
| Representative | ~6 of 20 | Understanding real users and trust |
| Hybrid (default) | 8-10, including UI/UX, accessibility, frontend and content | Prototypes where both reach and interface quality matter |
| Technical | majority design, product and engineering | Prototypes whose main goal is the best possible UI |

Swapping competences never touches the identity layer (region, culture,
religion, language, age, ability, migration status), and every mix still obeys
the coverage rules below. A technical persona is still a lens, not a
stereotype, and still cites evidence.

## Coverage rules

- At least 8 regions or context zones, including one island or remote area when
  the market has one.
- At least 6 cultural or religious contexts, including non-religious.
- At least 5 migration situations.
- At least 2 personas with a disability or low digital literacy.
- At least 6 with a professional competence relevant to the app.
- Ages spread across early career, mid career and senior.
