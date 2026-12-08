/**
 * Rovo actions used by the "Safety Reviewer" agent. Each returns plain text the agent can quote.
 */
import { route } from '@forge/api';
import { jira, link, loadProject } from './trace/jira.js';
import { chainFor, gapsFor, linkError, projectReport, suggestFixes } from './trace/rules.js';
import { requireProject } from './trace/auth.js';
import { adf, issueTypeId } from './trace/demo.js';

/** The Rovo user who asked (Forge passes it in both places; checked on a live call). */
function askerOf(payload, context) {
  return context?.principal?.accountId || payload?.context?.accountId;
}

const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-\d+$/;
const describe = (i) => `${i.key} "${i.summary}"${i.status ? ` [${i.status}]` : ''}`;

/** get-trace: the chain and gaps of one issue. */
export async function getTrace(payload, context) {
  const key = String(payload?.issueKey || '').trim().toUpperCase();
  if (!ISSUE_KEY.test(key)) return `"${payload?.issueKey}" is not a Jira issue key (expected something like SARA-12).`;
  try {
    await requireProject(askerOf(payload, context), key.split('-')[0]);
  } catch (e) {
    return e.message;
  }
  const g = await loadProject(key.split('-')[0], 'app');
  const c = chainFor(g, key);
  if (!c) return `${key} was not found or you cannot see it.`;
  const lines = [`${describe(c.issue)} is a ${c.issue.kind}${c.issue.safety ? ' (safety-related)' : ''}.`];
  for (const r of c.requirements) {
    lines.push(`Requirement ${describe(r)}${r.safety ? ', safety-related' : ''}:`);
    lines.push(`  mitigates: ${r.hazards.map(describe).join(', ') || 'no hazard'}`);
    lines.push(`  implemented by: ${r.changes.map(describe).join(', ') || 'no change'}`);
    lines.push(`  verified by: ${r.tests.map((t) => `${describe(t)} ${t.done ? 'passed' : 'NOT passed'}`).join(', ') || 'no test'}`);
  }
  const gaps = gapsFor(g, key);
  lines.push(gaps.length ? `Gaps:\n${gaps.map((x) => `  - [${x.level}] ${x.message}`).join('\n')}` : 'No gaps: fully traced.');
  return lines.join('\n');
}

/** list-gaps: what blocks release in a project. */
export async function listGaps(payload, context) {
  const projectKey = String(payload?.projectKey || '').trim().toUpperCase();
  try {
    await requireProject(askerOf(payload, context), projectKey);
  } catch (e) {
    return e.message;
  }
  const g = await loadProject(projectKey, 'app');
  const r = projectReport(g);
  const c = r.counts;
  const head = `Project ${projectKey}: ${c.hazards} hazards, ${c.requirements} requirements (${c.verified} verified), ` +
    `${c.tests} tests, ${c.changes} changes. ${c.blocking} blocking gaps, ${c.warnings} warnings.`;
  const untested = r.matrix.filter((m) => !m.verified).map((m) => `${m.key} "${m.summary}"`);
  return [
    head,
    r.gaps.length ? r.gaps.map((x) => `- [${x.level}] ${x.message}`).join('\n') : 'No gaps.',
    untested.length ? `Requirements not verified yet: ${untested.join('; ')}` : 'All requirements are verified.',
  ].join('\n');
}

const keyOf = (v) => String(v || '').trim().toUpperCase();
const projectOf = (key) => key.split('-')[0];

/** suggest-fixes: a concrete fix for each gap of a project, for the user to accept or not. */
export async function suggestFixesAction(payload, context) {
  const projectKey = keyOf(payload?.projectKey);
  try {
    await requireProject(askerOf(payload, context), projectKey);
  } catch (e) {
    return e.message;
  }
  const g = await loadProject(projectKey, 'app');
  const f = suggestFixes(g);
  const name = (k) => `${k} "${g.get(k)?.summary}"`;
  const lines = [`Proposed fixes for project ${projectKey}. Nothing has been changed; each fix needs the user's OK.`];
  f.links.forEach((l, n) => lines.push(
    `${n + 1}. Link ${name(l.from)} ${l.type} ${name(l.to)} (add-trace-link: linkType=${l.type}, fromKey=${l.from}, toKey=${l.to}). ` +
    `Closes: ${l.closes.join('; ')}. Why: both mention ${l.shared.join(', ')}.`));
  for (const t of f.newTests) lines.push(`- ${t.closes}: create a test for ${name(t.requirement)} (create-test: requirementKey=${t.requirement}).`);
  for (const t of f.toRun) lines.push(`- ${name(t.test)} verifies ${t.requirement} but has not passed: run it, then move it to Done. The app cannot do this.`);
  for (const u of f.unresolved) lines.push(`- ${u.message}: no matching issue found; a person must decide what to link.`);
  if (lines.length === 1) lines.push('No gaps to fix.');
  return lines.join('\n');
}

/** add-trace-link: creates one Mitigates, Implements or Verifies link, after checks. */
export async function addTraceLink(payload, context) {
  const from = keyOf(payload?.fromKey);
  const to = keyOf(payload?.toKey);
  const t = String(payload?.linkType || '').trim().toLowerCase();
  const type = t.charAt(0).toUpperCase() + t.slice(1); // "mitigates" -> "Mitigates"
  if (!ISSUE_KEY.test(from) || !ISSUE_KEY.test(to)) return 'Both fromKey and toKey must be Jira issue keys, like SARA-12.';
  if (projectOf(from) !== projectOf(to)) return 'Both issues must be in the same project.';
  try {
    await requireProject(askerOf(payload, context), projectOf(from), ['BROWSE_PROJECTS', 'LINK_ISSUES']);
  } catch (e) {
    return e.message;
  }
  const g = await loadProject(projectOf(from), 'app');
  const problem = linkError(g, type, from, to);
  if (problem) return `Not linked: ${problem}`;
  await link('app', type, from, to);
  const after = projectReport(await loadProject(projectOf(from), 'app')).counts;
  return `Linked: ${from} ${type.toLowerCase()} ${to}. Project ${projectOf(from)} now has ${after.blocking} blocking gaps and ${after.warnings} warnings.`;
}

/** create-test: creates an open test for a requirement and links it with Verifies. */
export async function createTest(payload, context) {
  const req = keyOf(payload?.requirementKey);
  if (!ISSUE_KEY.test(req)) return `"${payload?.requirementKey}" is not a Jira issue key.`;
  const projectKey = projectOf(req);
  try {
    await requireProject(askerOf(payload, context), projectKey, ['BROWSE_PROJECTS', 'CREATE_ISSUES', 'LINK_ISSUES']);
  } catch (e) {
    return e.message;
  }
  const g = await loadProject(projectKey, 'app');
  const r = g.get(req);
  if (!r || r.kind !== 'requirement') return `${req} is not a requirement (it needs the label "requirement").`;
  const summary = String(payload?.summary || '').trim().slice(0, 200) || `Test: ${r.summary}`;
  const created = await jira('app', route`/rest/api/3/issue`, {
    method: 'POST',
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        issuetype: { id: await issueTypeId(projectKey) },
        summary,
        labels: ['test'],
        description: adf(`Verifies ${req}: ${r.summary}. Created by the Safety Reviewer agent; move it to Done when it passes.`),
      },
    }),
  });
  await link('app', 'Verifies', created.key, req);
  return `Created ${created.key} "${summary}" (label test), linked: ${created.key} verifies ${req}. ` +
    `It is open, so ${req} stays blocked until the test passes and ${created.key} moves to Done.`;
}
