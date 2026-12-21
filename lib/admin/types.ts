/**
 * Shared types for the authenticated dashboard client.
 *
 * Mirrors the shapes returned by portfolio-server; keep in sync with the
 * corresponding server services/registries.
 */

export type FieldKind =
  | "string"
  | "text"
  | "slug"
  | "url"
  | "asset"
  | "assetList"
  | "list"
  | "boolean"
  | "number"
  | "enum"
  | "categories"
  | "date"
  | "object"
  | "objectList";

export interface FieldDef {
  name: string;
  kind: FieldKind;
  required?: boolean;
  options?: readonly string[];
  children?: readonly FieldDef[];
  max?: number;
}

export interface ContentType {
  key: string;
  label: string;
  singleton: boolean;
  titleField: string;
  fields: FieldDef[];
}

export type EntityRecord = Record<string, unknown> & { _id: string };

export interface FieldError {
  field: string;
  message: string;
}

export interface AdminSession {
  uid: string;
  email: string | null;
  name: string | null;
  role?: string;
  adminCount?: number;
}

export interface AuthStatus {
  uid: string;
  email: string | null;
  name: string | null;
  isAdmin: boolean;
  adminCount: number;
}

export interface ListResult {
  items: EntityRecord[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface Overview {
  counts: {
    projects: number;
    publishedProjects: number;
    featuredProjects: number;
    posts: number;
    publishedPosts: number;
    skills: number;
    messages: number;
    unreadMessages: number;
    media: number;
    mediaBytes: number;
  };
  recentProjects: Array<{ _id: string; title: string; slug: string; updatedAt?: string }>;
  recentMessages: Array<{
    _id: string;
    name: string;
    email: string;
    subject?: string;
    status: string;
    createdAt?: string;
  }>;
  siteName: string | null;
}

export interface MessageReply {
  _id?: string;
  to: string;
  subject: string;
  body: string;
  delivered?: boolean;
  sentAt?: string;
}

export interface ContactMessage {
  _id: string;
  name: string;
  email: string;
  subject?: string;
  message: string;
  status: "unread" | "read" | "replied" | "archived";
  location?: string;
  userAgent?: string;
  emailDelivered?: boolean;
  replies?: MessageReply[];
  createdAt?: string;
  updatedAt?: string;
}

export type MessageSort =
  | "newest"
  | "oldest"
  | "name"
  | "email"
  | "subject"
  | "status"
  | "updated";

export interface MessageListOptions {
  page?: number;
  limit?: number;
  status?: ContactMessage["status"] | "all";
  search?: string;
  sort?: MessageSort;
  dir?: "asc" | "desc";
  delivery?: "delivered" | "failed" | "all";
  from?: string;
  to?: string;
}

export interface MediaAsset {
  _id: string;
  name: string;
  url: string;
  displayUrl?: string;
  thumbnailUrl?: string;
  mimeType?: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  folder?: string;
  createdAt?: string;
}

export interface AnalyticsOverview {
  range: { days: number; from: string };
  totals: {
    pageViews: number;
    sessions: number;
    uniqueVisitors: number;
    onlineNow: number;
    avgDurationMs: number;
    bounceRate: number;
  };
  timeline: Array<{ bucket: string; pageViews: number; sessions: number }>;
  topPages: Array<{ path: string; views: number }>;
  sources: Array<{ source: string; views: number }>;
  browsers: Array<{ name: string; count: number }>;
  oses: Array<{ name: string; count: number }>;
  devices: Array<{ name: string; count: number }>;
  countries: Array<{ country: string; code: string; lat?: number; lng?: number; count: number }>;
  newVsReturning: { newVisitors: number; returningVisitors: number };
  recent: Array<{
    path: string;
    city: string;
    country: string;
    browser: string;
    device: string;
    at: string;
  }>;
}

export interface AnalyticsRealtime {
  onlineNow: number;
  pages: Array<{ path: string; count: number }>;
  countries: Array<{ country: string; code: string; lat?: number; lng?: number; count: number }>;
  events: Array<{
    path: string;
    city: string;
    country: string;
    browser: string;
    device: string;
    at: string;
  }>;
}

export interface ProjectPerformanceMetric {
  slug: string;
  title: string;
  thumbnailUrl: string;
  category: string;
  views: number;
  uniqueVisitors: number;
  clicks: number;
  totalDurationMs: number;
  avgDurationSec: number;
  ctr: number;
}

export interface ProjectAnalyticsOverview {
  range: { days: number; from: string };
  totals: {
    totalProjectViews: number;
    totalProjectClicks: number;
    totalUniqueVisitors: number;
    avgEngagementDurationSec: number;
  };
  mostViewedProject: ProjectPerformanceMetric | null;
  mostEngagedProject: ProjectPerformanceMetric | null;
  projects: ProjectPerformanceMetric[];
  viewsComparison: Array<{ title: string; slug: string; views: number; clicks: number }>;
  /** One row per time bucket; `bucket` plus a `<slug>: views` entry each. */
  timeline: Array<Record<string, string | number>>;
}

export interface EnhancedAnalyticsOverview {
  range: { days: number; from: string; to: string };
  totals: {
    pageViews: { current: number; previous: number; change: number; changePercent: number };
    uniqueVisitors: { current: number; previous: number; change: number; changePercent: number };
    sessions: { current: number; previous: number; change: number; changePercent: number };
    onlineNow: number;
    avgSessionDurationMs: number;
    avgEngagementMs: number;
    bounceRate: number;
    engagementRate: number;
  };
  timeline: Array<{
    bucket: string;
    pageViews: number;
    sessions: number;
    uniqueVisitors: number;
  }>;
  topPages: Array<{ path: string; views: number; avgDuration: number }>;
  sources: Array<{ source: string; views: number; sessions: number }>;
  browsers: Array<{ name: string; version?: string; count: number }>;
  oses: Array<{ name: string; version?: string; count: number }>;
  devices: Array<{ type: string; count: number }>;
  countries: Array<{
    country: string;
    code: string;
    lat?: number;
    lng?: number;
    count: number;
  }>;
  newVsReturning: { newVisitors: number; returningVisitors: number };
  recent: Array<{
    path: string;
    city: string;
    country: string;
    browser: string;
    device: string;
    duration?: number;
    at: string;
  }>;
}

export interface ComponentVisibility {
  _id: string;
  componentKey: string;
  label: string;
  description: string;
  isVisible: boolean;
  order: number;
  icon?: string;
  hasManagementPage: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface TypographySettings {
  sans?: string;
  display?: string;
  mono?: string;
}

export interface ThemeSettings {
  accentId?: string;
  backgroundEffect?: string;
  palette?: {
    primary?: string;
    secondary?: string;
    background?: string;
    text?: string;
  };
}

export interface FormFillResult {
  entity: string;
  fields: Record<string, unknown>;
  missingRequired: string[];
  model: string;
}
