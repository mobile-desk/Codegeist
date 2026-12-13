// Teamwork Graph integration.
//
// TODO(verify): the GraphQL query below is a placeholder. Confirm the Teamwork Graph
// schema (object types and relationship names for "user contributes to goal/project")
// against developer.atlassian.com before the demo, then replace GOALS_FOR_USER.
// Every caller treats an empty result as "no graph data", so the app works without it.
import api from '@forge/api';

const GOALS_FOR_USER = `
  query ContextKeeperGoalsForUser($accountId: ID!) {
    __typename
  }
`;

/** @returns {Promise<Array<{name:string, url?:string}>>} */
export async function goalsForUser(accountId) {
  try {
    const res = await api.asUser().requestGraph(GOALS_FOR_USER, { accountId });
    if (!res.ok) return [];
    const body = await res.json();
    const nodes = body?.data?.goals?.nodes || [];
    return nodes.map((n) => ({ name: n.name, url: n.url }));
  } catch {
    return [];
  }
}
