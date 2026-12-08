import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Graph, projectReport } from '../src/trace/rules.js';
import { reportBody } from '../src/trace/report.js';

test('report lists the verdict, gaps and matrix, with escaped text and issue links', () => {
  const g = new Graph(
    [
      { key: 'S-1', summary: 'Hit <person>', kind: 'hazard', safety: false, done: false },
      { key: 'S-2', summary: 'Stop & wait', kind: 'requirement', safety: true, done: false },
      { key: 'S-3', summary: 'Test it', kind: 'test', safety: false, done: true },
    ],
    [{ from: 'S-2', rel: 'mitigates', to: 'S-1' }, { from: 'S-3', rel: 'verifies', to: 'S-2' }],
  );
  const body = reportBody('S', projectReport(g), 'https://x.atlassian.net', '2026-12-08 00:00 UTC');
  assert.match(body, /Ready for release|Release blocked/);
  assert.match(body, /href="https:\/\/x\.atlassian\.net\/browse\/S-2"/);
  assert.match(body, /Stop &amp; wait/);
  assert.doesNotMatch(body, /<person>/);
  assert.match(body, /S-2 is not implemented by any change yet/); // a warning, not a blocker
});
