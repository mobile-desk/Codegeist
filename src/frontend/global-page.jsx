import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Stack, Inline, Heading, Text, Strong, Link, Lozenge, Button, Spinner, SectionMessage,
  UserPicker, Tabs, TabList, Tab, TabPanel, DynamicTable, Box, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { DecisionCard, formatDate } from './components';

const tabBody = xcss({ paddingTop: 'space.200', width: '100%' });

const FLAG = {
  overdue: { label: 'Overdue', appearance: 'removed' },
  'due-soon': { label: 'Due soon', appearance: 'moved' },
  'high-priority': { label: 'High priority', appearance: 'moved' },
  'only-they-know': { label: 'No other collaborator', appearance: 'new' },
};

function Flags({ flags }) {
  return (
    <Inline space="space.050">
      {flags.map((f) => <Lozenge key={f} appearance={FLAG[f].appearance}>{FLAG[f].label}</Lozenge>)}
    </Inline>
  );
}

function WorkTable({ items }) {
  if (!items.length) return <Text>None.</Text>;
  return (
    <DynamicTable
      head={{ cells: [{ key: 'issue', content: 'Issue' }, { key: 'status', content: 'Status' }, { key: 'flags', content: 'Flags' }, { key: 'owner', content: 'Suggested new owner' }] }}
      rows={items.map((w) => ({
        key: w.key,
        cells: [
          { key: 'issue', content: <Link href={w.url} openNewTab>{`${w.key} ${w.summary}`}</Link> },
          { key: 'status', content: w.status },
          { key: 'flags', content: <Flags flags={w.flags} /> },
          { key: 'owner', content: w.suggestedOwner ? w.suggestedOwner.name : '—' },
        ],
      }))}
    />
  );
}

function Handover() {
  const [person, setPerson] = useState(null);
  const [pack, setPack] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const build = async () => {
    setLoading(true);
    setError(null);
    setPack(null);
    try {
      setPack(await invoke('buildHandover', { accountId: person.id }));
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Stack space="space.300">
      <Text>Pick someone who is going on leave, changing role or leaving. Context Keeper gathers what they own, what they decided and who should pick it up.</Text>
      <Inline space="space.100" alignBlock="end">
        <UserPicker label="Person" name="person" onChange={(u) => setPerson(u)} />
        <Button appearance="primary" isDisabled={!person || loading} onClick={build}>Build handover pack</Button>
      </Inline>
      {loading && <Spinner label="Building handover pack" />}
      {error && <SectionMessage appearance="error" title="Could not build the pack"><Text>{error}</Text></SectionMessage>}
      {pack && (
        <Stack space="space.300">
          <SectionMessage appearance={pack.needsAttention.length ? 'warning' : 'information'} title={`Handover: ${pack.person.displayName}`}>
            <Text>{pack.summary}</Text>
          </SectionMessage>

          <Heading size="small">Needs attention now</Heading>
          <WorkTable items={pack.needsAttention} />

          <Heading size="small">All open work</Heading>
          <WorkTable items={pack.openWork} />

          <Heading size="small">Decisions they made</Heading>
          {pack.decisions.length ? pack.decisions.map((d) => <DecisionCard key={d.id} d={d} />) : <Text>None recorded yet.</Text>}

          {pack.goals.length > 0 && (
            <Stack space="space.100">
              <Heading size="small">Goals and projects</Heading>
              {pack.goals.map((g) => <Text key={g.name}>{g.url ? <Link href={g.url} openNewTab>{g.name}</Link> : g.name}</Text>)}
            </Stack>
          )}

          <Heading size="small">Pages they wrote</Heading>
          {pack.pages.length ? pack.pages.map((p) => <Link key={p.id} href={p.url} openNewTab>{p.title}</Link>) : <Text>None.</Text>}

          <Heading size="small">Who to talk to</Heading>
          {pack.whoToTalkTo.length
            ? pack.whoToTalkTo.map((p) => <Text key={p.accountId}><Strong>{p.name}</Strong> — worked together on {p.sharedItems} open item(s)</Text>)
            : <Text>No regular collaborators found.</Text>}
        </Stack>
      )}
    </Stack>
  );
}

function Ledger() {
  const [decisions, setDecisions] = useState(null);
  const [scan, setScan] = useState(null);
  const [scanning, setScanning] = useState(false);

  const load = () => invoke('listDecisions').then(setDecisions);
  useEffect(() => { load(); }, []);

  const runScan = async () => {
    setScanning(true);
    try {
      setScan(await invoke('scanWorkspace'));
      await load();
    } finally {
      setScanning(false);
    }
  };

  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center" spread="space-between">
        <Text>Decisions captured from Confluence decision elements, Jira issues and comments. New ones are added automatically as people write.</Text>
        <Button onClick={runScan} isDisabled={scanning}>{scanning ? 'Scanning…' : 'Scan recent pages and issues'}</Button>
      </Inline>
      {scan && (
        <SectionMessage appearance="information">
          <Text>Scanned {scan.scannedPages} pages and {scan.scannedIssues} issues; found {scan.decisionsFound} decisions.</Text>
        </SectionMessage>
      )}
      {!decisions && <Spinner label="Loading decisions" />}
      {decisions && (
        <DynamicTable
          emptyView="No decisions yet. Click Scan, or add a Decision element to a Confluence page."
          rowsPerPage={15}
          head={{ cells: [{ key: 'd', content: 'Decision' }, { key: 'o', content: 'Owner' }, { key: 'w', content: 'When' }, { key: 's', content: 'Source' }] }}
          rows={decisions.map((d) => ({
            key: d.id,
            cells: [
              { key: 'd', content: d.rationale ? `${d.text} — ${d.rationale}` : d.text },
              { key: 'o', content: d.ownerName || '—' },
              { key: 'w', content: formatDate(d.decidedAt) },
              { key: 's', content: <Link href={d.url} openNewTab>{d.sourceTitle}</Link> },
            ],
          }))}
        />
      )}
    </Stack>
  );
}

function App() {
  return (
    <Stack space="space.300">
      <Tabs id="context-keeper-tabs">
        <TabList>
          <Tab>Handover</Tab>
          <Tab>Decision ledger</Tab>
        </TabList>
        <TabPanel><Box xcss={tabBody}><Handover /></Box></TabPanel>
        <TabPanel><Box xcss={tabBody}><Ledger /></Box></TabPanel>
      </Tabs>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
