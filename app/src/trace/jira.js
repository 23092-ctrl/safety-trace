/**
 * Jira side of Safety Trace: loads a project's issues and links into the rules' graph model,
 * and creates the link types the model uses.
 *
 * Calls are made as the app (`as` = 'app'): no consent screen for users. Callers check the user's
 * own permissions first (auth.js), so nobody sees more than Jira already lets them see.
 */
import api, { route } from '@forge/api';
import { Graph, classify } from './rules.js';

/** The three link types the model uses: name, and how Jira phrases each direction. */
export const LINK_TYPES = [
  { name: 'Mitigates', outward: 'mitigates', inward: 'is mitigated by', rel: 'mitigates' },
  { name: 'Implements', outward: 'implements', inward: 'is implemented by', rel: 'implements' },
  { name: 'Verifies', outward: 'verifies', inward: 'is verified by', rel: 'verifies' },
];
const REL_BY_NAME = Object.fromEntries(LINK_TYPES.map((t) => [t.name.toLowerCase(), t.rel]));

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{0,99}$/;

export function client(as) {
  return as === 'app' ? api.asApp() : api.asUser();
}

/** Calls a Jira REST route and returns the parsed JSON, or throws with Jira's message. */
export async function jira(as, path, options = {}) {
  const res = await client(as).requestJira(path, {
    ...options,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (res.status === 204) return null;
  const text = await res.text();
  if (!res.ok) throw new Error(`Jira ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

/** Plain text of an Atlassian Document Format value (descriptions). */
export function adfText(node) {
  if (!node || typeof node !== 'object') return '';
  if (node.type === 'text') return node.text || '';
  return (node.content || []).map(adfText).join(' ');
}

/** Converts one Jira issue (search result) into the rules' issue and its edges. */
export function toModel(raw) {
  const f = raw.fields;
  const issue = {
    key: raw.key,
    summary: f.summary,
    status: f.status?.name,
    done: f.status?.statusCategory?.key === 'done',
    text: adfText(f.description).slice(0, 2000),
    ...classify(f.labels || []),
  };
  const edges = [];
  for (const link of f.issuelinks || []) {
    const rel = REL_BY_NAME[(link.type?.name || '').toLowerCase()];
    if (!rel) continue;
    // On an issue, `outwardIssue` means "this issue <outward phrase> that issue".
    if (link.outwardIssue) edges.push({ from: raw.key, rel, to: link.outwardIssue.key });
    if (link.inwardIssue) edges.push({ from: link.inwardIssue.key, rel, to: raw.key });
  }
  return { issue, edges };
}

/** Loads every issue of a project with its links (paginated search) into a Graph. */
export async function loadProject(projectKey, as = 'app') {
  if (!PROJECT_KEY.test(projectKey)) throw new Error(`Invalid project key: ${projectKey}`);
  const issues = [];
  const edges = new Map(); // each link appears on both of its issues: de-duplicate
  let nextPageToken;
  do {
    const page = await jira(as, route`/rest/api/3/search/jql`, {
      method: 'POST',
      body: JSON.stringify({
        jql: `project = "${projectKey}" ORDER BY key ASC`,
        fields: ['summary', 'labels', 'status', 'issuelinks', 'description'],
        maxResults: 100,
        nextPageToken,
      }),
    });
    for (const raw of page.issues || []) {
      const m = toModel(raw);
      issues.push(m.issue);
      for (const e of m.edges) edges.set(`${e.from}|${e.rel}|${e.to}`, e);
    }
    nextPageToken = page.isLast ? undefined : page.nextPageToken;
  } while (nextPageToken);
  return new Graph(issues, [...edges.values()]);
}

/** Creates any of the three link types that do not exist yet (needs Jira admin rights). */
export async function ensureLinkTypes(as = 'app') {
  const existing = await jira(as, route`/rest/api/3/issueLinkType`);
  const names = new Set((existing.issueLinkTypes || []).map((t) => t.name.toLowerCase()));
  const created = [];
  for (const t of LINK_TYPES) {
    if (names.has(t.name.toLowerCase())) continue;
    await jira(as, route`/rest/api/3/issueLinkType`, {
      method: 'POST',
      body: JSON.stringify({ name: t.name, outward: t.outward, inward: t.inward }),
    });
    created.push(t.name);
  }
  return created;
}

/** Links `from` to `to` so that, on `from`, Jira shows "from <outward phrase> to". */
export async function link(as, typeName, from, to) {
  // Jira's create-link API: the issue in `inwardIssue` is the one the outward phrase is read
  // from ("inwardIssue blocks outwardIssue"). demoLinks() verifies the result by reading it back.
  await jira(as, route`/rest/api/3/issueLink`, {
    method: 'POST',
    body: JSON.stringify({ type: { name: typeName }, inwardIssue: { key: from }, outwardIssue: { key: to } }),
  });
}
