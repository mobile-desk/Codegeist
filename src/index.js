import Resolver from '@forge/resolver';
import { adfToText } from './lib/adf.js';
import { rankDecisions, searchDecisions } from './lib/match.js';
import { listDecisions } from './lib/ledger.js';
import { backfill, ingestIssue, ingestPage } from './lib/ingest.js';
import { buildHandover } from './lib/handover.js';
import { packToMarkdown } from './lib/handover-core.js';
import { getIssue, getPage } from './lib/atlassian.js';

// ------------------------------------------------------------------ shared logic

async function checkIssue(idOrKey) {
  const [issue, recordedHere] = await Promise.all([getIssue(idOrKey), ingestIssue(idOrKey)]);
  const text = `${issue.fields.summary}\n${adfToText(issue.fields.description)}`;
  const matches = rankDecisions(text, await listDecisions(), { excludeSourceId: String(issue.id) });
  return { subject: `${issue.key}: ${issue.fields.summary}`, matches, recordedHere };
}

async function checkPage(pageId) {
  const [page, recordedHere] = await Promise.all([getPage(pageId), ingestPage(pageId)]);
  const text = `${page.title}\n${adfToText(page.adf)}`;
  const matches = rankDecisions(text, await listDecisions(), { excludeSourceId: String(page.id) });
  return { subject: page.title, matches, recordedHere };
}

const slim = (d) => ({
  decision: d.text,
  rationale: d.rationale,
  owner: d.ownerName,
  decidedAt: d.decidedAt,
  source: d.sourceTitle,
  url: d.url,
  ...(d.stance ? { stance: d.stance, sharedTerms: d.overlap } : {}),
});

// Rovo passes action inputs on the payload; tolerate both flat and nested shapes.
const input = (payload, name) => payload?.[name] ?? payload?.inputs?.[name];

// --------------------------------------------------------------------- resolver

const resolver = new Resolver();

resolver.define('getIssueContext', async ({ context }) => checkIssue(context.extension.issue.id));

resolver.define('getPageContext', async ({ context }) => checkPage(context.extension.content.id));

resolver.define('listDecisions', async () => listDecisions());

resolver.define('scanWorkspace', async () => backfill());

resolver.define('buildHandover', async ({ payload }) => buildHandover(payload.accountId));

export const handler = resolver.getDefinitions();

// ------------------------------------------------------------------ Rovo actions

export async function findDecisionsAction(payload) {
  const topic = input(payload, 'topic');
  const results = searchDecisions(topic, await listDecisions());
  if (!results.length) {
    return { found: 0, message: `No recorded decisions match "${topic}".` };
  }
  return { found: results.length, decisions: results.map(slim) };
}

export async function checkDecisionsAction(payload) {
  const issueKey = input(payload, 'issueKey');
  const text = input(payload, 'text');
  if (!issueKey && !text) return { error: 'Provide a Jira issue key or a description of the proposed work.' };

  const result = issueKey
    ? await checkIssue(issueKey)
    : { subject: 'Proposal', matches: rankDecisions(text, await listDecisions()), recordedHere: [] };

  return {
    subject: result.subject,
    possibleConflicts: result.matches.filter((m) => m.stance === 'possible-conflict').map(slim),
    related: result.matches.filter((m) => m.stance === 'related').map(slim),
  };
}

export async function buildHandoverAction(payload) {
  try {
    const pack = await buildHandover(input(payload, 'person'));
    return packToMarkdown(pack);
  } catch (e) {
    return `Could not build a handover pack: ${e.message}`;
  }
}

// ---------------------------------------------------------------------- triggers

export async function onJiraEvent(event) {
  const id = event?.issue?.id;
  if (id) await ingestIssue(id);
}

export async function onConfluenceEvent(event) {
  const id = event?.content?.id;
  if (id) await ingestPage(id);
}
