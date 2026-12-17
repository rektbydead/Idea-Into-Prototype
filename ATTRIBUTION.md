# Attribution

This template references and adapts workflows from the open agent-skills
ecosystem. External skills are installed from their upstream sources and remain
under their own licenses; only the adapted `brainstorming` skill text is included
in this repository.

| Work | Author | License | Source |
| --- | --- | --- | --- |
| `brainstorming` (adapted) | obra / superpowers | MIT | https://github.com/obra/superpowers |
| `frontend-design` | Anthropic | Apache-2.0 | https://github.com/anthropics/skills |
| `animate` | Emil Kowalski | MIT | https://github.com/emilkowalski/skills |
| `marketingskills` | Corey Haines | MIT | https://github.com/coreyhaines31/marketingskills |
| OpenDesign | nexu-io | Apache-2.0 | https://github.com/nexu-io/open-design |

The adapted `brainstorming` skill keeps the upstream workflow but is shortened
and wired to this template's handoff. For the full upstream skill:

```sh
npx skills add obra/superpowers@brainstorming
```

If you redistribute this template, review each upstream license before copying
skill files into your own repository.
