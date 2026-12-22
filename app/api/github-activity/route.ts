import { NextResponse } from "next/server";

/**
 * Real GitHub activity for nihalxofficial — no token needed, no fake data.
 * - Contribution heatmap: parsed from GitHub's public contributions calendar
 *   (github.com/users/<user>/contributions), the same data as the profile graph.
 * - Recent commits: GitHub public Events API (PushEvents).
 * Cached for 1 hour via fetch revalidate + CDN headers.
 */
const USER = "nihalxofficial";
// Must NOT be statically prerendered: build-time fetch to github.com can be
// blocked from build machines, which fails the whole deployment. Runtime
// fetch + CDN cache headers below give the same 1h caching.
export const dynamic = "force-dynamic";

type Day = { date: string; level: number; count: number };
type Commit = { repo: string; message: string; sha: string; date: string; url: string };

async function contributions(): Promise<{ days: Day[]; total: number }> {
  const res = await fetch(`https://github.com/users/${USER}/contributions`, {
    headers: { "User-Agent": "nihalxofficial-portfolio" },
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error(`contributions ${res.status}`);
  const html = await res.text();

  // counts live in tooltips: for="contribution-day-component-R-C">N contribution(s) on ...
  const counts = new Map<string, number>();
  for (const m of html.matchAll(/for="(contribution-day-component-[\d-]+)"[^>]*>([^<]+)</g)) {
    const n = m[2].match(/^([\d,]+) contribution/);
    counts.set(m[1], n ? Number(n[1].replace(/,/g, "")) : 0);
  }
  const days: Day[] = [];
  for (const m of html.matchAll(
    /data-date="([\d-]+)" id="(contribution-day-component-[\d-]+)" data-level="(\d)"/g,
  )) {
    days.push({ date: m[1], level: Number(m[3]), count: counts.get(m[2]) ?? 0 });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  return { days, total: days.reduce((s, d) => s + d.count, 0) };
}

async function recentCommits(): Promise<Commit[]> {
  const res = await fetch(
    `https://api.github.com/users/${USER}/events/public?per_page=100`,
    {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "nihalxofficial-portfolio" },
      next: { revalidate: 3600 },
    },
  );
  if (!res.ok) return [];
  const events = (await res.json()) as Array<{
    type: string;
    created_at: string;
    repo?: { name: string };
    payload?: { commits?: Array<{ sha: string; message: string }> };
  }>;
  const out: Commit[] = [];
  const seen = new Set<string>();
  for (const e of events) {
    if (e.type !== "PushEvent" || !e.repo) continue;
    for (const c of [...(e.payload?.commits ?? [])].reverse()) {
      if (seen.has(c.sha)) continue;
      seen.add(c.sha);
      out.push({
        repo: e.repo.name.replace(`${USER}/`, ""),
        message: c.message.split("\n")[0],
        sha: c.sha.slice(0, 7),
        date: e.created_at,
        url: `https://github.com/${e.repo.name}/commit/${c.sha}`,
      });
      if (out.length >= 8) return out;
    }
  }
  return out;
}

export async function GET() {
  try {
    const [{ days, total }, commits] = await Promise.all([contributions(), recentCommits()]);
    if (!days.length) throw new Error("no contribution days parsed");
    return NextResponse.json(
      { user: USER, total, days, commits, profile: `https://github.com/${USER}` },
      { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
    );
  } catch {
    return NextResponse.json({ error: "github activity unavailable" }, { status: 502 });
  }
}
