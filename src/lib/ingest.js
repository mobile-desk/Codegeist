// Turn Jira issues and Confluence pages into decision-ledger entries.
import { extractDecisions } from './adf.js';
import { replaceDecisionsForSource } from './ledger.js';
import {
  baseFromSelf, getIssue, getPage, getConfluenceBase, getConfluenceUser, searchIssues, searchPages,
} from './atlassian.js';

export async function ingestIssue(idOrKey) {
  const issue = await getIssue(idOrKey);
  const f = issue.fields || {};
  const url = `${baseFromSelf(issue.self)}/browse/${issue.key}`;

  const found = extractDecisions(f.description).map((d) => ({
    ...d,
    ownerAccountId: f.reporter?.accountId,
    ownerName: f.reporter?.displayName,
    decidedAt: f.created,
  }));
  for (const c of f.comment?.comments || []) {
    for (const d of extractDecisions(c.body)) {
      found.push({ ...d, ownerAccountId: c.author?.accountId, ownerName: c.author?.displayName, decidedAt: c.created });
    }
  }

  return replaceDecisionsForSource(
    { sourceType: 'jira-issue', sourceId: String(issue.id), sourceKey: issue.key, sourceTitle: `${issue.key}: ${f.summary}`, url },
    found,
  );
}

export async function ingestPage(pageId) {
  const page = await getPage(pageId);
  if (!page.adf) return [];
  const ownerAccountId = page.version?.authorId || page.authorId || null;
  let ownerName = null;
  if (ownerAccountId) {
    ownerName = await getConfluenceUser(ownerAccountId)
      .then((u) => u.displayName || u.publicName)
      .catch(() => null);
  }
  const base = page._links?.base || (await getConfluenceBase());

  return replaceDecisionsForSource(
    {
      sourceType: 'confluence-page',
      sourceId: String(page.id),
      sourceKey: String(page.id),
      sourceTitle: page.title,
      url: `${base}${page._links?.webui || ''}`,
      ownerAccountId,
      ownerName,
      decidedAt: page.version?.createdAt || page.createdAt,
    },
    extractDecisions(page.adf),
  );
}

/** Run async work over items with bounded concurrency. */
async function pool(items, size, fn) {
  const results = [];
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const item = items[i];
      i += 1;
      // eslint-disable-next-line no-await-in-loop
      results.push(await fn(item).catch((e) => ({ error: e.message, item })));
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Backfill: scan recently updated pages and issues. Bounded so it fits inside one
 * resolver invocation (25s). Triggers keep the ledger fresh after that.
 */
export async function backfill({ pages = 30, issues = 30 } = {}) {
  const [pageHits, issueHits] = await Promise.all([
    searchPages('type = page order by lastmodified desc', { limit: pages }).catch(() => []),
    searchIssues('updated >= -90d ORDER BY updated DESC', { maxResults: issues, fields: 'summary' }).catch(() => []),
  ]);
  const pageResults = await pool(pageHits, 5, (p) => ingestPage(p.id));
  const issueResults = await pool(issueHits, 5, (i) => ingestIssue(i.id));
  const count = (rs) => rs.reduce((n, r) => n + (Array.isArray(r) ? r.length : 0), 0);
  const errors = [...pageResults, ...issueResults].filter((r) => r && r.error);
  return {
    scannedPages: pageHits.length,
    scannedIssues: issueHits.length,
    decisionsFound: count(pageResults) + count(issueResults),
    errors: errors.slice(0, 5).map((e) => e.error),
  };
}
