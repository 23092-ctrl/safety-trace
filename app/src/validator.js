/**
 * Workflow validator: added to a transition (for example "Done" or "Released"), it refuses the
 * transition while the issue has blocking traceability gaps, and lists them.
 *
 * Jira calls it with the issue being transitioned; there is no user session, so it reads as the app.
 */
import { loadProject } from './trace/jira.js';
import { gapsFor } from './trace/rules.js';

export async function validate(event) {
  const key = event?.issue?.key;
  if (!key) {
    // Unknown payload shape: refuse rather than wave the transition through, and log the shape.
    console.log(`validator: no issue key; event keys ${JSON.stringify(Object.keys(event || {}))}, issue ${JSON.stringify(event?.issue)}`);
    return { result: false, errorMessage: 'Safety Trace could not identify the work item to check.' };
  }
  try {
    const g = await loadProject(key.split('-')[0], 'app');
    const blocking = gapsFor(g, key).filter((x) => x.level === 'blocking');
    console.log(`validator ${key}: ${blocking.length ? 'refused' : 'allowed'} (${blocking.length} blocking gaps)`);
    if (blocking.length === 0) return { result: true };
    const shown = blocking.slice(0, 3).map((x) => x.message).join('; ');
    const more = blocking.length > 3 ? ` (+${blocking.length - 3} more)` : '';
    return { result: false, errorMessage: `Safety Trace: traceability incomplete. ${shown}${more}.` };
  } catch (e) {
    console.log(`validator ${key}: error ${e.message}`);
    // Fail closed: a safety gate that cannot check must not let the transition through.
    return { result: false, errorMessage: `Safety Trace could not check traceability: ${e.message}` };
  }
}
