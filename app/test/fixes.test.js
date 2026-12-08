import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Graph, linkError, suggestFixes } from '../src/trace/rules.js';

const I = (key, kind, summary, text = '', extra = {}) => ({ key, kind, summary, text, safety: false, done: false, ...extra });

// A slice of the SARA demo: R6 should mitigate H4 (both about GPS / position fix); C5 matches nothing.
function sara() {
  const issues = [
    I('H2', 'hazard', 'Runaway thrust after an AI captain fault', 'The AI captain freezes or crashes while commanding thrust.'),
    I('H4', 'hazard', 'Loss of position fix during approach', 'GPS is lost near the person in the water.'),
    I('R1', 'requirement', 'Cut thrust within 150 ms when the captain stops commanding', '', { safety: true }),
    I('R5', 'requirement', 'Show supervisor state to the operator', 'Operator can read state and timing at any time.'),
    I('R6', 'requirement', 'Cap thrust at 30% without a GPS fix', 'Degraded mode while position is unknown.', { safety: true }),
    I('C1', 'change', 'Supervisor: captain deadline and safe stop'),
    I('C5', 'change', 'Refactor: UDP protocol header', 'Internal refactor, not tied to a requirement yet.'),
    I('T1', 'test', 'Scenario captain-freeze', '', { done: true }),
    I('T3', 'test', 'Scenario runaway', ''),
  ];
  const edges = [
    { from: 'R1', rel: 'mitigates', to: 'H2' },
    { from: 'C1', rel: 'implements', to: 'R1' },
    { from: 'T1', rel: 'verifies', to: 'R1' },
    { from: 'T3', rel: 'verifies', to: 'R6' },
  ];
  return new Graph(issues, edges);
}

test('one link proposal closes both the unmitigated hazard and the safety requirement without hazard', () => {
  const f = suggestFixes(sara());
  assert.equal(f.links.length, 1);
  const [l] = f.links;
  assert.deepEqual([l.type, l.from, l.to], ['Mitigates', 'R6', 'H4']);
  assert.deepEqual(l.shared.sort(), ['fix', 'gps', 'position']);
  assert.equal(l.closes.length, 2);
});

test('no guess when nothing matches, a new test for an untested requirement, a run for an open test', () => {
  const f = suggestFixes(sara());
  assert.deepEqual(f.unresolved.map((u) => u.key), ['C5']);
  assert.deepEqual(f.newTests.map((t) => t.requirement), ['R5']);
  assert.deepEqual(f.toRun, [{ test: 'T3', requirement: 'R6' }]);
});

test('linkError enforces the model', () => {
  const g = sara();
  assert.equal(linkError(g, 'Mitigates', 'R6', 'H4'), null);
  assert.match(linkError(g, 'Mitigates', 'H4', 'R6'), /links a requirement to a hazard/);
  assert.match(linkError(g, 'Verifies', 'C5', 'R5'), /C5 is a change/);
  assert.match(linkError(g, 'Mitigates', 'R1', 'H2'), /already mitigates/);
  assert.match(linkError(g, 'Blocks', 'R1', 'H2'), /Unknown link type/);
  assert.match(linkError(g, 'Implements', 'C5', 'R9'), /R9 was not found/);
});
