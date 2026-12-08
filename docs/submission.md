# Codegeist 2026 submission: Safety Trace

Copy each section into the matching Devpost field. Replace `<VIDEO_URL>` and `<INSTALL_LINK>`.

- **Category:** Apps for Specialized Industries
- **Bonus prize:** Best Agents (Rovo)
- **Video:** `<VIDEO_URL>`
- **Installation link:** `<INSTALL_LINK>`
- **Code:** https://github.com/23092-ctrl/safety-trace (MIT)

## Tagline

Traceability and a release gate for teams building safety-critical systems, inside Jira.

## Inspiration

I build SARA, an autonomous rescue boat. Its AI captain is guarded by a real-time safety supervisor
(150 ms deadline, geofence, obstacle stop). Every one of those rules exists because of a hazard, and
each one is only worth something if a test proves it. Safety standards make that chain mandatory:
ISO 26262 (cars), IEC 62304 (medical device software), IEC 61508 (industrial). For every release a
team must show that each hazard is mitigated by a requirement, each requirement is implemented, and
each is verified by a passing test.

In practice that chain lives in a spreadsheet rebuilt before each audit, or in a heavy dedicated tool
that developers never open. The work happens in Jira, the evidence lives somewhere else, and the gaps
are found late: when the auditor asks.

## What it does

Safety Trace keeps the chain in Jira, checks it continuously, and blocks a release while it has gaps.

- **Plain Jira model, nothing to configure:** work items labelled `hazard`, `requirement` (plus
  `safety`) and `test`; everything else is a change. Three link types: requirement *Mitigates* hazard,
  change *Implements* requirement, test *Verifies* requirement. A test has passed when it is Done.
- **Issue panel:** on every work item, its chain (hazard → requirement → change → test) and its gaps,
  in words: "SARA-19 (verifies SARA-7) has not passed".
- **Project page:** counts, verified requirements, every blocking gap and warning, and a traceability
  matrix with a status per requirement.
- **Audit report:** one click publishes a dated Confluence page (verdict, summary, gaps, matrix), the
  evidence for a safety case. Each run creates a new page, so reports form a history.
- **Release gate:** a workflow validator, "Safety Trace: traceability complete". Added to the
  transition into Done, it refuses to close a work item while its chain has blocking gaps, and Jira
  shows why. It fails closed: if it cannot check, it refuses.
- **Rovo agent, Safety Reviewer:** answers "What blocks the release of project SARA?", explains the
  chain of any work item, and, asked "How can we fix the gaps?", proposes concrete fixes and applies
  the ones the user accepts (details below).
- **One-click demo:** creates a project for SARA with 4 hazards, 6 requirements, 6 changes and 5
  tests, with links missing on purpose so every feature has something to show.

## Best Agents: how the Safety Reviewer works

The agent is built on five Forge `action` modules, three that read and two that write:

| Action | Verb | What it does |
|---|---|---|
| `get-trace` | GET | Chain and gaps of one work item |
| `list-gaps` | GET | A project's summary, gaps and untested requirements |
| `suggest-fixes` | GET | A concrete fix for each gap, with its reason; changes nothing |
| `add-trace-link` | CREATE | Creates one accepted Mitigates / Implements / Verifies link |
| `create-test` | CREATE | Creates an open test for an untested requirement and links it |

On the demo project, `suggest-fixes` proposes:
- linking R6 "Cap thrust at 30% without a GPS fix" to hazard H4 "Loss of position fix during approach"
  (they share the words GPS, fix, position). One link closes two gaps;
- creating a test for R5, which has none;
- running T3, whose test exists but has not passed. The agent cannot do this: it never marks a test
  as passed;
- for C5, a refactor that matches no requirement: no guess. The agent says a person must decide.

The user answers "yes, apply fix 1". Rovo shows the change for review, and after Confirm the link is
created and the gap count drops. Guardrails:
- the agent's instructions allow a write only for a proposal the user accepted, and Rovo adds its
  own confirmation step;
- each write action checks the user's own Jira permissions (Link Issues, Create Issues);
- each write action re-checks that the link fits the model (only a requirement can mitigate a hazard);
- the matching rules are plain code, unit-tested, and shared with the panel, page and validator. So
  the agent, the UI and the release gate always agree.

## How I built it

- **Forge, UI Kit** (`@forge/react`) for the issue panel, project page and global page; one resolver.
- **`jira:workflowValidator`** (function) for the release gate.
- **`rovo:agent`** with five **`action`** modules.
- **Confluence REST v2** (storage format with status macros) for the audit report.
- **Rules as pure functions** (`rules.js`) with 15 unit tests: one source of truth for gaps, matrix,
  validator, agent answers and fix suggestions.
- **Security model:** the app calls Jira and Confluence as the app, so users never meet a consent
  screen, and before every request it checks the current user's own Jira permissions. Reading needs
  Browse Projects; creating the demo or publishing a report needs Jira administrator.
- **Runs on Atlassian:** no external server, no stored data, no egress. The Forge CLI reports the
  deployed version as eligible for the Runs on Atlassian program.

## Challenges

- **Forge UI functions must finish within 25 seconds.** Creating a project, 21 work items, 14 links
  and transitions did not fit, so the demo runs in three resumable steps. Each step picks up what an
  interrupted run already created.
- **User consent loops** with `asUser` led me to the asApp + explicit permission-check design, which
  is also simpler for admins.
- **Jira link direction** is easy to get backwards. The demo reads every link back to verify it.
- **The validator must be safe when things go wrong**, so every error path refuses the transition.

## Accomplishments

- Five Forge module types working together on one model. The release gate *enforces* traceability;
  it doesn't only display it.
- An agent that proposes fixes with reasons, refuses to guess, and changes Jira only with consent.
- Verified end to end on a fresh Jira + Confluence site installed from the production installation
  link: demo, panels, page, report, Rovo, validator.

## What I learned

Traceability is a data problem before it is a UI problem. Once the rules were pure functions, every
surface (panel, page, report, validator, agent) became a thin view of the same answer.

## What's next

- Test results from CI (JUnit, GitHub Actions) instead of the Done status.
- Baselines: freeze the matrix at a release and compare.
- Severity-driven rules (for example, a sev-1 hazard needs two independent tests).
- Better fix suggestions using Rovo's own language understanding, still behind the same consent.
- A Marketplace listing for quality and safety managers in automotive, medical and robotics teams.

## Built with

atlassian-forge, forge-ui-kit, rovo, jira, confluence, javascript, node.js

## Disclosures (rules)

- Solo project, built during the submission period for Codegeist 2026. No code was reused from earlier
  projects.
- The demo data describe SARA, my own rescue boat. Its safety supervisor was built for a separate
  hackathon (QNX Global Hackathon,
  https://github.com/23092-ctrl/qnx-maritime-supervisor). Only its requirements appear here, as
  sample data; no code is shared.
- AI use: built with Claude Code (Anthropic's Claude), directed, reviewed and tested by me. The video
  narration uses Piper TTS with the public-domain LJ Speech voice.
