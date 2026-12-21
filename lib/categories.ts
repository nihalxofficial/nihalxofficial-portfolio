/** Main project categories (mirror of portfolio-server categories.ts).
 * A project carries 2-3; "Client Project" is reserved for future
 * client-ready work and only appears in filters when a project uses it. */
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

/** Categories for display/filtering; falls back to the legacy single field. */
export function projectCategories(project: {
  category?: string;
  categories?: string[];
}): string[] {
  if (project.categories && project.categories.length > 0) return project.categories;
  return project.category ? [project.category] : [];
}
