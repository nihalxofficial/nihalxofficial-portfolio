"use client";

import { useState } from "react";
import { Button, Input } from "@heroui/react";
import { Icon } from "@/components/ui/icon";
import { AdminApiError, fillFormWithAi, humanize } from "@/lib/admin";
import { FormAlert } from "@/components/admin/ui/form-alert";

/**
 * "Generate with AI" field for dashboard forms.
 *
 * The admin types one line about the entry (a title or rough idea), presses
 * Generate, and Gemini fills the form fields below. Nothing is saved until the
 * form's own Save button is pressed, so every generated value can be edited
 * first.
 */

interface AiGenerateProps {
  /** Entity key understood by the server's form-fill endpoint. */
  entity: string;
  /** Human label of the entry, used in the prompt copy, e.g. "Project". */
  label: string;
  /** Existing form values so generated copy improves rather than wipes them. */
  current?: object;
  /** Receives the generated fields and the required ones that are still empty. */
  onApply: (fields: Record<string, unknown>, missingRequired: string[]) => void;
  /** Disables the field while the surrounding form is busy (e.g. saving). */
  disabled?: boolean;
  className?: string;
}

export function AiGenerate({ entity, label, current, onApply, disabled = false, className = "mb-4" }: AiGenerateProps) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filled, setFilled] = useState<number | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [model, setModel] = useState("");

  async function generate() {
    if (disabled) return;
    if (title.trim().length < 8) {
      setError(`Describe this ${label.toLowerCase()} in a few words first — the assistant needs something to work with.`);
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
          : "The assistant could not fill this form. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`rounded-xl border border-accent/25 bg-accent/5 p-3.5 ${className}`}>
      <div className="flex items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg grad-accent text-accent-ink">
          <Icon name="Wand" className="h-3.5 w-3.5" />
        </span>
        <div>
          <p className="text-[12.5px] font-semibold text-ink">Generate with AI</p>
          <p className="mono text-[9.5px] uppercase tracking-[0.14em] text-faint">
            gemini · drafts only, review before saving
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          disabled={busy || disabled}
          placeholder={`One line about this ${label.toLowerCase()} — what it is, who it is for, tech used…`}
          className="flex-1 rounded-lg border border-line bg-surface-2/60 px-3 py-2 text-[12.5px] text-ink placeholder:text-slate-500 outline-none transition-colors focus:border-accent/60 focus:ring-1 focus:ring-accent/20"
        />
        <Button
          variant="primary"
          size="sm"
          isDisabled={busy || disabled}
          onPress={() => void generate()}
          className="h-9 shrink-0 gap-2 px-3.5 text-[12px] font-bold"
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

      {error ? <FormAlert message={error} className="mb-0 mt-3" /> : null}

      {filled !== null ? (
        <div className="mt-3 rounded-lg border border-line bg-surface-2/60 px-3 py-2.5">
          <p className="flex items-center gap-2 text-[11.5px] font-medium text-accent">
            <Icon name="Check" className="h-3.5 w-3.5" />
            {filled} field{filled === 1 ? "" : "s"} drafted
            <span className="mono text-[9.5px] uppercase tracking-[0.12em] text-faint">
              {model}
            </span>
          </p>
          {missing.length ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-warning">
              Still required: {missing.map(humanize).join(", ")}
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Review the fields below and edit anything before saving.
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
