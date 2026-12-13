// The decision ledger, stored in Forge Key-Value Storage.
// Key layout: dec:<sourceType>:<sourceId>:<hash>  ->  decision record
import { kvs, WhereConditions } from '@forge/kvs';

const PREFIX = 'dec:';

/** Stable short hash so re-ingesting the same text keeps the same id. */
export function hashText(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

function sourcePrefix(sourceType, sourceId) {
  return `${PREFIX}${sourceType}:${sourceId}:`;
}

/**
 * @typedef {object} Decision
 * @property {string} id
 * @property {string} text
 * @property {string|null} rationale
 * @property {'decision-item'|'phrase'} detectedBy
 * @property {'confluence-page'|'jira-issue'} sourceType
 * @property {string} sourceId
 * @property {string} sourceKey      Jira key or Confluence page id
 * @property {string} sourceTitle
 * @property {string} url
 * @property {string|null} ownerAccountId
 * @property {string|null} ownerName
 * @property {string} decidedAt      ISO timestamp
 */

async function listByPrefix(prefix) {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
    if (cursor) q = q.cursor(cursor);
    // eslint-disable-next-line no-await-in-loop
    const page = await q.getMany();
    out.push(...page.results);
    cursor = page.nextCursor;
  } while (cursor);
  return out;
}

/** Replace all decisions recorded for one source (a page or an issue). */
export async function replaceDecisionsForSource(source, decisions) {
  const prefix = sourcePrefix(source.sourceType, source.sourceId);
  const existing = await listByPrefix(prefix);
  const nextKeys = new Set();
  const records = decisions.map((d) => {
    const id = `${prefix}${hashText(d.text.toLowerCase())}`;
    nextKeys.add(id);
    const previous = existing.find((e) => e.key === id)?.value;
    return {
      id,
      text: d.text,
      rationale: d.rationale || null,
      detectedBy: d.source,
      ...source,
      ownerAccountId: d.ownerAccountId || source.ownerAccountId || null,
      ownerName: d.ownerName || source.ownerName || null,
      // Keep the first time we saw it: that is when it was decided.
      decidedAt: previous?.decidedAt || d.decidedAt || source.decidedAt || new Date().toISOString(),
    };
  });

  await Promise.all([
    ...records.map((r) => kvs.set(r.id, r)),
    ...existing.filter((e) => !nextKeys.has(e.key)).map((e) => kvs.delete(e.key)),
  ]);
  return records;
}

/** @returns {Promise<Decision[]>} */
export async function listDecisions() {
  const rows = await listByPrefix(PREFIX);
  return rows.map((r) => r.value).sort((a, b) => String(b.decidedAt).localeCompare(String(a.decidedAt)));
}

export async function listDecisionsForSource(sourceType, sourceId) {
  const rows = await listByPrefix(sourcePrefix(sourceType, sourceId));
  return rows.map((r) => r.value);
}

export async function listDecisionsByOwner(accountId) {
  return (await listDecisions()).filter((d) => d.ownerAccountId === accountId);
}
