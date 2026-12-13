// Pure retrieval + conflict scoring between new work and recorded decisions.
// Deterministic on purpose: it shortlists candidates cheaply, and the Rovo agent does the
// nuanced reasoning over the shortlist. No Forge imports, so it is unit-testable.

const STOPWORDS = new Set(`a about above after again against all also am an and any are as at be because been
before being below between both but by can could did do does doing down during each few for from further had
has have having he her here hers him his how i if in into is it its itself just let me more most my no nor not
now of off on once only or other our ours out over own same she should so some such than that the their them
then there these they this those through to too under until up very was we were what when where which while who
whom why will with would you your yours decided decide decision agreed agree chose chosen choose team use using
used going go will shall need needs new make made want wants should must`.split(/\s+/));

/** Very light stemmer — enough to line up "deploys"/"deploy"/"deploying". */
function stem(w) {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ied')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('es') && !w.endsWith('ses')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/[\s/]+/)
    .map((w) => w.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
    .map(stem);
}

export function termSet(text) {
  return new Set(tokenize(text));
}

// Phrases in new work that suggest it is changing course rather than following a decision.
const CHANGE_CUES = [
  /\binstead of\b/i, /\breplac(?:e|ing|ement)\b/i, /\bmigrat(?:e|ing|ion)\b/i,
  /\bswitch(?:ing)?\b/i, /\bmov(?:e|ing)\b.{0,40}\b(?:away from|off)\b/i, /\bfrom\b.{1,40}\bto\b/i,
  /\brevert(?:ing)?\b/i,
  /\bdeprecat(?:e|ing)\b/i, /\bstop\s+(?:using|doing)\b/i, /\bdrop(?:ping)?\s+(?:support|the)\b/i,
  /\bno longer\b/i, /\brather than\b/i, /\bremov(?:e|ing)\b/i, /\bditch(?:ing)?\b/i,
  /\breconsider\b/i, /\brevisit\b/i, /\bchange\s+(?:our|the)\s+approach\b/i, /\bdon'?t\b/i,
];

/**
 * Score how strongly `text` relates to each decision and whether it may contradict it.
 * @param {string} text  New work: issue summary + description, or a page body.
 * @param {Array<{id:string,text:string,rationale?:string}>} decisions
 * @param {{limit?:number, minScore?:number, excludeSourceId?:string}} opts
 * @returns {Array<decision & {score:number, overlap:string[], stance:'possible-conflict'|'related'}>}
 */
export function rankDecisions(text, decisions, { limit = 5, minScore = 0.18, excludeSourceId } = {}) {
  const workTerms = termSet(text);
  if (workTerms.size === 0) return [];
  const changeCue = CHANGE_CUES.some((re) => re.test(text || ''));

  const scored = [];
  for (const d of decisions) {
    if (excludeSourceId && d.sourceId === excludeSourceId) continue;
    const decTerms = termSet(`${d.text} ${d.rationale || ''}`);
    if (decTerms.size === 0) continue;
    const overlap = [...decTerms].filter((t) => workTerms.has(t));
    if (overlap.length === 0) continue;
    // Overlap coefficient against the (usually short) decision, damped for 1-word hits.
    const coverage = overlap.length / Math.min(decTerms.size, workTerms.size);
    const score = coverage * (overlap.length === 1 ? 0.6 : 1);
    if (score < minScore) continue;
    const stance = changeCue && overlap.length >= 2 ? 'possible-conflict' : 'related';
    scored.push({ ...d, score: Math.round(score * 100) / 100, overlap, stance });
  }

  return scored
    .sort((a, b) => (a.stance === b.stance ? b.score - a.score : a.stance === 'possible-conflict' ? -1 : 1))
    .slice(0, limit);
}

/** Plain keyword search over the ledger, for "what did we decide about X?". */
export function searchDecisions(query, decisions, { limit = 8 } = {}) {
  const q = termSet(query);
  if (q.size === 0) return [];
  return decisions
    .map((d) => {
      const terms = termSet(`${d.text} ${d.rationale || ''} ${d.sourceTitle || ''}`);
      const hits = [...q].filter((t) => terms.has(t)).length;
      return { ...d, score: hits / q.size };
    })
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score || String(b.decidedAt).localeCompare(String(a.decidedAt)))
    .slice(0, limit);
}
