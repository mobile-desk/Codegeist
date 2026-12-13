# Context Keeper — Setup and testing guide for judges

Setup takes about 5 minutes. You only need a Jira + Confluence Cloud site where you are an admin. Nothing to configure, and no external accounts or API keys.

## 1. Install
1. Open the installation link from the Devpost submission.
2. Choose your site and install it for **Jira**, then use the link again for **Confluence**. The app needs both.
3. Approve the requested permissions.

## 2. Add some decisions (skip if your site already has some)
Create a Confluence page, for example "Billing Service Architecture", and add decisions in either form:
- **Confluence Decision element:** type `/decision`, or type `<>` followed by a space, then write e.g. `Use a relational database for the billing service because we need ACID transactions across invoices and refunds`
- **Plain text:** `Decision: release billing changes every Tuesday so that Finance can reconcile on Wednesday`

Then create a Jira issue that contradicts one of them, for example:
- Summary: `Migrate billing service from the relational database to a key-value store`
- Description: `Switch the invoices and refunds tables over to a key-value store.`

## 3. Fill the ledger
In Jira, open **Apps → Context Keeper → Decision ledger** and click **Scan recent pages and issues**. The decisions appear with owner, reason and source link.

After this first scan, new and edited pages, issues and comments are picked up automatically.

## 4. See Decision Guard
- Open the contradicting Jira issue and click the **apps icon** (hexagon) under the summary, then **Decision Guard**. A warning shows which earlier decision it may contradict, who made it, why, and where it was recorded.
- Open a Confluence page and click **Decision Guard** under the title to check that page.

## 5. Build a handover pack
In **Apps → Context Keeper → Handover**, pick a person and click **Build handover pack**. You get:
- their open issues, with overdue, due-soon, high-priority and **only-they-know** flags
- a suggested new owner for each item, based on who reported or commented on it
- the decisions they made, pages they wrote, and who to talk to

Tip: suggested owners appear when other users have reported or commented on the person's issues.

## 6. Rovo agent (if Rovo is enabled on your site)
Open Rovo Chat and pick the **Context Keeper** agent. Try:
- "What have we decided about the billing database?"
- "Does BILL-1 contradict any earlier decision?" (use your issue key)
- "Build a handover pack for <name>"

The three actions (`find-decisions`, `check-against-decisions`, `build-handover`) can also be added to other Rovo agents.

## Notes
- No Forge LLM or external AI is used; matching runs inside the app. Rovo is optional.
- All data stays in Forge storage on your site. See [PRIVACY.md](PRIVACY.md).
