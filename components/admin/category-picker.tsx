"use client";

import { useEffect, useState } from "react";
import { MAIN_CATEGORIES, fetchCategoryNames } from "@/lib/categories";

/**
 * Multi-select category picker for projects: pick 2-3.
 * Options are exactly the dashboard categories (Control Centre →
 * Categories, stored in the DB) — a category added there appears here
 * immediately. The hardcoded main list is only the fallback shown
 * before the DB seed/API is reachable.
 */
export function CategoryPicker({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  const [options, setOptions] = useState<string[]>([...MAIN_CATEGORIES]);

  useEffect(() => {
    let cancelled = false;
    fetchCategoryNames().then((names) => {
      if (!cancelled && names.length > 0) setOptions(names);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep already-selected names visible even if they were renamed/deleted
  // in the dashboard after this project was saved.
  const allOptions = [...options, ...value.filter((c) => !options.includes(c))];

  function toggle(cat: string) {
    if (value.includes(cat)) {
      onChange(value.filter((c) => c !== cat));
    } else if (value.length < 3) {
      // Keep dashboard order so category (= first) stays predictable.
      onChange(allOptions.filter((c) => c === cat || value.includes(c)));
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {allOptions.map((cat) => {
          const checked = value.includes(cat);
          const blocked = !checked && value.length >= 3;
          return (
            <label
              key={cat}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[12.5px] transition-colors ${
                checked
                  ? "border-accent/60 bg-accent/10 text-ink"
                  : "border-line bg-surface-2/60 text-slate-400 hover:text-ink"
              } ${blocked || disabled ? "cursor-not-allowed opacity-50" : ""}`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={disabled || blocked}
                onChange={() => toggle(cat)}
                className="h-3.5 w-3.5 accent-current"
              />
              {cat}
            </label>
          );
        })}
      </div>
      <p className="mt-1.5 font-mono text-[10px] text-slate-500">
        Pick 2-3 categories ({value.length}/3). Manage the list in Categories.
        Client Project is for client-ready work, combined with other categories.
      </p>
    </div>
  );
}
