// Thin wrappers over the Jira and Confluence REST APIs.
import api, { route } from '@forge/api';

async function json(res, what) {
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${what} failed: ${res.status} ${body.slice(0, 200)}`);
  }
  return res.json();
}

/** "https://site.atlassian.net/rest/api/3/issue/10001" -> "https://site.atlassian.net" */
export function baseFromSelf(self) {
  try {
    return new URL(self).origin;
  } catch {
    return '';
  }
}

// ----------------------------------------------------------------------------- Jira

const ISSUE_FIELDS = 'summary,description,assignee,reporter,created,updated,status,priority,duedate,comment';

export async function getIssue(idOrKey) {
  const res = await api.asApp().requestJira(route`/rest/api/3/issue/${idOrKey}?fields=${ISSUE_FIELDS}`);
  return json(res, `Get issue ${idOrKey}`);
}

export async function searchIssues(jql, { maxResults = 50, fields = ISSUE_FIELDS } = {}) {
  const res = await api.asApp().requestJira(
    route`/rest/api/3/search/jql?jql=${jql}&maxResults=${maxResults}&fields=${fields}`,
  );
  const data = await json(res, 'Search issues');
  return data.issues || [];
}

export async function findUsers(query) {
  const res = await api.asApp().requestJira(route`/rest/api/3/user/search?query=${query}&maxResults=5`);
  return json(res, 'Find user');
}

export async function getUser(accountId) {
  const res = await api.asApp().requestJira(route`/rest/api/3/user?accountId=${accountId}`);
  return json(res, 'Get user');
}

// ----------------------------------------------------------------------- Confluence

export async function getPage(pageId) {
  const res = await api
    .asApp()
    .requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format`);
  const page = await json(res, `Get page ${pageId}`);
  let adf = null;
  try {
    adf = JSON.parse(page.body?.atlas_doc_format?.value || 'null');
  } catch {
    adf = null;
  }
  return { ...page, adf };
}

/** CQL search; returns [{ id, title, url, lastModified }]. */
export async function searchPages(cql, { limit = 25 } = {}) {
  const res = await api.asApp().requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=${limit}`);
  const data = await json(res, 'Search pages');
  const base = data._links?.base || '';
  return (data.results || [])
    .filter((r) => r.content?.id)
    .map((r) => ({
      id: r.content.id,
      title: r.content.title || r.title,
      url: `${base}${r.content._links?.webui || r.url || ''}`,
      lastModified: r.lastModified || r.friendlyLastModified || null,
    }));
}

let confluenceBase;
/** Site base URL for Confluence links, e.g. "https://site.atlassian.net/wiki". Cached per invocation. */
export async function getConfluenceBase() {
  if (confluenceBase !== undefined) return confluenceBase;
  const res = await api.asApp().requestConfluence(route`/wiki/rest/api/space?limit=1`);
  confluenceBase = res.ok ? (await res.json())._links?.base || '' : '';
  return confluenceBase;
}

export async function getConfluenceUser(accountId) {
  const res = await api.asApp().requestConfluence(route`/wiki/rest/api/user?accountId=${accountId}`);
  return json(res, 'Get Confluence user');
}
