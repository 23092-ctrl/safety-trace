import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Heading, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Strong, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

/** One linked issue: key (as a link), summary, and a status lozenge for tests. */
const Item = ({ issue, test }) => (
  <Inline space="space.100" alignBlock="center">
    <Link href={`/browse/${issue.key}`}>{issue.key}</Link>
    <Text>{issue.summary}</Text>
    {test && <Lozenge appearance={issue.done ? 'success' : 'removed'}>{issue.done ? 'passed' : 'not passed'}</Lozenge>}
  </Inline>
);

const Row = ({ label, items, test, empty }) => (
  <Stack space="space.050">
    <Text><Strong>{label}</Strong></Text>
    {items.length ? items.map((i) => <Item key={i.key} issue={i} test={test} />) : <Lozenge appearance="removed">{empty}</Lozenge>}
  </Stack>
);

const KIND = { hazard: 'Hazard', requirement: 'Requirement', test: 'Test', change: 'Change' };

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke('getIssueTrace').then(setData).catch((e) => setError(String(e.message || e)));
  }, []);

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading traceability" />;

  const { chain, gaps } = data;
  const blocking = gaps.filter((g) => g.level === 'blocking');
  const kind = chain.issue.kind;

  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center">
        <Lozenge appearance="new">{KIND[kind]}</Lozenge>
        {chain.issue.safety && <Lozenge appearance="moved">safety</Lozenge>}
        {blocking.length ? (
          <Lozenge appearance="removed">{`${blocking.length} blocking gap${blocking.length > 1 ? 's' : ''}`}</Lozenge>
        ) : (
          <Lozenge appearance="success">traced</Lozenge>
        )}
      </Inline>

      {gaps.length > 0 && (
        <SectionMessage appearance={blocking.length ? 'error' : 'warning'} title="Traceability gaps">
          {gaps.map((g, i) => <Text key={i}>{`${g.level === 'blocking' ? '⛔' : '⚠️'} ${g.message}`}</Text>)}
        </SectionMessage>
      )}

      {chain.requirements.length === 0 && kind !== 'requirement' && (
        <Text>Link this issue to a requirement with "implements" (change), "verifies" (test) or "is mitigated by" (hazard).</Text>
      )}

      {chain.requirements.map((r) => (
        <Box key={r.key} padding="space.150" backgroundColor="color.background.neutral.subtle" xcss={{ borderRadius: 'border.radius' }}>
          <Stack space="space.150">
            <Heading size="xsmall">{`${r.key} ${r.summary}`}</Heading>
            <Row label="Mitigates hazard" items={r.hazards} empty={r.safety ? 'no hazard (required for safety requirements)' : 'none'} />
            <Row label="Implemented by" items={r.changes} empty="no change yet" />
            <Row label="Verified by" items={r.tests} test empty="no test" />
          </Stack>
        </Box>
      ))}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
