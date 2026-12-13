// Pure helpers for Atlassian Document Format (ADF): flatten to text and pull out decisions.
// No Forge imports here so it can be unit-tested with plain Node.

const BLOCK_TYPES = new Set([
  'paragraph', 'heading', 'listItem', 'decisionItem', 'taskItem', 'blockquote',
  'codeBlock', 'tableCell', 'tableHeader', 'panel', 'expand', 'nestedExpand',
]);

/** Flatten an ADF node (or array of nodes) to plain text, one line per block. */
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(adfToText).join('');
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'mention') return node.attrs?.text || '@someone';
  if (node.type === 'inlineCard' || node.type === 'blockCard') return node.attrs?.url || '';
  if (node.type === 'emoji') return node.attrs?.text || '';
  const inner = adfToText(node.content || []);
  return BLOCK_TYPES.has(node.type) ? `${inner}\n` : inner;
}

// "Decision: use Postgres", "Decided - ship weekly", "Resolution: …"
const LABELLED = /^\s*(?:\*\*)?(?:decision|decided|resolution|we decided)(?:\*\*)?\s*[:\-–—]\s*(.+)$/i;
// "We decided to use Postgres because …", "the team agreed on …", "we've chosen …"
const PHRASED = /\b(?:we|the team|team|i|leadership|everyone)\s+(?:have\s+|'ve\s+|has\s+)?(?:decided|agreed|chose|chosen|opted|settled|committed)\s+(?:to|that|on|for)\s+(.+)/i;
const RATIONALE = /\b(?:because|since|due to|so that|as it|given that)\b\s*.+$/i;

/**
 * Split a decision sentence into the decision and its rationale (if stated).
 * The rationale keeps its connective ("because …", "so that …") so it reads naturally.
 */
export function splitRationale(sentence) {
  const clean = sentence.trim().replace(/\s+/g, ' ').replace(/[.;]+$/, '');
  const m = clean.match(RATIONALE);
  if (!m) return { text: clean, rationale: null };
  const text = clean.slice(0, m.index).replace(/[,;\s—–-]+$/, '').trim();
  return { text: text || clean, rationale: m[0].trim() };
}

function sentences(text) {
  return text
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?])\s+(?=[A-Z])/))
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Extract decisions from free text using phrasing heuristics.
 * Returns [{ text, rationale, source: 'phrase' }].
 */
export function extractDecisionsFromText(text) {
  const found = [];
  for (const s of sentences(text || '')) {
    const labelled = s.match(LABELLED);
    if (labelled) {
      found.push({ ...splitRationale(labelled[1]), source: 'phrase' });
      continue;
    }
    if (PHRASED.test(s)) {
      // Keep the whole sentence: "We decided to X" reads better than "X" on its own.
      found.push({ ...splitRationale(s), source: 'phrase' });
    }
  }
  return found.filter((d) => d.text.length >= 8);
}

/**
 * Extract decisions from an ADF document.
 * - Native decision items (Confluence/Jira "Decision" element) are the strongest signal.
 * - Everything else falls back to phrase heuristics over the flattened text.
 * Returns de-duplicated [{ text, rationale, source: 'decision-item' | 'phrase', localId? }].
 */
export function extractDecisions(adf) {
  const decisions = [];
  const nonDecisionText = [];

  (function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(walk);
    if (node.type === 'decisionItem') {
      const state = node.attrs?.state;
      const raw = adfToText(node.content || []).trim();
      if (raw && (!state || state === 'DECIDED')) {
        decisions.push({ ...splitRationale(raw), source: 'decision-item', localId: node.attrs?.localId });
      }
      return;
    }
    if (node.type === 'text' || node.type === 'hardBreak') return;
    if (BLOCK_TYPES.has(node.type) && !(node.content || []).some((c) => BLOCK_TYPES.has(c.type))) {
      nonDecisionText.push(adfToText(node));
      return;
    }
    walk(node.content || []);
  })(adf);

  decisions.push(...extractDecisionsFromText(nonDecisionText.join('')));
  return dedupe(decisions);
}

function dedupe(list) {
  const seen = new Set();
  return list.filter((d) => {
    const k = d.text.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
