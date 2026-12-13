import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankDecisions, searchDecisions, tokenize } from '../src/lib/match.js';

const decisions = [
  { id: '1', sourceId: 'p1', text: 'Use PostgreSQL for the billing service', rationale: 'we need ACID transactions', decidedAt: '2026-03-01' },
  { id: '2', sourceId: 'p2', text: 'Release to production every Tuesday', rationale: null, decidedAt: '2026-05-01' },
  { id: '3', sourceId: 'p3', text: 'Frontend uses React with TypeScript', rationale: null, decidedAt: '2026-01-01' },
];

test('tokenize drops stopwords and stems plurals', () => {
  assert.deepEqual(tokenize('We decided the releases are weekly'), ['release', 'weekly']);
});

test('migration away from a decided technology is a possible conflict', () => {
  const [top] = rankDecisions('Migrate billing service from PostgreSQL to DynamoDB', decisions);
  assert.equal(top.id, '1');
  assert.equal(top.stance, 'possible-conflict');
});

test('work that follows a decision is only related', () => {
  const [top] = rankDecisions('Add an index to the billing service PostgreSQL schema', decisions);
  assert.equal(top.id, '1');
  assert.equal(top.stance, 'related');
});

test('unrelated work matches nothing', () => {
  assert.deepEqual(rankDecisions('Update the office wifi password', decisions), []);
});

test('the source of the work itself is excluded', () => {
  const ranked = rankDecisions('Use PostgreSQL for the billing service', decisions, { excludeSourceId: 'p1' });
  assert.ok(ranked.every((d) => d.id !== '1'));
});

test('searchDecisions finds by topic', () => {
  const [top] = searchDecisions('release cadence production', decisions);
  assert.equal(top.id, '2');
});
