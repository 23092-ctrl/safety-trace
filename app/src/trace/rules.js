/**
 * Traceability rules. Pure functions over a small graph model, no Jira calls, so they are
 * unit-tested on their own (test/rules.test.js) and shared by the panel, the project page,
 * the workflow validator and the Rovo actions.
 *
 * Model
 *   issue: { key, summary, kind: 'hazard'|'requirement'|'test'|'change', safety, done, severity }
 *   edge:  { from, rel: 'mitigates'|'implements'|'verifies', to }
 *     requirement --mitigates--> hazard
 *     change      --implements--> requirement
 *     test        --verifies--> requirement
 */

export const KIND_LABELS = { hazard: 'hazard', requirement: 'requirement', test: 'test' };

/** Kind, safety flag and severity from Jira labels. */
export function classify(labels = []) {
  const l = labels.map((x) => x.toLowerCase());
  const kind = l.includes('hazard') ? 'hazard' : l.includes('requirement') ? 'requirement' : l.includes('test') ? 'test' : 'change';
  const sev = l.find((x) => /^sev-[1-4]$/.test(x));
  return { kind, safety: l.includes('safety'), severity: sev ? Number(sev.slice(4)) : null };
}

export class Graph {
  constructor(issues = [], edges = []) {
    this.issues = new Map(issues.map((i) => [i.key, i]));
    this.out = new Map();
    this.in = new Map();
    for (const e of edges) {
      if (!this.issues.has(e.from) || !this.issues.has(e.to)) continue;
      push(this.out, e.from, e);
      push(this.in, e.to, e);
    }
  }

  get(key) {
    return this.issues.get(key);
  }

  /** Issues reached from `key` along outgoing edges of `rel`. */
  targets(key, rel) {
    return (this.out.get(key) || []).filter((e) => e.rel === rel).map((e) => this.get(e.to));
  }

  /** Issues pointing at `key` with edges of `rel`. */
  sources(key, rel) {
    return (this.in.get(key) || []).filter((e) => e.rel === rel).map((e) => this.get(e.from));
  }

  ofKind(kind) {
    return [...this.issues.values()].filter((i) => i.kind === kind);
  }
}

function push(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}

/** Gaps of one requirement: untested, failing tests, safety requirement without a hazard. */
function requirementGaps(g, req, { needChange }) {
  const gaps = [];
  const tests = g.sources(req.key, 'verifies');
  if (tests.length === 0) {
    gaps.push(gap('blocking', req.key, `${req.key} has no test verifying it`));
  } else {
    for (const t of tests.filter((t) => !t.done)) {
      gaps.push(gap('blocking', t.key, `${t.key} (verifies ${req.key}) has not passed`));
    }
  }
  if (req.safety && g.targets(req.key, 'mitigates').length === 0) {
    gaps.push(gap('blocking', req.key, `${req.key} is safety-related but mitigates no hazard`));
  }
  if (needChange && g.sources(req.key, 'implements').length === 0) {
    gaps.push(gap('warning', req.key, `${req.key} is not implemented by any change yet`));
  }
  return gaps;
}

function gap(level, key, message) {
  return { level, key, message };
}

/** Gaps for one issue, by its kind. */
export function gapsFor(g, key) {
  const issue = g.get(key);
  if (!issue) return [];
  switch (issue.kind) {
    case 'change': {
      const reqs = g.targets(key, 'implements');
      if (reqs.length === 0) return [gap('blocking', key, `${key} implements no requirement`)];
      return reqs.flatMap((r) => requirementGaps(g, r, { needChange: false }));
    }
    case 'requirement':
      return requirementGaps(g, issue, { needChange: true });
    case 'hazard':
      return g.sources(key, 'mitigates').length === 0
        ? [gap('blocking', key, `${key} is not mitigated by any requirement`)]
        : [];
    case 'test':
      return g.targets(key, 'verifies').length === 0 ? [gap('warning', key, `${key} verifies no requirement`)] : [];
    default:
      return [];
  }
}

/** The chain around an issue, for display: hazards ← requirements ← changes, tests. */
export function chainFor(g, key) {
  const issue = g.get(key);
  if (!issue) return null;
  let reqs = [];
  if (issue.kind === 'change') reqs = g.targets(key, 'implements');
  else if (issue.kind === 'requirement') reqs = [issue];
  else if (issue.kind === 'hazard') reqs = g.sources(key, 'mitigates');
  else if (issue.kind === 'test') reqs = g.targets(key, 'verifies');
  return {
    issue,
    requirements: reqs.map((r) => ({
      ...r,
      hazards: g.targets(r.key, 'mitigates'),
      changes: g.sources(r.key, 'implements'),
      tests: g.sources(r.key, 'verifies'),
    })),
  };
}

/** Project-wide summary: every gap, plus a requirements × status matrix. */
export function projectReport(g) {
  const gaps = [];
  const seen = new Set();
  for (const issue of g.issues.values()) {
    for (const x of gapsFor(g, issue.key)) {
      const id = `${x.level}|${x.message}`;
      if (!seen.has(id)) {
        seen.add(id);
        gaps.push(x);
      }
    }
  }
  const matrix = g.ofKind('requirement').map((r) => {
    const tests = g.sources(r.key, 'verifies');
    return {
      key: r.key,
      summary: r.summary,
      safety: r.safety,
      hazards: g.targets(r.key, 'mitigates').map((h) => h.key),
      changes: g.sources(r.key, 'implements').map((c) => c.key),
      tests: tests.map((t) => ({ key: t.key, done: t.done })),
      verified: tests.length > 0 && tests.every((t) => t.done),
      // Overall status from every gap of this requirement, not only its tests.
      status: (() => {
        const own = gapsFor(g, r.key);
        return own.some((x) => x.level === 'blocking') ? 'gap' : own.length ? 'warning' : 'traced';
      })(),
    };
  });
  const blocking = gaps.filter((x) => x.level === 'blocking').length;
  return {
    counts: {
      hazards: g.ofKind('hazard').length,
      requirements: matrix.length,
      verified: matrix.filter((m) => m.verified).length,
      tests: g.ofKind('test').length,
      changes: g.ofKind('change').length,
      blocking,
      warnings: gaps.length - blocking,
    },
    gaps: gaps.sort((a, b) => (a.level === b.level ? a.key.localeCompare(b.key) : a.level === 'blocking' ? -1 : 1)),
    matrix,
  };
}
