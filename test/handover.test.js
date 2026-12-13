import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPack, collaboratorsFor, packToMarkdown } from '../src/lib/handover-core.js';

const NOW = Date.parse('2026-12-12T12:00:00Z');
const ana = { accountId: 'ana', displayName: 'Ana' };
const ben = { accountId: 'ben', displayName: 'Ben' };
const cy = { accountId: 'cy', displayName: 'Cy' };
const me = { accountId: 'me', displayName: 'Sam' };

const issue = (key, fields) => ({ key, fields: { summary: `${key} work`, status: { name: 'In Progress' }, ...fields } });

const issues = [
  issue('P-1', { reporter: ana, comment: { comments: [{ author: ben }, { author: ben }, { author: me }] }, duedate: '2026-12-15', priority: { name: 'High' } }),
  issue('P-2', { reporter: me, comment: { comments: [] }, priority: { name: 'Medium' } }),
  issue('P-3', { reporter: ben, comment: { comments: [{ author: cy }] }, duedate: '2026-12-01' }),
];

test('collaborators exclude the person and rank by involvement', () => {
  const c = collaboratorsFor(issues[0], 'me');
  assert.deepEqual(c.map((x) => x.accountId), ['ana', 'ben']);
  assert.equal(c[0].weight, 2);
  assert.equal(c[1].weight, 2);
});

test('pack flags urgent and orphaned work and suggests owners', () => {
  const pack = buildPack({ person: me, issues, pages: [], decisions: [], siteUrl: 'https://x.atlassian.net', now: NOW });
  const byKey = Object.fromEntries(pack.openWork.map((w) => [w.key, w]));
  assert.deepEqual(byKey['P-1'].flags, ['due-soon', 'high-priority']);
  assert.deepEqual(byKey['P-2'].flags, ['only-they-know']);
  assert.deepEqual(byKey['P-3'].flags, ['overdue']);
  assert.equal(byKey['P-3'].suggestedOwner.accountId, 'ben');
  assert.equal(pack.needsAttention[0].key, 'P-1');
  assert.equal(pack.whoToTalkTo[0].accountId, 'ben');
  assert.match(pack.summary, /only Sam knows/);
  assert.equal(byKey['P-1'].url, 'https://x.atlassian.net/browse/P-1');
});

test('markdown includes every section', () => {
  const md = packToMarkdown(buildPack({ person: me, issues, pages: [{ id: '1', title: 'Runbook', url: 'u' }], decisions: [], now: NOW }));
  for (const h of ['Needs attention now', 'Open work', 'Decisions they made', 'Pages they wrote', 'Who to talk to']) {
    assert.ok(md.includes(`## ${h}`), h);
  }
});
