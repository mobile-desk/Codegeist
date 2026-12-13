import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Spinner, SectionMessage, Text } from '@forge/react';
import { invoke } from '@forge/bridge';
import { GuardView } from './components';

function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke('getIssueContext').then(setData).catch((e) => setError(e.message || String(e)));
  }, []);

  if (error) {
    return (
      <SectionMessage appearance="error" title="Decision Guard could not check this issue">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }
  if (!data) return <Spinner label="Checking past decisions" />;
  return <GuardView data={data} noun="issue" />;
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
