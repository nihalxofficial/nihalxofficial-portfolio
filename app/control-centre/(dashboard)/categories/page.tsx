"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardCard, LoadingState, ErrorState, EmptyState } from "@/components/admin/dashboard-card";
import { Icon } from "@/components/ui/icon";
import { FormAlert, SectionHeader, useConfirm } from "@/components/admin/ui";
import {
  createCategory,
  deleteCategory,
  fetchCategories,
  updateCategory,
} from "@/lib/admin";
import type { ProjectCategory } from "@/lib/categories";

/**
 * Project categories manager.
 *
 * These are exactly the categories selectable on a project (multi-select,
 * max 3). Adding one here makes it appear in the project picker
 * immediately; renaming rewrites the projects that use it; deleting is
 * blocked while projects still use it.
 */

const inputCls =
  "w-full rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-accent/50 focus:outline-none focus:ring-1 focus:ring-accent/30";
const labelCls = "block text-[12px] font-medium text-muted";
const btnPrimary =
  "inline-flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/15 px-4 py-2 text-[13px] font-medium text-accent transition-all hover:bg-accent/25 disabled:opacity-60";
const btnSecondary =
  "inline-flex items-center gap-2 rounded-lg border border-line bg-surface-2/40 px-4 py-2 text-[13px] font-medium text-muted transition-all hover:text-ink";
const btnGhost =
  "inline-flex items-center gap-1.5 rounded-lg border border-transparent px-2 py-1.5 text-[12px] font-medium text-muted transition-all hover:border-line hover:bg-surface-2 hover:text-ink";
const btnDanger =
  "inline-flex items-center gap-1.5 rounded-lg border border-transparent px-2 py-1.5 text-[12px] font-medium text-muted transition-all hover:border-danger/30 hover:bg-danger/5 hover:text-danger disabled:opacity-40";

interface CategoryForm {
  name: string;
  order: string;
  description: string;
}

const emptyForm: CategoryForm = { name: "", order: "", description: "" };

export default function CategoriesManagerPage() {
  const confirm = useConfirm();
  const [categories, setCategories] = useState<ProjectCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<CategoryForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCategories(await fetchCategories());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Categories could not be loaded");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function startCreate() {
    setCreating(true);
    setEditing(null);
    setForm({ ...emptyForm, order: String(categories.length + 1) });
    setActionError(null);
    setNotice(null);
  }

  function startEdit(category: ProjectCategory) {
    setEditing(category._id);
    setCreating(false);
    setForm({
      name: category.name,
      order: String(category.order ?? ""),
      description: category.description ?? "",
    });
    setActionError(null);
    setNotice(null);
  }

  function cancel() {
    setCreating(false);
    setEditing(null);
    setForm(emptyForm);
  }

  async function handleSave() {
    const name = form.name.trim();
    if (!name) {
      setActionError("Category name is required.");
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      const payload = {
        name,
        order: form.order.trim() === "" ? undefined : Number(form.order),
        description: form.description.trim(),
      };
      if (editing) {
        await updateCategory(editing, payload);
        setNotice(`Category "${name}" updated. Projects using it were updated too.`);
      } else {
        await createCategory(payload);
        setNotice(`Category "${name}" added. It now appears in the project picker.`);
      }
      cancel();
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Category could not be saved");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(category: ProjectCategory) {
    const count = category.projectCount ?? 0;
    if (count > 0) {
      setActionError(
        `Category "${category.name}" is used by ${count} project${count === 1 ? "" : "s"}. ` +
          "Reassign those projects to another category first, then delete it.",
      );
      return;
    }
    const ok = await confirm({
      title: `Delete "${category.name}"?`,
      message:
        "This category will be removed from the dashboard and the project picker. " +
        "No project uses it, so nothing on the public site changes.",
      confirmLabel: "Delete category",
    });
    if (!ok) return;
    setActionError(null);
    setNotice(null);
    try {
      await deleteCategory(category._id);
      setNotice(`Category "${category.name}" deleted.`);
      if (editing === category._id) cancel();
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Category could not be deleted");
    }
  }

  const formOpen = creating || editing !== null;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="// content management"
        title="Project Categories"
        icon="Tags"
        description="Exactly the categories selectable on a project (multi-select, max 3). Add one here and it appears in the project picker immediately."
        actions={
          <button type="button" className={btnPrimary} onClick={startCreate}>
            <Icon name="Plus" className="h-4 w-4" />
            Add Category
          </button>
        }
      />

      {actionError && <FormAlert message={actionError} className="mb-0" />}
      {notice && <FormAlert message={notice} status="success" className="mb-0" />}

      {formOpen && (
        <DashboardCard
          icon="Tags"
          title={editing ? "Edit Category" : "New Category"}
          description={
            editing
              ? "Renaming updates every project that uses this category."
              : "It will appear in the project picker and, once used, in the public filter."
          }
        >
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <div className="space-y-1">
              <label className={labelCls}>Name</label>
              <input
                className={inputCls}
                placeholder="e.g. Client Project"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className={labelCls}>Order</label>
              <input
                className={inputCls}
                type="number"
                placeholder="1"
                value={form.order}
                onChange={(e) => setForm({ ...form, order: e.target.value })}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className={labelCls}>Description (optional)</label>
              <input
                className={inputCls}
                placeholder="What belongs in this category?"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              className={btnPrimary}
              disabled={saving}
              onClick={() => void handleSave()}
            >
              <Icon name={saving ? "RefreshCw" : "Save"} className={`h-4 w-4 ${saving ? "animate-spin" : ""}`} />
              {editing ? "Save Changes" : "Add Category"}
            </button>
            <button type="button" className={btnSecondary} disabled={saving} onClick={cancel}>
              Cancel
            </button>
          </div>
        </DashboardCard>
      )}

      {loading ? (
        <LoadingState message="Loading categories..." />
      ) : error ? (
        <ErrorState message={error} retry={() => void load()} />
      ) : categories.length === 0 ? (
        <EmptyState
          icon="Tags"
          title="No categories yet"
          description="Add your first category, then pick it on a project."
          action={
            <button type="button" className={btnPrimary} onClick={startCreate}>
              <Icon name="Plus" className="h-4 w-4" />
              Add Category
            </button>
          }
        />
      ) : (
        <DashboardCard icon="Tags" title="Categories" description="In picker and filter order.">
          <ul className="divide-y divide-white/5">
            {categories.map((category) => (
              <li
                key={category._id}
                className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <span className="font-mono w-8 shrink-0 text-[11px] text-slate-500">
                  {String(category.order ?? 0).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-semibold text-ink">{category.name}</p>
                  <p className="truncate font-mono text-[10.5px] text-slate-500">
                    {category.slug}
                    {category.description ? ` · ${category.description}` : ""}
                  </p>
                </div>
                <span className="rounded-md border border-line bg-surface-2/60 px-2 py-0.5 font-mono text-[10.5px] text-slate-400">
                  {category.projectCount ?? 0} project{(category.projectCount ?? 0) === 1 ? "" : "s"}
                </span>
                <button type="button" className={btnGhost} onClick={() => startEdit(category)}>
                  <Icon name="Pencil" className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  className={btnDanger}
                  title={
                    (category.projectCount ?? 0) > 0
                      ? "In use — reassign its projects first"
                      : "Delete category"
                  }
                  onClick={() => void handleDelete(category)}
                >
                  <Icon name="Trash2" className="h-3.5 w-3.5" />
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </DashboardCard>
      )}
    </div>
  );
}
