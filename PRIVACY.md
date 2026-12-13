# Context Keeper — Privacy Policy

_Last updated: 13 December 2026_

Context Keeper is a Forge app for Jira and Confluence. It runs entirely on Atlassian's Forge platform ("Runs on Atlassian"). It does not send data to any server outside Atlassian.

## What the app reads
- Jira issues and comments: summary, description, comment text, assignee, reporter, priority, status and due date.
- Confluence pages: title and body, plus the author.
- Basic user profile data (account ID and display name) for the people who wrote those issues, comments and pages.

The app only reads content that the app has permission to read on your site.

## What the app stores
In Forge storage on Atlassian's infrastructure, for your site only, the app stores a **decision ledger**. Each entry holds:
- the decision text and its stated reason
- where it was found (the issue key or page ID, the title and a link)
- the account ID and display name of the person who wrote it
- when it was recorded

The app does not store whole issues or pages, email addresses, or any other personal data.

## What the app does not do
- It does not send data to third parties or to external AI models.
- It does not track users or collect analytics.
- It does not sell or share data.

## Retention and deletion
Ledger entries are replaced whenever their source issue or page is re-scanned, and deleted when the decision text is removed from the source. Uninstalling the app deletes all data the app stored for your site, in line with Forge's storage lifecycle.

## Contact
Questions about this policy: see the support contact listed on the app's installation page.
