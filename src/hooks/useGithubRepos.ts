import { useEffect, useState } from "react";

export interface GitHubRepo {
  id: number;
  name: string;
  language: string | null;
  pushed_at: string;
}

interface Cached {
  repos: GitHubRepo[];
  timestamp: number;
}

const DAY = 24 * 60 * 60 * 1000;

function read(key: string): Cached | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

/** Public repos, cached for a day. Yesterday's list is better than none if GitHub says no. */
export function useGithubRepos(username: string) {
  const [repos, setRepos] = useState<GitHubRepo[]>([]);

  useEffect(() => {
    const key = `github_repos_v2_${username}`;
    const cached = read(key);
    if (cached) setRepos(cached.repos);
    if (cached && Date.now() - cached.timestamp < DAY) return;

    const abort = new AbortController();
    (async () => {
      try {
        const res = await fetch(`https://api.github.com/users/${username}/repos?per_page=100`, { signal: abort.signal });
        if (!res.ok) return;
        const all: GitHubRepo[] = await res.json();
        // GitHub sends about 5KB a repo. Keep the four fields that get used.
        const fresh = all.map(({ id, name, language, pushed_at }) => ({ id, name, language, pushed_at }));
        setRepos(fresh);
        localStorage.setItem(key, JSON.stringify({ repos: fresh, timestamp: Date.now() }));
      } catch {
        // Offline, blocked or storage full: the link to GitHub is still there.
      }
    })();
    return () => abort.abort();
  }, [username]);

  return repos;
}
