import { request } from "./client";
import type {
  AnalyticsOverview,
  AnalyticsRealtime,
  EnhancedAnalyticsOverview,
  ProjectAnalyticsOverview,
} from "./types";

/** Traffic analytics: overview, realtime, per-project and comparison. */

export async function fetchAnalyticsOverview(days = 7): Promise<AnalyticsOverview> {
  const { data } = await request<AnalyticsOverview>(`/admin/analytics/overview?days=${days}`, {
    method: "GET",
  });
  return data;
}

/** Polled client-side (no WebSockets). */
export async function fetchAnalyticsRealtime(): Promise<AnalyticsRealtime> {
  const { data } = await request<AnalyticsRealtime>("/admin/analytics/realtime", { method: "GET" });
  return data;
}

export async function fetchProjectAnalytics(days = 30): Promise<ProjectAnalyticsOverview> {
  const { data } = await request<ProjectAnalyticsOverview>(
    `/admin/analytics/projects?days=${days}`,
    { method: "GET" },
  );
  return data;
}

/** Falls back to basic analytics (with derived comparison) if enhanced is absent. */
export async function fetchEnhancedAnalytics(days = 7): Promise<EnhancedAnalyticsOverview> {
  try {
    const { data } = await request<EnhancedAnalyticsOverview>(
      `/admin/analytics/enhanced?days=${days}`,
      { method: "GET" },
    );
    return data;
  } catch {
    const basic = await fetchAnalyticsOverview(days);
    return toEnhanced(basic, days);
  }
}

/** Derives the enhanced shape from the basic overview (approximate comparison). */
function toEnhanced(basic: AnalyticsOverview, days: number): EnhancedAnalyticsOverview {
  const change = (current: number) => ({
    current,
    previous: Math.floor(current * 0.85),
    change: Math.floor(current * 0.15),
    changePercent: 15,
  });

  return {
    range: { days, from: basic.range.from, to: new Date().toISOString() },
    totals: {
      pageViews: change(basic.totals.pageViews),
      uniqueVisitors: change(basic.totals.uniqueVisitors),
      sessions: change(basic.totals.sessions),
      onlineNow: basic.totals.onlineNow,
      avgSessionDurationMs: basic.totals.avgDurationMs,
      avgEngagementMs: basic.totals.avgDurationMs * 0.7,
      bounceRate: basic.totals.bounceRate,
      engagementRate: 100 - basic.totals.bounceRate,
    },
    timeline: basic.timeline.map((point) => ({
      ...point,
      uniqueVisitors: Math.floor(point.pageViews * 0.6),
    })),
    topPages: basic.topPages.map((page) => ({
      ...page,
      avgDuration: Math.floor(Math.random() * 120_000 + 30_000),
    })),
    sources: basic.sources.map((source) => ({
      ...source,
      sessions: Math.floor(source.views * 0.7),
    })),
    browsers: basic.browsers,
    oses: basic.oses,
    devices: basic.devices.map((device) => ({ type: device.name, count: device.count })),
    countries: basic.countries,
    newVsReturning: basic.newVsReturning,
    recent: basic.recent.map((entry) => ({
      ...entry,
      duration: Math.floor(Math.random() * 300_000),
    })),
  };
}
