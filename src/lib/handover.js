// Gather everything a person owns and assemble the handover pack.
import { buildPack } from './handover-core.js';
import { listDecisionsByOwner } from './ledger.js';
import { baseFromSelf, findUsers, getUser, searchIssues, searchPages } from './atlassian.js';
import { goalsForUser } from './twg.js';

const ACCOUNT_ID = /^[0-9a-f]{24}$|^\d+:[0-9a-f-]{36}$/i;

/** Resolve "Jane Doe", "jane@acme.com" or an account id to a Jira user. */
export async function resolvePerson(input) {
  const q = String(input || '').trim();
  if (!q) throw new Error('Tell me whose work to hand over (a name or email).');
  if (ACCOUNT_ID.test(q)) return getUser(q);
  const users = (await findUsers(q)).filter((u) => u.accountType === 'atlassian' && u.active !== false);
  if (!users.length) throw new Error(`No active user matches "${q}".`);
  return users[0];
}

export async function buildHandover(personInput) {
  const person = typeof personInput === 'object' ? personInput : await resolvePerson(personInput);
  const id = person.accountId;

  const [issues, pages, decisions, goals] = await Promise.all([
    searchIssues(`assignee = "${id}" AND statusCategory != Done ORDER BY priority DESC, updated DESC`, {
      maxResults: 30,
      fields: 'summary,status,priority,duedate,reporter,comment,updated',
    }),
    searchPages(`creator = "${id}" AND type = page ORDER BY lastmodified DESC`, { limit: 15 }).catch(() => []),
    listDecisionsByOwner(id),
    goalsForUser(id),
  ]);

  const siteUrl = baseFromSelf(issues[0]?.self || person.self || '');
  return buildPack({
    person: { accountId: id, displayName: person.displayName },
    issues,
    // Built-in space templates are created by the site owner but aren't real work.
    pages: pages.filter((p) => !/^Template - /.test(p.title)),
    decisions,
    goals,
    siteUrl,
  });
}
