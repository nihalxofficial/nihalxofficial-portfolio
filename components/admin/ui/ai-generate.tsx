"use client";

import { useState } from "react";
import { Button, Input } from "@heroui/react";
import { Icon } from "@/components/ui/icon";
import { AdminApiError, fillFormWithAi, humanize } from "@/lib/admin";
import { FormAlert } from "@/components/admin/ui/form-alert";

/**
 * Compact "Generate with AI" bar for dashboard forms.
 *
 * The admin types one line about the entry, presses Generate, and Gemini
 * drafts the form fields below. Nothing is saved until Save is pressed.
 */

interface AiGenerateProps {
  entity: string;
  label: string;
  current?: object;
  onApply: (fields: Record<string, unknown>, missingRequired: string[]) => void;
  disabled?: boolean;
  className?: string;
}

export function AiGenerate({
  entity,
  label,
  current,
  onApply,
  disabled = false,
  className = "",
}: AiGenerateProps) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filled, setFilled] = useState<number | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [model, setModel] = useState("");

  async function generate() {
    if (disabled) return;
    if (title.trim().length < 8) {
      setError(
        `Describe this ${label.toLowerCase()} in a few words first — the assistant needs something to work with.`
      );
      return;
    }

    setBusy(true);
    setError("");
    setFilled(null);
    setMissing([]);
    setModel("");

    try {
      const result = await fillFormWithAi({
        entity,
        notes: title,
        current: current as Record<string, unknown> | undefined,
      });
      onApply(result.fields, result.missingRequired);
      setFilled(Object.keys(result.fields).length);
      setMissing(result.missingRequired);
      setModel(result.model);
    } catch (cause) {
      setError(
        cause instanceof AdminApiError
          ? cause.message
          : "The assistant could not fill this form. Try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={`rounded-xl border border-acc/30 bg-[#070c22]/90 px-3.5 py-3 ${className}`}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 shrink-0">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg grad-accent text-accent-ink">
            <Icon name="Wand" className="h-3.5 w-3.5" />
          </span>
          <div className="leading-tight">
            <p className="text-[12px] font-semibold text-ink whitespace-nowrap">
              AI Draft
            </p>
            <p className="mono text-[9px] uppercase tracking-[0.12em] text-slate-400 whitespace-nowrap">
              review before saving
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={busy || disabled}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void generate();
              }
            }}
            placeholder={`One line about this ${label.toLowerCase()}…`}
            className="h-9 w-full min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0a1228] px-3 text-[12.5px] text-ink placeholder:text-slate-500 outline-none transition-colors focus:border-acc/60"
          />
          <Button
            variant="primary"
            size="sm"
            isDisabled={busy || disabled}
            onPress={() => void generate()}
            className="h-9 shrink-0 gap-1.5 px-3.5 text-[12px] font-bold"
          >
            {busy ? (
              <>
                <Icon name="Loader" className="h-3.5 w-3.5 animate-spin" />
                Writing…
              </>
            ) : (
              <>
                <Icon name="Sparkles" className="h-3.5 w-3.5" />
                Generate
              </>
            )}
          </Button>
        </div>
      </div>

      {error ? <FormAlert message={error} className="mb-0 mt-2.5" /> : null}

      {filled !== null ? (
        <div className="mt-2.5 rounded-lg border border-white/10 bg-[#0a1228] px-3 py-2">
          <p className="flex items-center gap-2 text-[11.5px] font-medium text-acc">
            <Icon name="Check" className="h-3.5 w-3.5" />
            {filled} field{filled === 1 ? "" : "s"} drafted
            {model ? (
              <span className="mono text-[9.5px] uppercase tracking-[0.12em] text-slate-500">
                {model}
              </span>
            ) : null}
          </p>
          {missing.length ? (
            <p className="mt-1 text-[11px] leading-relaxed text-warning">
              Still required: {missing.map(humanize).join(", ")}
            </p>
          ) : (
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              Review the drafted fields below, then save.
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
