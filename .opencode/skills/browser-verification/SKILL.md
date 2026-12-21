---
name: Browser Verification
description: Inspect and verify a prototype in a real browser with the Playwright and Chrome DevTools MCP servers
---

# Browser Verification

## Purpose

Use a real browser to answer two questions that static recon cannot:

1. **Does the interface actually work?** Navigate, click, type, submit, open
   dialogs, resize.
2. **Is anything broken underneath?** Console errors, failed requests, bad
   status codes, wrong CSS.

`scripts/recon.mjs` remains the official, deterministic evidence for the
swarm. This skill is for exploration and verification, not for replacing recon
and not for deciding whether an idea is good.

## Servers

| Server | MCP name | Use it for |
| --- | --- | --- |
| Playwright | `playwright` | Interaction: navigate, snapshot, click, type, forms, dialogs, resize, screenshots. |
| Chrome DevTools | `chrome-devtools` | Diagnosis: console messages, network requests, CSS, Lighthouse, performance. |

Both run headless, isolated, and only against the local prototype.

## Who may use it

- **implementer / prototype-builder:** full use.
- **panelist (personas):** limited use, propose mode only. Browse to understand
  the application, never to coordinate with another panelist.
- **swarm-orchestrator:** evidence gathering during validation.
- Everyone else: no access.

## Setup check

```sh
npm run check:setup
node scripts/cdp-mcp.mjs --check
opencode mcp list
```

The Chrome DevTools server uses the Chromium installed by Playwright. Set
`CDP_CHROME_PATH` to a Google Chrome binary if you need the officially
supported browser.

## Opening the prototype

Prefer a `file://` URL to the self-contained prototype:

```text
file:///C:/Users/you/project/ideas/<slug>/prototype/index.html
```

Use the absolute path, forward slashes, and no spaces in the URL (encode them
as `%20`). If the prototype uses ES modules and `file://` blocks them, report
the limitation and fall back to recon screenshots instead of inventing a result.

## Procedure A - interface check (Playwright)

1. `browser_navigate` to the prototype.
2. `browser_snapshot` before acting. Use the returned element refs; never guess
   selectors.
3. For each core flow in `concept.md`:
   - click by role/name, fill fields, submit;
   - confirm the resulting state (empty, loading, error, success);
   - handle dialogs with `browser_handle_dialog`;
   - after the flow, call `browser_console_messages` and
     `browser_network_requests`.
4. Resize to 390, 768 and 1440 with `browser_resize`; take a screenshot at each
   width when layout matters.
5. Keyboard pass: `browser_press_key` with Tab, Enter, Escape; confirm focus is
   visible and the flow is usable without a mouse.
6. `browser_close` when done.

Do not call `browser_evaluate` or `browser_run_code_unsafe` unless the task
explicitly needs scripted inspection and the agent has permission.

## Procedure B - diagnostics (Chrome DevTools)

1. `new_page` with the prototype URL (or `navigate_page` on an existing page).
2. `take_snapshot` to see the accessible page.
3. `list_console_messages`; read each error with `get_console_message` for the
   stack trace.
4. `list_network_requests`; inspect failures and 4xx/5xx with
   `get_network_request`.
5. `get_css_styles` on an element that looks wrong (overflow, contrast,
   hidden content) before proposing a fix.
6. Only run `performance_start_trace` or `lighthouse_audit` when the question
   is about performance or accessibility at scale; they are slow.
7. `close_page` when done.

## Evidence contract

Every observation must be reproducible and cited:

- page URL or file path;
- element ref/uid or CSS selector;
- exact console message, request URL/status, or screenshot path;
- the flow that produced it.

Write it in the implementation note or `validation.json`:

```json
"browserCheck": {
  "checked": true,
  "flow": "checkout -> submit empty form",
  "result": "error state shown; field Email has no error message",
  "evidence": { "consoleErrors": 0, "networkFailures": 0, "screenshot": "browser/checkout-390.png" },
  "followUps": ["add inline validation for Email (new idea for next round)"]
}
```

Never write "looks good" without a flow and evidence.

## Budgets

- Persona: at most a handful of calls (4-6) and one page. Recon is the default;
  the browser is for what recon cannot see.
- Implementer: verify only the flows touched by the approved ideas, then stop.
- Close the page when finished so the next agent starts clean.

## Safety rules

- Only the prototype under `ideas/<slug>/prototype/` or `http://127.0.0.1` /
  `http://localhost`.
- Never navigate to external sites, never paste credentials or personal data,
  never upload a real file.
- Never use the browser to read another idea's folder or another project.
- Do not modify files through the browser.
- The browser profile is isolated and temporary; nothing should persist
  between runs.

## Failure behavior

- MCP unavailable: record it and continue with `recon.mjs` evidence. Do not
  claim an interactive check happened.
- Page will not load: report the exact URL and error; try the recon server
  output if one exists.
- Tool timeout: retry once, then record the failure and move on.
- A flow cannot be exercised: mark it as not checked with the reason.
