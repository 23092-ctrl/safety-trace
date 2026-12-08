import { invoke } from '@forge/bridge';

/**
 * Runs the three demo steps in order, reporting progress through `onStep`. Each step is a
 * separate function call because Forge stops a UI function after 25 seconds.
 */
export async function runDemo(onStep) {
  onStep('Creating the project…');
  const p = await invoke('demoProject');
  if (!p.ok) return p;
  onStep(`Creating issues in ${p.projectKey}…`);
  const i = await invoke('demoIssues', { projectKey: p.projectKey });
  if (!i.ok) return i;
  onStep('Linking hazards, requirements, changes and tests…');
  const l = await invoke('demoLinks', { projectKey: p.projectKey, keyOf: i.keyOf });
  if (!l.ok) return l;
  return {
    ok: true,
    projectKey: p.projectKey,
    message: `${p.reused ? 'Using' : 'Created'} project ${p.projectKey}: ${Object.keys(i.keyOf).length} issues, ` +
      `${l.links} links, ${l.passed} tests passed. Some links are missing on purpose: open the project's Safety Trace page to see the gaps.`,
  };
}
