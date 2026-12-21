import { API_URL, type Envelope } from "./api";

/**
 * Project categories are dashboard-managed (Control Centre → Categories)
 * and stored in the DB; projects pick 2-3 of them. This list is only the
 * fallback shown before the API/DB seed is reachable — the picker and the
 * public filter always prefer the DB list, in DB order.
 * "Client Project" is reserved for future client-ready work and only
 * appears in public filters when a project actually uses it.
 */
export const MAIN_CATEGORIES = [
  "E-Commerce",
  "Marketplace",
  "Platform",
  "Dashboard",
  "AI",
  "Content",
  "Client Project",
] as const;

export type MainCategory = (typeof MAIN_CATEGORIES)[number];

export interface ProjectCategory {
  _id: string;
  name: string;
  slug: string;
  order: number;
  description?: string;
  projectCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

/** Categories for display/filtering; falls back to the legacy single field. */
export function projectCategories(project: {
  category?: string;
  categories?: string[];
}): string[] {
  if (project.categories && project.categories.length > 0) return project.categories;
  return project.category ? [project.category] : [];
}

/**
 * Load category names from the public API (DB order). Returns the fallback
 * main list when the API is unreachable or returns nothing, so the picker
 * still works before the DB seed has run.
 */
export async function fetchCategoryNames(): Promise<string[]> {
  try {
    const response = await fetch(`${API_URL}/categories`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => null)) as
      | Envelope<ProjectCategory[]>
      | null;
    const names = payload?.success
      ? payload.data.map((c) => c.name).filter(Boolean)
      : [];
    return names.length > 0 ? names : [...MAIN_CATEGORIES];
  } catch {
    return [...MAIN_CATEGORIES];
  }
}
