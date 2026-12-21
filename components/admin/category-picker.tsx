"use client";

import { MAIN_CATEGORIES } from "@/lib/categories";

/** Checkbox picker for the main categories: pick 2-3 per project.
 * "Client Project" is for future client-ready work, combined with others. */
export function CategoryPicker({
  value,
  onChange,
  disabled,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  function toggle(cat: string) {
    if (value.includes(cat)) {
      onChange(value.filter((c) => c !== cat));
    } else if (value.length < 3) {
      // Keep main-list order so category (= first) stays predictable.
      onChange(MAIN_CATEGORIES.filter((c) => c === cat || value.includes(c)));
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {MAIN_CATEGORIES.map((cat) => {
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
        Pick 2-3 main categories ({value.length}/3). Client Project is for client-ready work,
        combined with other categories.
      </p>
    </div>
  );
}
