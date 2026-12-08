import React, { useState } from 'react';
import ForgeReconciler, { Button, Heading, Inline, Link, SectionMessage, Stack, Text } from '@forge/react';
import { runDemo } from './demo-runner';

/**
 * Apps > Safety Trace: what the app does, and a one-click demo (creates a SARA project, fills it
 * with hazards, requirements, changes and tests, some deliberately untraced).
 */
const App = () => {
  const [busy, setBusy] = useState(null); // progress text while the demo is being built
  const [result, setResult] = useState(null);

  const create = async () => {
    setResult(null);
    const r = await runDemo(setBusy).catch((e) => ({ ok: false, message: String(e.message || e) }));
    setResult(r);
    setBusy(null);
  };

  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="large">Safety Trace</Heading>
        <Text>
          Traceability for teams building safety-critical systems (automotive, medical, robotics): every change traced to a
          requirement, every safety requirement to the hazard it mitigates, every requirement to a passing test.
        </Text>
      </Stack>

      <Stack space="space.100">
        <Heading size="medium">How it works</Heading>
        <Text>1. Label issues hazard, requirement (add safety if safety-related) or test. Everything else is a change.</Text>
        <Text>2. Link them: requirement Mitigates hazard, change Implements requirement, test Verifies requirement.</Text>
        <Text>3. Each issue shows its chain and gaps in the Safety Trace panel; each project has a traceability matrix page.</Text>
        <Text>4. Add the "Safety Trace: traceability complete" validator to your Done transition to block untraced work.</Text>
        <Text>5. Ask the Safety Reviewer agent in Rovo: "What blocks the release of project SARA?"</Text>
      </Stack>

      <SectionMessage appearance="information" title="Try it with the SARA rescue-boat demo">
        <Stack space="space.100">
          <Text>Creates a project with 4 hazards, 6 requirements, 6 changes and 5 tests. Some links are missing on purpose so you can see the gaps.</Text>
          <Inline>
            <Button appearance="primary" onClick={create} isDisabled={!!busy}>
              {busy || 'Create the SARA demo project'}
            </Button>
          </Inline>
        </Stack>
      </SectionMessage>

      {result && (
        <SectionMessage appearance={result.ok ? 'success' : 'error'}>
          <Stack space="space.100">
            <Text>{result.message}</Text>
            {result.ok && result.projectKey && (
              <Link href={`/jira/software/c/projects/${result.projectKey}/issues`}>{`Open project ${result.projectKey}`}</Link>
            )}
          </Stack>
        </SectionMessage>
      )}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
