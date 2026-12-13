import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adfToText, extractDecisions, extractDecisionsFromText, splitRationale } from '../src/lib/adf.js';

const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = (...content) => ({ type: 'doc', version: 1, content });

test('adfToText flattens blocks onto lines', () => {
  assert.equal(adfToText(doc(p('Hello'), p('World'))), 'Hello\nWorld\n');
});

test('native decision items are extracted with rationale', () => {
  const adf = doc({
    type: 'decisionList',
    content: [{
      type: 'decisionItem',
      attrs: { localId: 'abc', state: 'DECIDED' },
      content: [{ type: 'text', text: 'Use PostgreSQL for the billing service because we need transactions' }],
    }],
  });
  const [d] = extractDecisions(adf);
  assert.equal(d.text, 'Use PostgreSQL for the billing service');
  assert.equal(d.rationale, 'because we need transactions');
  assert.equal(d.source, 'decision-item');
  assert.equal(d.localId, 'abc');
});

test('labelled and phrased decisions are found in prose', () => {
  const found = extractDecisionsFromText([
    'Some intro text that is not a decision.',
    'Decision: release every Tuesday so that QA has Monday to test.',
    'After a long debate we decided to drop IE11 support.',
  ].join('\n'));
  assert.deepEqual(found.map((d) => d.text), [
    'release every Tuesday',
    'After a long debate we decided to drop IE11 support',
  ]);
  assert.equal(found[0].rationale, 'so that QA has Monday to test');
  assert.equal(extractDecisionsFromText('Decision: refunds need approval because of fraud risk')[0].rationale, 'because of fraud risk');
});

test('non-decisions are ignored', () => {
  assert.deepEqual(extractDecisionsFromText('We should decide on a database soon.\nWho decides?'), []);
});

test('phrases inside decision items are not double counted', () => {
  const adf = doc(
    { type: 'decisionList', content: [{ type: 'decisionItem', attrs: { state: 'DECIDED' }, content: [{ type: 'text', text: 'We decided to use Kafka' }] }] },
    p('We decided to use Kafka'),
  );
  assert.equal(extractDecisions(adf).length, 1);
});

test('splitRationale leaves sentences without rationale intact', () => {
  assert.deepEqual(splitRationale('Ship weekly.'), { text: 'Ship weekly', rationale: null });
});
