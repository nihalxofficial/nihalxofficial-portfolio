import { request } from "./client";
import type { ProjectCategory } from "../categories";

/** Dashboard category CRUD (`/api/v1/admin/categories`). */

export interface CategoryInput {
  name: string;
  slug?: string;
  order?: number;
  description?: string;
}

export async function fetchCategories(): Promise<ProjectCategory[]> {
  const { data } = await request<ProjectCategory[]>("/admin/categories", {
    method: "GET",
  });
  return data;
}

export async function createCategory(input: CategoryInput): Promise<ProjectCategory> {
  const { data } = await request<ProjectCategory>("/admin/categories", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data;
}

export async function updateCategory(
  id: string,
  input: Partial<CategoryInput>,
): Promise<ProjectCategory> {
  const { data } = await request<ProjectCategory>(`/admin/categories/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data;
}

export async function deleteCategory(id: string): Promise<void> {
  await request<unknown>(`/admin/categories/${id}`, { method: "DELETE" });
}
