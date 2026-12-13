// Pure logic for handover packs: who should pick up each item, what needs attention now.
// No Forge imports, so it is unit-testable.

const DAY = 24 * 60 * 60 * 1000;
const HIGH_PRIORITIES = new Set(['highest', 'high', 'blocker', 'critical']);

/** People who have worked on an issue with the person, ranked by involvement. */
export function collaboratorsFor(issue, personId) {
  const f = issue.fields || {};
  const tally = new Map();
  const add = (user, weight) => {
    if (!user?.accountId || user.accountId === personId || user.accountType === 'app') return;
    const prev = tally.get(user.accountId) || { accountId: user.accountId, name: user.displayName, weight: 0 };
    prev.weight += weight;
    tally.set(user.accountId, prev);
  };
  add(f.reporter, 2);
  for (const c of f.comment?.comments || []) add(c.author, 1);
  return [...tally.values()].sort((a, b) => b.weight - a.weight);
}

export function flagsFor(issue, collaborators, now = Date.now()) {
  const f = issue.fields || {};
  const flags = [];
  if (f.duedate) {
    const due = Date.parse(f.duedate);
    if (due < now) flags.push('overdue');
    else if (due - now <= 14 * DAY) flags.push('due-soon');
  }
  if (HIGH_PRIORITIES.has(String(f.priority?.name || '').toLowerCase())) flags.push('high-priority');
  if (collaborators.length === 0) flags.push('only-they-know');
  return flags;
}

const FLAG_WEIGHT = { overdue: 4, 'due-soon': 3, 'high-priority': 2, 'only-they-know': 1 };

/**
 * @param {object} args
 * @param {{accountId:string, displayName:string}} args.person
 * @param {Array} args.issues       Jira issues assigned to the person (with reporter + comment fields)
 * @param {Array} args.pages        [{id,title,url,lastModified}]
 * @param {Array} args.decisions    Ledger decisions owned by the person
 * @param {Array} [args.goals]      Optional goals/projects from Teamwork Graph
 * @param {string} args.siteUrl
 */
export function buildPack({ person, issues, pages, decisions, goals = [], siteUrl = '', now = Date.now() }) {
  const openWork = issues.map((issue) => {
    const f = issue.fields || {};
    const collaborators = collaboratorsFor(issue, person.accountId);
    return {
      key: issue.key,
      summary: f.summary,
      status: f.status?.name,
      priority: f.priority?.name,
      due: f.duedate || null,
      url: `${siteUrl}/browse/${issue.key}`,
      suggestedOwner: collaborators[0] || null,
      collaborators: collaborators.slice(0, 3),
      flags: flagsFor(issue, collaborators, now),
    };
  });

  const needsAttention = openWork
    .filter((w) => w.flags.length > 0)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 8);

  const people = new Map();
  for (const w of openWork) {
    for (const c of w.collaborators) {
      const p = people.get(c.accountId) || { accountId: c.accountId, name: c.name, sharedItems: 0 };
      p.sharedItems += 1;
      people.set(c.accountId, p);
    }
  }
  const whoToTalkTo = [...people.values()].sort((a, b) => b.sharedItems - a.sharedItems).slice(0, 5);

  const orphaned = openWork.filter((w) => w.flags.includes('only-they-know')).length;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const summary = [
    `${person.displayName} has ${plural(openWork.length, 'open issue')},`,
    `${plural(decisions.length, 'recorded decision')}`,
    `and ${plural(pages.length, 'recent page')}.`,
    needsAttention.length ? `${needsAttention.length} item(s) need attention before handover.` : 'Nothing is urgent.',
    orphaned ? `${orphaned} item(s) have no other collaborator — only ${person.displayName} knows them.` : '',
  ].filter(Boolean).join(' ');

  return { person, summary, needsAttention, openWork, decisions, pages, goals, whoToTalkTo, generatedAt: new Date(now).toISOString() };
}

function score(w) {
  return w.flags.reduce((n, f) => n + (FLAG_WEIGHT[f] || 0), 0);
}

const FLAG_LABEL = { overdue: 'overdue', 'due-soon': 'due soon', 'high-priority': 'high priority', 'only-they-know': 'no other collaborator' };

/** Markdown rendering for the Rovo agent. */
export function packToMarkdown(pack) {
  const lines = [`# Handover: ${pack.person.displayName}`, '', pack.summary, ''];
  if (pack.needsAttention.length) {
    lines.push('## Needs attention now');
    for (const w of pack.needsAttention) {
      lines.push(`- [${w.key}](${w.url}) ${w.summary} — ${w.flags.map((f) => FLAG_LABEL[f]).join(', ')}`
        + (w.suggestedOwner ? `; suggested owner: ${w.suggestedOwner.name}` : '; no obvious successor'));
    }
    lines.push('');
  }
  lines.push('## Open work');
  if (!pack.openWork.length) lines.push('- None');
  for (const w of pack.openWork) {
    lines.push(`- [${w.key}](${w.url}) ${w.summary} (${w.status})`
      + (w.suggestedOwner ? ` → ${w.suggestedOwner.name}` : ''));
  }
  lines.push('', '## Decisions they made');
  if (!pack.decisions.length) lines.push('- None recorded');
  for (const d of pack.decisions) {
    lines.push(`- ${d.text}${d.rationale ? ` (${d.rationale})` : ''} — [${d.sourceTitle}](${d.url})`);
  }
  if (pack.goals.length) {
    lines.push('', '## Goals and projects they contribute to');
    for (const g of pack.goals) lines.push(`- ${g.url ? `[${g.name}](${g.url})` : g.name}`);
  }
  lines.push('', '## Pages they wrote');
  if (!pack.pages.length) lines.push('- None');
  for (const p of pack.pages) lines.push(`- [${p.title}](${p.url})`);
  lines.push('', '## Who to talk to');
  if (!pack.whoToTalkTo.length) lines.push('- No regular collaborators found');
  for (const p of pack.whoToTalkTo) lines.push(`- ${p.name} — worked with them on ${p.sharedItems} open item(s)`);
  return lines.join('\n');
}
