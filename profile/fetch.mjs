// Reads public GitHub data with GITHUB_TOKEN and saves it to profile/data/github.json.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const here = new URL("./", import.meta.url);
const config = JSON.parse(await readFile(new URL("config.json", here), "utf8"));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("GITHUB_TOKEN is not set: skipping fetch (cards will use sample data).");
  process.exit(0);
}

async function graphql(query, variables) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { authorization: `bearer ${token}`, "user-agent": "profile-cards" },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(`GraphQL ${res.status}: ${JSON.stringify(body.errors ?? body)}`);
  return body.data;
}

const REPO_FIELDS = `
  totalCount
  pageInfo { hasNextPage endCursor }
  nodes {
    nameWithOwner
    stargazerCount
    languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
  }`;

async function allRepos(kind, login) {
  const owned = kind === "user" ? ", ownerAffiliations: OWNER" : "";
  const query = `query($login: String!, $after: String) {
    ${kind}(login: $login) {
      repositories(first: 100, after: $after, isFork: false, privacy: PUBLIC${owned}) { ${REPO_FIELDS} }
    }
  }`;
  const repos = [];
  let after = null;
  do {
    const page = (await graphql(query, { login, after }))[kind].repositories;
    repos.push(...page.nodes);
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return repos;
}

const { user } = await graphql(
  `query($login: String!) {
    user(login: $login) {
      followers { totalCount }
      pullRequests { totalCount }
      issues { totalCount }
      contributionsCollection {
        totalCommitContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
    }
  }`,
  { login: config.username },
);

const repos = await allRepos("user", config.username);
for (const org of config.includeOrgs ?? []) repos.push(...(await allRepos("organization", org)));

const languages = {};
for (const repo of repos)
  for (const { size, node } of repo.languages.edges) languages[node.name] = (languages[node.name] ?? 0) + size;

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const calendar = user.contributionsCollection.contributionCalendar;

const data = {
  commits: user.contributionsCollection.totalCommitContributions,
  pullRequests: user.pullRequests.totalCount,
  issues: user.issues.totalCount,
  stars: repos.reduce((sum, r) => sum + r.stargazerCount, 0),
  repos: repos.length,
  followers: user.followers.totalCount,
  languages,
  total: calendar.totalContributions,
  weeks: calendar.weeks.map((w) =>
    w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] })),
  ),
};

await mkdir(new URL("data/", here), { recursive: true });
await writeFile(new URL("data/github.json", here), JSON.stringify(data, null, 1));
console.log(`Saved ${data.repos} repos, ${data.total} contributions.`);
