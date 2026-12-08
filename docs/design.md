# Safety Trace: design

Traceability for teams building safety-critical systems (automotive ISO 26262, medical IEC 62304,
robotics), inside Jira. Every change must trace to a requirement, every safety requirement to the
hazard it mitigates, and every requirement to a passing test. Safety Trace shows the chain on each
issue, flags the gaps, blocks release while gaps remain, and answers questions through a Rovo agent.

## Model (plain Jira, no custom fields)

| Element | In Jira |
|---|---|
| Hazard | issue with label `hazard` (severity in label `sev-1`..`sev-4`) |
| Requirement | issue with label `requirement` (`safety` label if safety-related) |
| Test | issue with label `test`; passed = status category Done |
| Change | any other issue (story, task, bug) |

Links use three link types the app creates on setup (or reuses if present):

- `Mitigates`: requirement *mitigates* hazard
- `Implements`: change *implements* requirement
- `Verifies`: test *verifies* requirement

## Rules (one pure module, unit-tested: `src/trace/rules.ts`)

For a **change**:
1. implements at least one requirement;
2. each of those requirements is verified by at least one test, and all its tests passed;
3. each safety requirement mitigates at least one hazard.

For a **requirement**: rules 2 and 3, and implemented by at least one change.
For a **hazard**: mitigated by at least one requirement.
Gaps carry a severity (blocking / warning) and a plain-English reason.

## Surfaces

| Module | What |
|---|---|
| `jira:issuePanel` | Chain view (hazard → requirement → change → test) with gaps highlighted |
| `jira:workflowValidator` | Blocks a transition (e.g. to Done) while blocking gaps remain, listing them |
| `jira:projectPage` | Traceability matrix for the project + "Create demo project (SARA)" button |
| `rovo:agent` + actions | "Safety reviewer": `get_trace(issue)`, `list_gaps(project)`, `untested_requirements(project)` |

## Demo data

SARA, an autonomous rescue boat: hazards (collision with a person in the water, runaway thrust,
frozen AI captain), requirements (150 ms captain deadline, obstacle stop distance, ...), changes,
tests. Some links deliberately missing so the gaps show.
