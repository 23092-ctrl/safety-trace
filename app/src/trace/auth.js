/**
 * The app reads and writes Jira as itself (asApp), so nobody has to go through a consent screen.
 * In exchange, it checks the current user's own Jira permissions before every request, so a user
 * never sees or changes more through Safety Trace than Jira itself allows them.
 */
import { route } from '@forge/api';
import { jira } from './jira.js';

export class ForbiddenError extends Error {}

async function check(accountId, body) {
  if (!accountId) throw new ForbiddenError('No signed-in user.');
  return jira('app', route`/rest/api/3/permissions/check`, {
    method: 'POST',
    body: JSON.stringify({ accountId, ...body }),
  });
}

/** Throws unless `accountId` has every permission in `permissions` on project `projectKey`. */
export async function requireProject(accountId, projectKey, permissions = ['BROWSE_PROJECTS']) {
  const project = await jira('app', route`/rest/api/3/project/${projectKey}`).catch(() => null);
  if (!project) throw new ForbiddenError(`Project ${projectKey} not found.`);
  const res = await check(accountId, {
    projectPermissions: [{ permissions, projects: [Number(project.id)] }],
  });
  const granted = new Set(
    (res.projectPermissions || [])
      .filter((p) => (p.projects || []).map(Number).includes(Number(project.id)))
      .map((p) => p.permission),
  );
  const missing = permissions.filter((p) => !granted.has(p));
  if (missing.length) throw new ForbiddenError(`You need ${missing.join(', ')} on ${projectKey}.`);
  return project;
}

/** Throws unless `accountId` is a Jira administrator. */
export async function requireAdmin(accountId) {
  const res = await check(accountId, { globalPermissions: ['ADMINISTER'] });
  if (!(res.globalPermissions || []).includes('ADMINISTER')) {
    throw new ForbiddenError('Only Jira administrators can create the demo project.');
  }
}
