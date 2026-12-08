/**
 * Rovo actions used by the "Safety Reviewer" agent. Each returns plain text the agent can quote.
 */
import { loadProject } from './trace/jira.js';
import { chainFor, gapsFor, projectReport } from './trace/rules.js';
import { requireProject } from './trace/auth.js';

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
