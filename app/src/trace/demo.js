/**
 * Demo data: SARA, an autonomous rescue boat whose AI captain is guarded by a real-time safety
 * supervisor. Creates hazards, requirements, changes and tests in the current project, links
 * them, and marks passed tests Done. A few links are left out on purpose so the gaps show.
 */
import { route } from '@forge/api';
import { jira, ensureLinkTypes, link, loadProject } from './jira.js';

const DEMO_LABEL = 'safety-trace-demo';

// [id, summary, labels, description]
const ITEMS = [
  ['H1', 'Boat strikes a person in the water', ['hazard', 'sev-1'], 'The boat approaches a person in distress; a collision can injure them.'],
  ['H2', 'Runaway thrust after an AI captain fault', ['hazard', 'sev-1'], 'The AI captain freezes or crashes while commanding thrust.'],
  ['H3', 'Boat leaves the operating area', ['hazard', 'sev-2'], 'A bad command drives the boat out to open sea.'],
  ['H4', 'Loss of position fix during approach', ['hazard', 'sev-3'], 'GPS is lost near the person in the water.'],
  ['R1', 'Cut thrust within 150 ms when the captain stops commanding', ['requirement', 'safety'], 'Safe stop at the first control tick after the deadline.'],
  ['R2', 'No forward thrust within 4 m + 2 s of travel of an obstacle', ['requirement', 'safety'], 'Turning and reversing stay allowed.'],
  ['R3', 'Forward thrust only towards home outside the 150 m area', ['requirement', 'safety'], 'Geofence around the launch point.'],
  ['R4', 'Reject NaN, out-of-range and replayed commands', ['requirement', 'safety'], 'Malformed input never reaches the motors.'],
  ['R5', 'Show supervisor state to the operator', ['requirement'], 'Operator can read state and timing at any time.'],
  ['R6', 'Cap thrust at 30% without a GPS fix', ['requirement', 'safety'], 'Degraded mode while position is unknown.'],
  ['C1', 'Supervisor: captain deadline and safe stop', [], 'Implements the 150 ms deadline.'],
  ['C2', 'Supervisor: speed-dependent stop distance', [], 'Stop range grows with speed.'],
  ['C3', 'Supervisor: geofence rule', [], 'Blocks forward thrust heading out.'],
  ['C4', 'Operator status file /dev/maritime-supervisor', [], 'Resource manager exposing state.'],
  ['C5', 'Refactor: UDP protocol header', [], 'Internal refactor, not tied to a requirement yet.'],
  ['C6', 'Supervisor: degraded mode without GPS', [], 'Thrust cap when the fix is lost.'],
  ['T1', 'Scenario captain-freeze: SAFE_STOP within one tick', ['test'], 'Simulator scenario test.'],
  ['T2', 'Scenario obstacle: stops short, no collision', ['test'], 'Simulator scenario test.'],
  ['T3', 'Scenario runaway: stays inside the operating area', ['test'], 'Simulator scenario test.'],
  ['T4', 'Unit: bad commands are rejected', ['test'], 'Unit test of the safety core.'],
  ['T5', 'Scenario gps-loss: thrust capped at 30%', ['test'], 'Simulator scenario test.'],
];

// [type, from, to]; missing on purpose: H4 unmitigated, R5 untested, R6 mitigates nothing,
// C5 implements nothing, R4 implemented by nothing.
const LINKS = [
  ['Mitigates', 'R1', 'H2'], ['Mitigates', 'R2', 'H1'], ['Mitigates', 'R3', 'H3'], ['Mitigates', 'R4', 'H2'],
  ['Implements', 'C1', 'R1'], ['Implements', 'C2', 'R2'], ['Implements', 'C3', 'R3'],
  ['Implements', 'C4', 'R5'], ['Implements', 'C6', 'R6'],
  ['Verifies', 'T1', 'R1'], ['Verifies', 'T2', 'R2'], ['Verifies', 'T3', 'R3'], ['Verifies', 'T4', 'R4'], ['Verifies', 'T5', 'R6'],
];

const PASSED = ['T1', 'T2', 'T4', 'T5']; // T3 stays open: its requirement is not verified yet

export const adf = (text) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

/** Picks the issue type to create: Task if the project has it, else the first non-subtask type. */
export async function issueTypeId(projectKey) {
  const meta = await jira('app', route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  const types = (meta.issueTypes || meta.values || []).filter((t) => !t.subtask);
  const t = types.find((x) => x.name === 'Task') || types[0];
  if (!t) throw new Error(`No issue type available in ${projectKey}`);
  return t.id;
}

async function transitionToDone(key) {
  const { transitions = [] } = await jira('app', route`/rest/api/3/issue/${key}/transitions`);
  const done = transitions.find((t) => t.to?.statusCategory?.key === 'done');
  if (!done) return false;
  await jira('app', route`/rest/api/3/issue/${key}/transitions`, {
    method: 'POST',
    body: JSON.stringify({ transition: { id: done.id } }),
  });
  return true;
}

const DEMO_NAME = 'SARA rescue boat';

/**
 * The demo is built in three short steps, each called separately from the UI, because a Forge UI
 * function must finish within 25 seconds. Every step can be re-run: it picks up what an
 * interrupted run already created instead of creating it twice.
 */

/** Step 1: a project for the demo. Reuses one an earlier (possibly interrupted) run created. */
export async function demoProject(accountId) {
  const { values: projects = [] } = await jira('app', route`/rest/api/3/project/search?maxResults=100`);
  for (const p of projects.filter((x) => x.name.startsWith(DEMO_NAME))) {
    const found = await jira('app', route`/rest/api/3/search/jql`, {
      method: 'POST',
      // Any issue that is not demo data means someone uses this project: leave it alone.
      body: JSON.stringify({
        jql: `project = "${p.key}" AND (labels IS EMPTY OR labels != "${DEMO_LABEL}")`,
        maxResults: 1,
        fields: ['key'],
      }),
    });
    if (!(found.issues || []).length) return { projectKey: p.key, reused: true };
  }
  const taken = new Set(projects.map((p) => p.key));
  let key = 'SARA';
  for (let n = 2; taken.has(key); n++) key = `SARA${n}`;

  const templates = [
    ['software', 'com.pyxis.greenhopper.jira:gh-simplified-kanban-classic'],
    ['software', 'com.pyxis.greenhopper.jira:gh-simplified-basic'],
    ['business', 'com.atlassian.jira-core-project-templates:jira-core-simplified-task-tracking'],
  ];
  let lastError;
  for (const [projectTypeKey, projectTemplateKey] of templates) {
    try {
      await jira('app', route`/rest/api/3/project`, {
        method: 'POST',
        body: JSON.stringify({
          key,
          name: key === 'SARA' ? DEMO_NAME : `${DEMO_NAME} ${key.slice(4)}`,
          projectTypeKey,
          projectTemplateKey,
          leadAccountId: accountId,
          assigneeType: 'UNASSIGNED',
          description: 'Safety Trace demo: an autonomous rescue boat with an AI captain and a safety supervisor.',
        }),
      });
      return { projectKey: key, reused: false };
    } catch (e) {
      lastError = e; // most likely a template this site does not have: try the next one
    }
  }
  throw new Error(`Could not create the demo project: ${lastError?.message}`);
}

/** Step 2: the 21 demo issues (created once; an earlier run's issues are reused). */
export async function demoIssues(projectKey) {
  await ensureLinkTypes('app');
  const existing = await jira('app', route`/rest/api/3/search/jql`, {
    method: 'POST',
    body: JSON.stringify({ jql: `project = "${projectKey}" AND labels = "${DEMO_LABEL}"`, maxResults: 100, fields: ['summary'] }),
  });
  const keyOf = {};
  for (const i of existing.issues || []) {
    const id = /^\[([A-Z]\d)\]/.exec(i.fields.summary)?.[1];
    if (id) keyOf[id] = i.key;
  }
  const missing = ITEMS.filter(([id]) => !keyOf[id]);
  if (missing.length) {
    const typeId = await issueTypeId(projectKey);
    const res = await jira('app', route`/rest/api/3/issue/bulk`, {
      method: 'POST',
      body: JSON.stringify({
        issueUpdates: missing.map(([id, summary, labels, description]) => ({
          fields: {
            project: { key: projectKey },
            issuetype: { id: typeId },
            summary: `[${id}] ${summary}`,
            labels: [...labels, DEMO_LABEL],
            description: adf(description),
          },
        })),
      }),
    });
    if (res.errors?.length) throw new Error(`Could not create demo issues: ${JSON.stringify(res.errors[0]).slice(0, 300)}`);
    missing.forEach(([id], i) => { keyOf[id] = res.issues[i].key; });
  }
  return { keyOf, created: missing.length };
}

/** Step 3: links and passed tests (only those not already there), then a read-back check. */
export async function demoLinks(projectKey, keyOf) {
  const g = await loadProject(projectKey, 'app');
  const rel = { Mitigates: 'mitigates', Implements: 'implements', Verifies: 'verifies' };
  const todo = LINKS.filter(([type, from, to]) => !g.targets(keyOf[from], rel[type]).some((i) => i?.key === keyOf[to]));
  await Promise.all(todo.map(([type, from, to]) => link('app', type, keyOf[from], keyOf[to])));
  const open = PASSED.filter((id) => !g.get(keyOf[id])?.done);
  await Promise.all(open.map((id) => transitionToDone(keyOf[id])));

  const after = await loadProject(projectKey, 'app');
  const check = [['implements', 'C1', 'R1'], ['mitigates', 'R1', 'H2'], ['verifies', 'T1', 'R1']];
  const wrong = check.filter(([r, from, to]) => !after.targets(keyOf[from], r).some((i) => i?.key === keyOf[to]));
  if (wrong.length) throw new Error(`Link direction check failed for ${wrong.map((w) => w.join(' ')).join(', ')}`);
  const passed = PASSED.filter((id) => after.get(keyOf[id])?.done).length;
  return { links: LINKS.length, created: todo.length, passed };
}
