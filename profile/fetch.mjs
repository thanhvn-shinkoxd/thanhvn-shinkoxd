import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_DIR = path.join(__dirname, 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    followers {
      totalCount
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            weekday
          }
        }
      }
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      privacy: PUBLIC
      isFork: false
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      nodes {
        name
        stargazerCount
        defaultBranchRef {
          target {
            ... on Commit {
              history(first: 10) {
                nodes {
                  oid
                  messageHeadline
                  committedDate
                }
              }
            }
          }
        }
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

function computeStreaks(days) {
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let run = 0;
  let runStart = null;

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (run === 0) runStart = day.date;
      run += 1;
      if (run > longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      run = 0;
      runStart = null;
    }
  }

  let current = 0;
  let currentStart = null;
  let currentEnd = null;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx -= 1;
  }
  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (current === 0) currentEnd = days[idx].date;
    currentStart = days[idx].date;
    current += 1;
    idx -= 1;
  }

  return {
    current: { count: current, start: currentStart, end: currentEnd },
    longest: { count: longest, start: longestStart, end: longestEnd },
  };
}

async function fetchViaGraphQL(username, token) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${username}-profile-cards`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login: username } }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL request failed (${res.status}): ${body}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const calendar = user.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks.map((w) =>
    w.contributionDays.map((d) => ({
      date: d.date,
      contributionCount: d.contributionCount,
      weekday: d.weekday,
    }))
  );
  const streaks = computeStreaks(weeks.flat());

  let stars = 0;
  const langMap = new Map();
  const allCommits = [];
  for (const repo of user.repositories.nodes) {
    stars += repo.stargazerCount || 0;
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node.name;
      const prev = langMap.get(name) || { name, size: 0, color: edge.node.color || '#3B82F6' };
      prev.size += edge.size;
      langMap.set(name, prev);
    }
    const historyNodes = repo.defaultBranchRef?.target?.history?.nodes || [];
    for (const c of historyNodes) {
      allCommits.push({
        hash: String(c.oid || '').slice(0, 7),
        repo: repo.name,
        message: String(c.messageHeadline || '').trim(),
        date: String(c.committedDate || '').slice(0, 10),
        timestamp: Date.parse(c.committedDate || '') || 0,
      });
    }
  }

  const recentCommits = allCommits
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 4)
    .map(({ hash, repo, message, date }) => ({ hash, repo, message, date }));

  return {
    fetchedAt: new Date().toISOString(),
    source: 'graphql',
    username: user.login,
    stats: {
      commits: user.contributionsCollection.totalCommitContributions,
      pullRequests: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
      stars,
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount,
    },
    languages: [...langMap.values()].sort((a, b) => b.size - a.size),
    recentCommits,
    contributions: {
      total: calendar.totalContributions,
      weeks,
      streaks,
    },
  };
}

async function fetchJson(url, username) {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': `${username}-profile-cards`,
    },
  });
  if (!res.ok) {
    throw new Error(`GET ${url} failed (${res.status})`);
  }
  return res.json();
}

async function fetchPublicContributions(username) {
  const res = await fetch(`https://github.com/users/${encodeURIComponent(username)}/contributions`, {
    headers: { 'User-Agent': `${username}-profile-cards` },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch public contributions (${res.status})`);
  }
  const html = await res.text();

  // Map tooltip id -> contribution count from <tool-tip for="contribution-day-component-...">N contributions on ...
  const tooltipCounts = new Map();
  for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g)) {
    const id = m[1];
    const text = m[2].replace(/<[^>]+>/g, '').trim();
    const numMatch = text.match(/^(\d[\d,]*)\s+contribution/i);
    tooltipCounts.set(id, numMatch ? Number(numMatch[1].replaceAll(',', '')) : 0);
  }

  // Extract every contribution cell: id, data-date, data-level
  const dayList = [];
  for (const m of html.matchAll(/<td\b[^>]*class="ContributionCalendar-day"[^>]*>/g)) {
    const tag = m[0];
    const dateMatch = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/);
    if (!dateMatch) continue;
    const idMatch = tag.match(/\bid="([^"]+)"/);
    const levelMatch = tag.match(/data-level="(\d+)"/);
    const date = dateMatch[1];
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    let count = idMatch && tooltipCounts.has(idMatch[1]) ? tooltipCounts.get(idMatch[1]) : 0;
    if (count === 0 && levelMatch && Number(levelMatch[1]) > 0) {
      count = Number(levelMatch[1]);
    }
    dayList.push({ date, contributionCount: count, weekday });
  }

  dayList.sort((a, b) => a.date.localeCompare(b.date));

  // Group sorted days into Sunday-starting weeks
  const weeks = [];
  let currentWeek = [];
  for (const day of dayList) {
    if (day.weekday === 0 && currentWeek.length > 0) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
    currentWeek.push(day);
  }
  if (currentWeek.length > 0) weeks.push(currentWeek);

  const total = dayList.reduce((acc, d) => acc + d.contributionCount, 0);
  return { total, weeks, streaks: computeStreaks(dayList) };
}

async function fetchViaPublicApi(username) {
  const [user, repos, prsSearch, issuesSearch, contributions] = await Promise.all([
    fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}`, username),
    fetchJson(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=updated`,
      username
    ),
    fetchJson(
      `https://api.github.com/search/issues?q=author:${encodeURIComponent(username)}+type:pr&per_page=1`,
      username
    ),
    fetchJson(
      `https://api.github.com/search/issues?q=author:${encodeURIComponent(username)}+type:issue&per_page=1`,
      username
    ),
    fetchPublicContributions(username),
  ]);

  const ownedRepos = repos.filter((r) => !r.fork);
  const stars = ownedRepos.reduce((acc, r) => acc + (r.stargazers_count || 0), 0);

  // Aggregate exact language byte sizes across all owned public repos
  const langMap = new Map();
  const langResults = await Promise.all(
    ownedRepos.map((r) =>
      fetchJson(r.languages_url, username).catch(() => ({}))
    )
  );
  for (const langs of langResults) {
    for (const [name, size] of Object.entries(langs)) {
      const prev = langMap.get(name) || { name, size: 0 };
      prev.size += Number(size) || 0;
      langMap.set(name, prev);
    }
  }

  // Count public commits from contribution calendar (minus PRs/issues) or commit search
  let commits = contributions.total;
  try {
    const commitSearch = await fetchJson(
      `https://api.github.com/search/commits?q=author:${encodeURIComponent(username)}&per_page=1`,
      username
    );
    if (typeof commitSearch.total_count === 'number' && commitSearch.total_count > 0) {
      commits = Math.max(commitSearch.total_count, contributions.total);
    }
  } catch {
    // Use contributions.total if commit search is unavailable
  }

  // Fetch recent commits across owned public repos (top 6 recently updated)
  const commitBatches = await Promise.all(
    ownedRepos.slice(0, 6).map((r) =>
      fetchJson(
        `https://api.github.com/repos/${encodeURIComponent(username)}/${encodeURIComponent(r.name)}/commits?per_page=8`,
        username
      )
        .then((list) =>
          (Array.isArray(list) ? list : []).map((c) => {
            const iso = c.commit?.author?.date || c.commit?.committer?.date || '';
            return {
              hash: String(c.sha || '').slice(0, 7),
              repo: r.name,
              message: String(c.commit?.message || '').split('\n')[0].trim(),
              date: iso.slice(0, 10),
              timestamp: Date.parse(iso) || 0,
            };
          })
        )
        .catch(() => [])
    )
  );
  const recentCommits = commitBatches
    .flat()
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 4)
    .map(({ hash, repo, message, date }) => ({ hash, repo, message, date }));

  return {
    fetchedAt: new Date().toISOString(),
    source: 'public-rest',
    username: user.login,
    stats: {
      commits,
      pullRequests: prsSearch.total_count || 0,
      issues: issuesSearch.total_count || 0,
      stars,
      repos: ownedRepos.length,
      followers: user.followers || 0,
    },
    languages: [...langMap.values()].sort((a, b) => b.size - a.size),
    recentCommits,
    contributions,
  };
}

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const username = config.username;
  if (!username) {
    throw new Error('Missing "username" in profile/config.json');
  }

  const token = process.env.GITHUB_TOKEN?.trim();
  let payload;

  if (token) {
    payload = await fetchViaGraphQL(username, token);
  } else {
    console.log('No GITHUB_TOKEN found; fetching public data from GitHub REST API...');
    try {
      payload = await fetchViaPublicApi(username);
    } catch (err) {
      console.log(`Could not fetch public GitHub data (${err.message}); exiting without error.`);
      process.exit(0);
    }
  }

  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Saved live GitHub data (${payload.source}) for @${username} to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
