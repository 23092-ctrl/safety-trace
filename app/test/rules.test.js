import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, Graph, gapsFor, chainFor, projectReport } from '../src/trace/rules.js';

const I = (key, kind, extra = {}) => ({ key, summary: key, kind, safety: false, done: false, ...extra });

function sample() {
  // H1 mitigated by R1 (safety). R1 implemented by C1, verified by T1 (passed) and T2 (open).
  // R2 has no test. C2 implements nothing. H2 is unmitigated.
  const issues = [
    I('H1', 'hazard'), I('H2', 'hazard'),
    I('R1', 'requirement', { safety: true }), I('R2', 'requirement'), I('R3', 'requirement', { safety: true }),
    I('C1', 'change'), I('C2', 'change'), I('C3', 'change'),
    I('T1', 'test', { done: true }), I('T2', 'test'), I('T3', 'test', { done: true }),
  ];
  const edges = [
    { from: 'R1', rel: 'mitigates', to: 'H1' },
    { from: 'C1', rel: 'implements', to: 'R1' },
    { from: 'T1', rel: 'verifies', to: 'R1' },
    { from: 'T2', rel: 'verifies', to: 'R1' },
    { from: 'C3', rel: 'implements', to: 'R2' },
    { from: 'T3', rel: 'verifies', to: 'R3' },
  ];
  return new Graph(issues, edges);
}

test('classify reads kind, safety and severity from labels', () => {
  assert.deepEqual(classify(['Hazard', 'sev-1']), { kind: 'hazard', safety: false, severity: 1 });
  assert.deepEqual(classify(['requirement', 'safety']), { kind: 'requirement', safety: true, severity: null });
  assert.deepEqual(classify(['frontend']), { kind: 'change', safety: false, severity: null });
});

test('a change with an open test on its requirement is blocked', () => {
  const gaps = gapsFor(sample(), 'C1');
  assert.deepEqual(gaps.map((g) => [g.level, g.key]), [['blocking', 'T2']]);
});

test('a change that implements nothing is blocked', () => {
  assert.equal(gapsFor(sample(), 'C2')[0].message, 'C2 implements no requirement');
});

test('an untested requirement blocks the change implementing it', () => {
  assert.match(gapsFor(sample(), 'C3')[0].message, /R2 has no test/);
});

test('a safety requirement without a hazard is blocked; unimplemented is only a warning', () => {
  const gaps = gapsFor(sample(), 'R3');
  assert.deepEqual(gaps.map((g) => g.level).sort(), ['blocking', 'warning']);
});

test('an unmitigated hazard is blocked, a mitigated one is clean', () => {
  const g = sample();
  assert.equal(gapsFor(g, 'H2').length, 1);
  assert.equal(gapsFor(g, 'H1').length, 0);
});

test('a fully traced change has no gaps once its tests pass', () => {
  const g = sample();
  g.get('T2').done = true;
  assert.deepEqual(gapsFor(g, 'C1'), []);
});

test('chainFor a hazard walks to its requirements, changes and tests', () => {
  const c = chainFor(sample(), 'H1');
  assert.equal(c.requirements[0].key, 'R1');
  assert.deepEqual(c.requirements[0].changes.map((x) => x.key), ['C1']);
  assert.deepEqual(c.requirements[0].tests.map((x) => x.key), ['T1', 'T2']);
});

test('projectReport counts and deduplicates gaps', () => {
  const r = projectReport(sample());
  assert.equal(r.counts.requirements, 3);
  assert.equal(r.counts.verified, 1); // R3 (T3 passed); R1 has an open test, R2 none
  assert.equal(new Set(r.gaps.map((g) => g.message)).size, r.gaps.length);
  assert.equal(r.gaps[0].level, 'blocking');
});

test('matrix status counts every gap, not only tests', () => {
  const m = Object.fromEntries(projectReport(sample()).matrix.map((x) => [x.key, x.status]));
  assert.equal(m.R1, 'gap');      // open test T2
  assert.equal(m.R2, 'gap');      // no test
  assert.equal(m.R3, 'gap');      // safety requirement mitigating no hazard, even though its test passed
  const g = sample();
  g.get('T2').done = true;
  assert.equal(projectReport(g).matrix.find((x) => x.key === 'R1').status, 'traced');
});

test('edges to unknown issues are ignored', () => {
  const g = new Graph([I('C1', 'change')], [{ from: 'C1', rel: 'implements', to: 'NOPE-1' }]);
  assert.equal(gapsFor(g, 'C1')[0].message, 'C1 implements no requirement');
});
