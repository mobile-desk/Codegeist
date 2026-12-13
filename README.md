# Context Keeper

**Your org forgets why it did things — and forgets most when people leave.**

Context Keeper is a Forge app for Jira and Confluence that keeps a living ledger of team
decisions, warns when new work contradicts one, and builds handover packs when someone
goes on leave, changes role or leaves.

Built for [Codegeist 2026](https://codegeist2026.devpost.com/) — *Apps for Business Teams*.

## What it does

| Surface | What you get |
|---|---|
| **Decision Guard** (Jira issue panel, Confluence byline) | Shows earlier decisions this issue or page may contradict, with who decided, when, why, and a link to the source. |
| **Decision ledger** (Jira global page) | Every decision captured from Confluence *Decision* elements, plus "Decision: …" / "we decided to …" phrasing in pages, issues and comments. Kept fresh by triggers. |
| **Handover** (Jira global page) | Pick a person → their open work, what needs attention now (overdue, due soon, high priority, *only they know it*), a suggested new owner per item, decisions they made, pages they wrote, and who to talk to. |
| **Rovo agent "Context Keeper"** | "Why did we pick Postgres?", "Does PROJ-123 contradict anything we decided?", "Build a handover pack for Ana." |
| **Reusable Rovo actions** | `find-decisions`, `check-against-decisions`, `build-handover` — any other Rovo agent on the site can call them. |

## How it works

```
Confluence page / Jira issue / comment
        │  (avi: triggers, or "Scan" backfill)
        ▼
  extractDecisions (ADF decision items + phrasing heuristics)   src/lib/adf.js
        ▼
  Decision ledger in Forge KVS                                   src/lib/ledger.js
        ▼
  rankDecisions: term overlap + change-of-course cues            src/lib/match.js
        ▼
  Issue panel / byline / Rovo actions ──► Rovo agent reasons over the shortlist

  Handover: Jira JQL + Confluence CQL + ledger + Teamwork Graph   src/lib/handover*.js, src/lib/twg.js
```

Retrieval is deterministic and cheap. The Rovo agent does the nuanced judgement on the
shortlist, so no Forge LLM credits are needed.

## Setup

1. Create a free developer site with Jira and Confluence: https://go.atlassian.com/cloud-dev.
   Turn on Rovo for the site in admin.atlassian.com.
2. Create an API token at https://id.atlassian.com/manage/api-tokens.
3. Install and log in:
   ```bash
   npm install
   npx forge login
   ```
4. Register the app. This replaces the placeholder `app.id` in `manifest.yml`:
   ```bash
   npx forge register
   ```
5. Deploy and install on your site:
   ```bash
   npx forge deploy
   npx forge install --product jira --site <your-site>.atlassian.net
   npx forge install --product confluence --site <your-site>.atlassian.net
   ```
6. In Jira, open **Apps → Context Keeper → Decision ledger** and click **Scan recent pages and issues**.

Run the unit tests with `npm test`.

## Codegeist checklist

- [ ] Category: Apps for Business Teams
- [ ] Bonus: Rovo agent (`rovo:agent` + 3 reusable `action` modules). These are optional at runtime: on a site without Rovo they stay dormant, and every other feature works.
- [ ] Bonus: Teamwork Graph. `src/lib/twg.js` is a placeholder query and must be wired to the real TWG API.
- [ ] Bonus: Marketplace. Submit for listing by about 18 Dec so a review ticket exists before the deadline.
- [ ] Installation link via `forge` distribution / *Start sharing your app*
- [ ] Demo video under 5 minutes, public on YouTube
- [ ] Devpost submission before **22 Dec 2026, 21:00 GMT+1**

## Demo script (≈4 min)

1. **Problem (30s):** A new PM opens "Migrate billing to DynamoDB". Nobody remembers that the
   team decided on Postgres six months ago, or why.
2. **Decision Guard (60s):** The issue panel flags the conflict with the original decision,
   its owner, the rationale and a link to the architecture page.
3. **Rovo (60s):** Ask the agent "Why did we choose Postgres for billing?" It answers with
   a cited source. Then "Does this proposal contradict anything?" with a pasted plan.
4. **Handover (60s):** Ana is going on parental leave. One click shows three overdue items,
   two that only she knows about, suggested owners, and her decisions.
5. **Close (30s):** Reusable actions, no LLM credits needed, works the moment it is installed.
