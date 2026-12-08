/**
 * Backend for the issue panel, the project page and the global page. Jira is read and written as
 * the app (no consent screen for anyone), after checking the current user's own permissions.
 */
import Resolver from '@forge/resolver';
import { loadProject } from '../trace/jira.js';
import { chainFor, gapsFor, projectReport } from '../trace/rules.js';
import { demoProject, demoIssues, demoLinks } from '../trace/demo.js';
import { requireProject, requireAdmin } from '../trace/auth.js';
import { publishReport } from '../trace/report.js';

const resolver = new Resolver();

const projectOf = (context) => context.extension?.project?.key;

/** Issue panel: the issue's chain and its gaps. */
resolver.define('getIssueTrace', async ({ context }) => {
  const key = context.extension.issue.key;
  const projectKey = projectOf(context) || key.split('-')[0];
  await requireProject(context.accountId, projectKey);
  const g = await loadProject(projectKey, 'app');
  return { chain: chainFor(g, key), gaps: gapsFor(g, key) };
});

/** Project page: counts, every gap, the traceability matrix. */
resolver.define('getProjectReport', async ({ context }) => {
  await requireProject(context.accountId, projectOf(context));
  return projectReport(await loadProject(projectOf(context), 'app'));
});

/** Project page button: publish the traceability report to Confluence (Jira admins only). */
resolver.define('publishReport', async ({ context }) => {
  try {
    const projectKey = projectOf(context);
    await requireProject(context.accountId, projectKey);
    await requireAdmin(context.accountId);
    const report = projectReport(await loadProject(projectKey, 'app'));
    return await publishReport(projectKey, report, context.siteUrl);
  } catch (e) {
    return { ok: false, message: e.message };
  }
});

/**
 * The SARA demo, in three steps the UI calls one after another (each must finish in 25 s).
 * Jira admins only: the demo creates a project and three issue link types.
 * `projectKey` comes from the page the user is on, or from step 1.
 */
const step = (fn) => async ({ payload, context }) => {
  try {
    await requireAdmin(context.accountId);
    return { ok: true, ...(await fn(payload || {}, context)) };
  } catch (e) {
    return { ok: false, message: e.message };
  }
};

resolver.define('demoProject', step((p, context) => (
  projectOf(context) ? { projectKey: projectOf(context), reused: true } : demoProject(context.accountId)
)));
resolver.define('demoIssues', step((p) => demoIssues(p.projectKey)));
resolver.define('demoLinks', step((p) => demoLinks(p.projectKey, p.keyOf)));

export const handler = resolver.getDefinitions();
