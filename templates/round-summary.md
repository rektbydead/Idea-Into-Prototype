# Round {{NN}} - {{date}}

## Inputs

- Target: `{{prototype path}}`
- Concept version: {{concept-version}}
- Panel: {{personas}} (`panel.md`)
- Previous round: {{previous-round or none}}

## Recon

- Pages crawled: {{count}} | Navigation errors: {{count}}
- Axe violations: {{count}} | Console errors: {{count}} | Failed requests: {{count}}
- Broken links: {{count}} | Broken anchors: {{count}}
- Overflow pages: {{count}} | Images missing alt: {{count}}
- Visual diff vs previous: {{files compared, biggest change}}
- Analyst opinion: {{overall one-liner}} | Top priorities: {{R-001, R-002}}

## Panel

- Idea reports: {{count}} / 20
- Ideas raised: {{count}}
- Passed the candidate threshold (>= 3.5): {{count}}

## Expansion

- Expanded: {{count}}
- Dropped as duplicate or already solved: {{count}}

## Approval vote

- Valid ballots: {{count}} / 20 | Quorum: 14 | Threshold: 3.5

| Rank | ID | Idea | Approve | Reject | Share | Score | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | I-001 | ... | 16 | 3 | 0.84 | 4.2 | approved |

### Harm holds

{{none, or ID + the harm notes and the second vote result}}

### Dissent

{{voter, idea, score, reason}}

## Implementation

- I-001: {{what changed, files, status}}
- Blocked: {{ID and the missing piece}}

## Validation

- Prototype gate: {{pass / fail, items}}
- Recon after: {{new violations, errors, broken links, regressions}}
- Concept and marketing updated: {{yes / no, why}}

## Next round

- Status: continue (swarm runs until the user stops)
- Emphasis: {{which flows and personas lead next}}
