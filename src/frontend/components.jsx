import React from 'react';
import { Stack, Inline, Text, Link, Lozenge, SectionMessage, Strong, Box, xcss } from '@forge/react';

const card = xcss({
  padding: 'space.150',
  borderRadius: 'border.radius',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
});

export const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString() : '');
export const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function DecisionCard({ d }) {
  return (
    <Box xcss={card}>
      <Stack space="space.050">
        <Inline space="space.100" alignBlock="center">
          {d.stance === 'possible-conflict' && <Lozenge appearance="moved">Possible conflict</Lozenge>}
          {d.stance === 'related' && <Lozenge appearance="default">Related</Lozenge>}
          <Strong>{d.text}</Strong>
        </Inline>
        {d.rationale && <Text>{capitalize(d.rationale)}.</Text>}
        <Text size="small">
          {d.ownerName ? `${d.ownerName} · ` : ''}
          {formatDate(d.decidedAt)} · <Link href={d.url} openNewTab>{d.sourceTitle}</Link>
        </Text>
      </Stack>
    </Box>
  );
}

/** The Decision Guard view used on Jira issues and Confluence pages. */
export function GuardView({ data, noun }) {
  const conflicts = data.matches.filter((m) => m.stance === 'possible-conflict');
  const related = data.matches.filter((m) => m.stance === 'related');
  return (
    <Stack space="space.200">
      {conflicts.length > 0 ? (
        <SectionMessage appearance="warning" title={`This ${noun} may contradict ${conflicts.length} earlier decision${conflicts.length > 1 ? 's' : ''}`}>
          <Text>Check with the decision owner before going ahead.</Text>
        </SectionMessage>
      ) : (
        <SectionMessage appearance="success" title="No conflicts with recorded decisions" />
      )}
      {conflicts.map((d) => <DecisionCard key={d.id} d={d} />)}
      {related.length > 0 && <Strong>Related decisions</Strong>}
      {related.map((d) => <DecisionCard key={d.id} d={d} />)}
      {data.recordedHere.length > 0 && (
        <Stack space="space.100">
          <Strong>Decisions recorded on this {noun}</Strong>
          {data.recordedHere.map((d) => <DecisionCard key={d.id} d={d} />)}
        </Stack>
      )}
    </Stack>
  );
}
