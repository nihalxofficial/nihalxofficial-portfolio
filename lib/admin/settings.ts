import { request } from "./client";
import { listContent, updateContent } from "./content";
import type { ComponentVisibility, ThemeSettings, TypographySettings } from "./types";

/** Site settings screens: visibility, navigation order, typography, theme, branding. */

export async function fetchComponentVisibility(): Promise<ComponentVisibility[]> {
  try {
    const { data } = await request<ComponentVisibility[]>("/admin/components/visibility", {
      method: "GET",
    });
    return data;
  } catch {
    // Fallback: derive the list from the sections collection.
    const sections = await listContent("sections");
    return sections.items.map((section) => ({
      _id: section._id,
      componentKey: section.key as string,
      label: section.label as string,
      description: section.description as string,
      isVisible: section.isVisible as boolean,
      order: section.order as number,
      hasManagementPage: true,
    }));
  }
}

export async function updateComponentVisibility(
  componentKey: string,
  isVisible: boolean,
): Promise<void> {
  try {
    await request<unknown>(`/admin/components/visibility/${componentKey}`, {
      method: "PATCH",
      body: JSON.stringify({ isVisible }),
    });
  } catch {
    // Fallback: write the flag through the section record.
    const sections = await listContent("sections");
    const section = sections.items.find((item) => item.key === componentKey);
    if (section) await updateContent("sections", section._id, { isVisible });
  }
}

export async function reorderNavigation(items: Array<{ _id: string; order: number }>) {
  const { data } = await request<unknown>("/admin/navigation/reorder", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
  return data;
}

export async function updateTypography(settings: TypographySettings): Promise<void> {
  await updateContent("settings", "default", { typography: settings });
}

export async function updateTheme(settings: ThemeSettings): Promise<void> {
  await updateContent("settings", "default", { theme: settings });
}

export async function updateBranding(branding: {
  navLogoLight?: string;
  navLogoDark?: string;
  footerLogoLight?: string;
  footerLogoDark?: string;
  faviconUrl?: string;
  mark?: string;
  wordmark?: string;
}): Promise<void> {
  await updateContent("settings", "default", { branding });
}
