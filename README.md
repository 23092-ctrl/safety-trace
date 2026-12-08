# Safety Trace

**Traceability for teams building safety-critical systems, inside Jira.** Every change traced to a
requirement, every safety requirement to the hazard it mitigates, every requirement to a passing
test, and a release gate that refuses to close work until the chain is complete.

Built on Atlassian Forge for Codegeist 2026 (category: Apps for Specialized Industries).

**Demo video (4 min):** https://youtu.be/VZQGdUidMbk · **Install:** see [Try it (for judges)](#try-it-for-judges)

## The problem

Teams that build cars, medical devices or robots must prove, for every release, that each identified
hazard is mitigated by a requirement, that each requirement is implemented, and that each one is
verified by a passing test (ISO 26262, IEC 62304, IEC 61508). In practice this chain lives in
spreadsheets that are rebuilt before each audit, and the gaps are found late: when the auditor asks.

Safety Trace keeps the chain inside Jira, where the work already is, checks it continuously, and
blocks a release while it has gaps.

## What it does

| Where | What |
|---|---|
| **Issue panel** (every work item) | The item's chain (hazard → requirement → change → test) and its gaps, e.g. "SARA-19 (verifies SARA-7) has not passed" |
| **Project page** | Counts, every blocking gap and warning, and a traceability matrix with a status per requirement |
| **Audit report** | One click publishes a dated report (summary, gaps, matrix) as a Confluence page: the evidence for a safety case or an auditor |
| **Workflow validator** | "Safety Trace: traceability complete" refuses a transition (e.g. to Done) while the item has blocking gaps, and says why |
| **Rovo agent** | "Safety Reviewer" answers "What blocks the release of project SARA?", and on "How can we fix the gaps?" proposes concrete fixes (a link to add, a test to create or run) and applies the ones the user accepts |
| **Demo in one click** | Creates a project for SARA, an autonomous rescue boat, with hazards, requirements, changes and tests, some links deliberately missing |

### The model: plain Jira, nothing to configure

| Element | In Jira |
|---|---|
| Hazard | work item labelled `hazard` |
| Requirement | labelled `requirement`, plus `safety` when safety-related |
| Test | labelled `test`; passed = status category Done |
| Change | any other work item |

Links use three link types the app creates when the demo is loaded: requirement **Mitigates**
hazard, change **Implements** requirement, test **Verifies** requirement.

### The rules (`app/src/trace/rules.js`, unit-tested)

- A change must implement at least one requirement.
- A requirement must be verified by at least one test, and all its tests must have passed.
- A safety requirement must mitigate at least one hazard.
- A hazard must be mitigated by at least one requirement.
- A requirement not implemented by any change yet is a warning, not a blocker.

## Try it (for judges)

1. **Install** Safety Trace on a site with Jira (and Confluence, for the audit report) with
   **[this installation link](https://developer.atlassian.com/console/install/29969d3d-9b64-45ff-bb5d-d37b0a798035?signature=AYABeMNYMsl3J8rShjMywlWgBZwAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBAt6vEAcyevjBL6tNeIdw3AAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDEzf93%2FQqvosXfpIBwIBEIA7dD0P5CZWscUxG2La2Y1z7cxGTBFtbd4QvPFad%2FdfB%2FkQ4OvCTcSxFjFLbTCOVqgjI5XnGyRc2n%2BP8%2BQAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHHULqS9qA8s6i2%2BvvXKtBLAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMnpas9ggyOcDSceT5AgEQgDu76VSN5XlNT%2FjFbudg84GqHBt7tSuHiTcUzO2U2ZrYjesOJc5c%2B%2BkxTsCrXDwjOVBm2iB843zLq%2BHe9QAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAW9mpRMVghlstrvlSROf5a4AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy0Yxrug7lNwMwKgEsCARCAO1D%2BmLCscTIgAEADebJ5NRqTG72vO%2BcOt5tmOjzS2Bn1KuG11RCXPdtXhDi%2FC0GRHXfPu8ISWeJ0qIXdAgAAAAAMAAAQAAAAAAAAAAAAAAAAAARSzqQQGaGQiTK5%2FLTWVdn%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLyvGOX9BssPm6YsWC8Ne%2Bev1NtPm2q0fT8%2FLr%2BrjjhVjKH4sjtWaozuP5%2FbVRNd5bzTEO6%2BgU%2BxhFm1Z7E1e8xa48%3D&product=confluence&product=jira)**. Rovo must be enabled for the agent.
2. In Jira, open **Apps → Safety Trace** and click **Create the SARA demo project**. It runs in three
   steps (project, 21 work items, 14 links), each shown on the button. You need to be a Jira
   administrator: the demo creates a project and three link types.
3. Open the demo project (**SARA rescue boat**):
   - **SARA-11** "[C1] Supervisor: captain deadline and safe stop": the Safety Trace panel shows
     *traced*. (If the panel is collapsed, open it from the apps icon under the item's title.)
   - **SARA-13** "[C3] Supervisor: geofence rule": *1 blocking gap*, its test has not passed.
   - The project's **Safety Trace** page (in the space's navigation): counts, gaps, matrix.
     Click **Publish audit report to Confluence** and open the page it creates.
4. **Rovo:** open Ask Rovo, choose the **Safety Reviewer** agent, and ask
   *"What blocks the release of project SARA?"*. It lists 5 blocking gaps and 1 warning.
   Then ask *"How can we fix the gaps in project SARA?"*. It proposes linking R6 "Cap thrust at 30%
   without a GPS fix" to hazard H4 "Loss of position fix" (one link closes two gaps), creating a
   test for R5, running T3, and says that no requirement matches C5, so a person must decide.
   Answer *"Yes, apply fix 1"*: Rovo shows the change for review, and after **Confirm** the link
   exists and the gaps drop.
5. **Release gate:** Space settings → Workflows → edit the workflow → click the **Any** transition
   into **Done** → **Add rule** → **Safety Trace: traceability complete** → Add → **Update workflow**.
   Then move **SARA-13** to Done: Jira refuses with *"Safety Trace: traceability incomplete. SARA-19
   (verifies SARA-7) has not passed."* Moving **SARA-11** to Done works.
6. Close a gap and watch it update: move **SARA-19** to Done, and SARA-13 becomes *traced*.

## How it uses Forge

| Module | File |
|---|---|
| `jira:issuePanel` | `app/src/frontend/panel.jsx` |
| `jira:projectPage` | `app/src/frontend/page.jsx` |
| `jira:globalPage` | `app/src/frontend/home.jsx` |
| `jira:workflowValidator` (function) | `app/src/validator.js` |
| `rovo:agent` + five `action` modules (3 read, 2 write) | `app/manifest.yml`, `app/src/rovo.js` |
| Confluence REST (v2 pages) | `app/src/trace/report.js` |

UI Kit (`@forge/react`) for all views; one resolver for the UI (`app/src/resolvers/index.js`).

### Security model

The app calls Jira and Confluence **as the app**, so no user ever meets a consent screen, and it
checks the **current user's own Jira permissions** first (`app/src/trace/auth.js`): reading a
project needs Browse Projects; creating the demo or publishing a report needs Jira administrator.
The workflow validator fails closed: if it cannot check, it refuses the transition.

The agent's write actions (`add-trace-link`, `create-test`) run only after the user accepts a
proposal and confirms it in Rovo's review step. They check the user's Link Issues (and Create
Issues) permissions, and refuse a link that does not fit the model (a requirement can only
mitigate a hazard, and so on). Proposed links come from shared words between two work items
(`suggestFixes` in `rules.js`); with fewer than two shared words the agent proposes nothing and
says a person must decide. It never marks a test as passed.

### Limits

- Each check loads the project's work items (paginated); fine for hundreds, not tuned for tens of
  thousands.
- Passed = the test's status category is Done; no integration with test runners yet.
- The audit report goes to the first global Confluence space.

## Develop

```bash
npm install                    # Forge CLI (repo root)
cd app && npm install && node --test test/    # 15 unit tests: rules, report, fix suggestions
cd .. && ./forge.sh deploy -e development      # forge.sh runs the CLI on Node 24 (see the script)
./forge.sh install --site <site>.atlassian.net --product jira -e development
```

## Credits

The demo data describe SARA, my autonomous rescue boat; its safety supervisor (the requirements in
the demo, such as the 150 ms captain deadline) was built and tested for the QNX Global Hackathon:
https://github.com/23092-ctrl/qnx-maritime-supervisor

Built with Claude Code (Anthropic's Claude Opus), directed, reviewed and tested by the author. MIT
licensed. Not affiliated with or endorsed by Atlassian.
