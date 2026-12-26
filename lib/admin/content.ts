import { request } from "./client";
import type {
  ContentType,
  EntityRecord,
  FormFillResult,
  ListResult,
  Overview,
} from "./types";

/** Generic CRUD against the content registry (`/api/v1/admin/content/*`). */
/** Purge the public site's cache after a save; never block the save on it. */
async function revalidatePublicSite(): Promise<void> {
  try {
    await fetch("/api/revalidate", { method: "POST" });
  } catch {
    // Time-based ISR (30s) still refreshes the site as a backstop.
  }
}


export async function fetchContentTypes(): Promise<ContentType[]> {
  const { data } = await request<ContentType[]>("/admin/content/describe", { method: "GET" });
  return data;
}

export async function fetchOverview(): Promise<Overview> {
  const { data } = await request<Overview>("/admin/overview", { method: "GET" });
  return data;
}

export async function listContent(
  entity: string,
  options: { page?: number; limit?: number; q?: string } = {},
): Promise<ListResult> {
  const params = new URLSearchParams();
  if (options.page) params.set("page", String(options.page));
  if (options.limit) params.set("limit", String(options.limit));
  if (options.q) params.set("q", options.q);

  const query = params.toString();
  const { data, meta } = await request<EntityRecord[]>(
    `/admin/content/${entity}${query ? `?${query}` : ""}`,
    { method: "GET" },
  );

  return {
    items: data,
    meta: meta ?? { page: 1, limit: data.length, total: data.length, totalPages: 1 },
  };
}

export async function readContent(entity: string, id: string): Promise<EntityRecord> {
  const { data } = await request<EntityRecord>(`/admin/content/${entity}/${id}`, { method: "GET" });
  return data;
}

export async function createContent(
  entity: string,
  payload: Record<string, unknown>,
): Promise<EntityRecord> {
  const { data } = await request<EntityRecord>(`/admin/content/${entity}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  await revalidatePublicSite();
  return data;
}

export async function updateContent(
  entity: string,
  id: string,
  payload: Record<string, unknown>,
): Promise<EntityRecord> {
  const { data } = await request<EntityRecord>(`/admin/content/${entity}/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  await revalidatePublicSite();
  return data;
}

export async function deleteContent(entity: string, id: string): Promise<void> {
  await request<unknown>(`/admin/content/${entity}/${id}`, { method: "DELETE" });
  await revalidatePublicSite();
}

/**
 * Registry entity keys (plural, used by the content API) mapped to the
 * singular keys the AI form-fill endpoint understands. Pages that are not
 * listed here simply do not show the Generate field.
 */
export const AI_ENTITY_BY_CONTENT_KEY: Record<string, string> = {
  projects: "project",
  posts: "blog",
  skills: "skill",
  services: "service",
  certifications: "certification",
  testimonials: "testimonial",
  statistics: "statistic",
  experience: "experience",
  education: "education",
  hero: "hero",
  about: "about",
  settings: "siteSettings",
  sections: "section",
};

/** Dashboard form autofill — same Gemini key as the public assistant. */
export async function fillFormWithAi(input: {
  entity: string;
  notes: string;
  current?: Record<string, unknown>;
}): Promise<FormFillResult> {
  const { data } = await request<FormFillResult>("/admin/ai/form-fill", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data;
}

/** `shortDescription` → `Short description`, for auto-generated form labels. */
export function humanize(name: string): string {
  const spaced = name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();

  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}
