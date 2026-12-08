import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, DynamicTable, Heading, Inline, Link, Lozenge, ProgressBar, SectionMessage, Spinner, Stack, Strong, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { runDemo } from './demo-runner';

const Stat = ({ label, value, appearance }) => (
  <Box padding="space.150" backgroundColor="color.background.neutral.subtle" xcss={{ borderRadius: 'border.radius', minWidth: '120px' }}>
    <Stack space="space.050">
      <Text>{label}</Text>
      {appearance ? <Lozenge appearance={appearance} isBold>{String(value)}</Lozenge> : <Heading size="medium">{String(value)}</Heading>}
    </Stack>
  </Box>
);

const keys = (list) => (list.length ? (
  <Inline space="space.050">{list.map((k) => <Link key={k} href={`/browse/${k}`}>{k}</Link>)}</Inline>
) : <Lozenge appearance="removed">none</Lozenge>);

const App = () => {
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(null);

  const [publishing, setPublishing] = useState(false);
  const publish = async () => {
    setPublishing(true);
    setNotice(null);
    const r = await invoke('publishReport').catch((e) => ({ ok: false, message: String(e.message || e) }));
    setNotice(r);
    setPublishing(false);
  };

  const load = () => invoke('getProjectReport').then(setReport).catch((e) => setError(String(e.message || e)));
  useEffect(() => { load(); }, []);

  const demo = async () => {
    setNotice(null);
    const r = await runDemo(setBusy).catch((e) => ({ ok: false, message: String(e.message || e) }));
    setNotice(r);
    setBusy(null);
    load();
  };

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!report) return <Spinner label="Building the traceability report" />;

  const c = report.counts;
  const empty = c.requirements === 0 && c.hazards === 0;
  const rows = report.matrix.map((m) => ({
    key: m.key,
    cells: [
      { key: 'req', content: <Stack space="space.0"><Link href={`/browse/${m.key}`}>{m.key}</Link><Text>{m.summary}</Text></Stack> },
      { key: 'safety', content: m.safety ? <Lozenge appearance="moved">safety</Lozenge> : <Text>-</Text> },
      { key: 'haz', content: m.safety || m.hazards.length ? keys(m.hazards) : <Text>-</Text> },
      { key: 'chg', content: keys(m.changes) },
      {
        key: 'tests',
        content: m.tests.length ? (
          <Inline space="space.050">
            {m.tests.map((t) => <Lozenge key={t.key} appearance={t.done ? 'success' : 'removed'}>{t.key}</Lozenge>)}
          </Inline>
        ) : <Lozenge appearance="removed">no test</Lozenge>,
      },
      {
        key: 'status',
        content: <Lozenge appearance={{ traced: 'success', warning: 'moved', gap: 'removed' }[m.status]} isBold>{m.status}</Lozenge>,
      },
    ],
  }));

  return (
    <Stack space="space.300">
      <Text>Every change traced to a requirement, every safety requirement to a hazard, every requirement to a passing test.</Text>

      {notice && (
        <SectionMessage appearance={notice.ok ? 'success' : 'warning'}>
          <Stack space="space.050">
            <Text>{notice.message}</Text>
            {notice.url && <Link href={notice.url} openNewTab>Open the report in Confluence</Link>}
          </Stack>
        </SectionMessage>
      )}

      {empty ? (
        <SectionMessage appearance="information" title="No traced items in this project yet">
          <Stack space="space.100">
            <Text>Label issues hazard, requirement or test, and link them with Mitigates, Implements and Verifies. Or load an example:</Text>
            <Inline><Button appearance="primary" onClick={demo} isDisabled={!!busy}>{busy || 'Load the SARA rescue-boat demo'}</Button></Inline>
          </Stack>
        </SectionMessage>
      ) : (
        <>
          <Inline space="space.150" shouldWrap>
            <Stat label="Hazards" value={c.hazards} />
            <Stat label="Requirements" value={c.requirements} />
            <Stat label="Verified" value={`${c.verified} / ${c.requirements}`} />
            <Stat label="Changes" value={c.changes} />
            <Stat label="Blocking gaps" value={c.blocking} appearance={c.blocking ? 'removed' : 'success'} />
            <Stat label="Warnings" value={c.warnings} appearance={c.warnings ? 'moved' : 'success'} />
          </Inline>
          <ProgressBar value={c.requirements ? c.verified / c.requirements : 0} label="Requirements verified" />
          <Inline space="space.100" alignBlock="center">
            <Button onClick={publish} isDisabled={publishing}>{publishing ? 'Publishing…' : 'Publish audit report to Confluence'}</Button>
            <Text>A dated report (summary, gaps, matrix) for your safety case or auditor.</Text>
          </Inline>

          <Stack space="space.100">
            <Heading size="medium">{c.blocking ? 'Release blocked by' : 'Ready to release'}</Heading>
            {report.gaps.length ? report.gaps.map((g, i) => (
              <Inline key={i} space="space.100" alignBlock="center">
                <Lozenge appearance={g.level === 'blocking' ? 'removed' : 'moved'}>{g.level}</Lozenge>
                <Link href={`/browse/${g.key}`}>{g.key}</Link>
                <Text>{g.message}</Text>
              </Inline>
            )) : <Text>No gaps: every requirement is traced and verified.</Text>}
          </Stack>

          <Stack space="space.100">
            <Heading size="medium">Traceability matrix</Heading>
            <DynamicTable
              head={{ cells: ['Requirement', 'Safety', 'Mitigates', 'Implemented by', 'Tests', 'Status'].map((h) => ({ key: h, content: <Strong>{h}</Strong> })) }}
              rows={rows}
            />
          </Stack>
        </>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
