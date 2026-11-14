"use client";

import { useEffect, useRef, useState } from "react";
import { DashboardCard, LoadingState, ErrorState } from "@/components/admin/dashboard-card";
import { Icon } from "@/components/ui/icon";
import {
  AdminApiError,
  createContent,
  listContent,
  readContent,
  updateContent,
  type EntityRecord,
} from "@/lib/admin";
import { Input, Switch, TextArea } from "@heroui/react";
import { uploadImageFile } from "@/components/admin/settings/settings-utils";
import { AiGenerate } from "@/components/admin/ui";

interface HeroSection {
  _id: string;
  greeting: string;
  name: string;
  highlightedName: string;
  role: string;
  description: string;
  availability: { label: string; isAvailable: boolean };
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  portraitUrl: string;
  tagline?: string;
  rotator?: { prefix?: string; lines: string[] };
  isVisible: boolean;
  order: number;
}

const inputCls = "w-full rounded-lg border border-line bg-surface-2/40 px-3 py-2 text-[13px] text-ink placeholder:text-faint focus:border-accent/50 focus:outline-none focus:ring-1 focus:ring-accent/30";
const labelCls = "block text-[12px] font-medium text-muted";

function Field({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className={labelCls}>{label}</label>
      {children}
      {description && <p className="text-[11px] text-faint">{description}</p>}
    </div>
  );
}

/** Fills every nested object so the form never reads through undefined. */
function normaliseHero(raw: Partial<HeroSection>): HeroSection {
  return {
    _id: String(raw._id ?? ""),
    greeting: raw.greeting ?? "",
    name: raw.name ?? "",
    highlightedName: raw.highlightedName ?? "",
    role: raw.role ?? "",
    description: raw.description ?? "",
    availability: {
      label: raw.availability?.label ?? "",
      isAvailable: raw.availability?.isAvailable ?? false,
    },
    primaryCta: {
      label: raw.primaryCta?.label ?? "",
      href: raw.primaryCta?.href ?? "",
    },
    secondaryCta: {
      label: raw.secondaryCta?.label ?? "",
      href: raw.secondaryCta?.href ?? "",
    },
    portraitUrl: raw.portraitUrl ?? "",
    tagline: raw.tagline ?? "",
    rotator: {
      prefix: raw.rotator?.prefix ?? "",
      lines: Array.isArray(raw.rotator?.lines) ? raw.rotator.lines : [],
    },
    isVisible: raw.isVisible ?? true,
    order: raw.order ?? 0,
  };
}

export default function HeroManagementPage() {
  const [hero, setHero] = useState<HeroSection | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [uploadingPortrait, setUploadingPortrait] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Homepage visibility is owned by the `sections` document (key "hero"),
  // never by the hero singleton itself.
  const [sectionDoc, setSectionDoc] = useState<EntityRecord | null>(null);
  const [visible, setVisible] = useState(true);
  const [togglingVisible, setTogglingVisible] = useState(false);

  useEffect(() => { loadHero(); }, []);

  async function loadHero() {
    try {
      setLoading(true); setError(null);
      const [record, sections] = await Promise.all([
        // A site that has never been saved is a normal first run, not an error.
        readContent("hero", "current").catch((cause: unknown) => {
          if (cause instanceof AdminApiError && cause.status === 404) return {} as EntityRecord;
          throw cause;
        }),
        listContent("sections", { limit: 100 }),
      ]);
      const found = sections.items.find((item) => item.key === "hero") ?? null;
      setSectionDoc(found);
      setVisible(found ? found.isVisible !== false : true);
      setHero(normaliseHero(record as unknown as Partial<HeroSection>));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load hero section");
    } finally { setLoading(false); }
  }

  async function handleSave() {
    if (!hero) return;
    try {
      setSaving(true); setSuccess(false); setSaveError(null);
      await updateContent("hero", "current", hero as unknown as Record<string, unknown>);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save hero section");
    } finally { setSaving(false); }
  }

  async function toggleVisible(next: boolean) {
    setTogglingVisible(true); setSaveError(null);
    try {
      if (sectionDoc) {
        const saved = await updateContent("sections", sectionDoc._id, { isVisible: next });
        setSectionDoc(saved);
      } else {
        const created = await createContent("sections", {
          key: "hero",
          label: "Hero",
          isVisible: next,
          order: 1,
        });
        setSectionDoc(created);
      }
      setVisible(next);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not update this section's visibility");
    } finally { setTogglingVisible(false); }
  }

  function updateField(path: string, value: unknown) {
    if (!hero) return;
    const keys = path.split(".");
    const updated = { ...hero };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let current: any = updated;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!current[keys[i]]) current[keys[i]] = {};
      current[keys[i]] = { ...current[keys[i]] };
      current = current[keys[i]];
    }
    current[keys[keys.length - 1]] = value;
    setHero(updated);
  }

  async function handlePortraitUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingPortrait(true);
      const url = await uploadImageFile(file, "hero", "portrait");
      updateField("portraitUrl", url);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Portrait upload failed");
    } finally {
      setUploadingPortrait(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  if (loading) return <div><h1 className="mb-6 text-2xl font-bold text-ink">Hero Section</h1><LoadingState message="Loading hero section..." /></div>;
  if (error || !hero) return <div><h1 className="mb-6 text-2xl font-bold text-ink">Hero Section</h1><ErrorState message={error || "Hero section not found"} retry={loadHero} /></div>;

  return (
    <div>
      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink">Hero Section</h1>
          <p className="mt-2 text-[14px] text-muted">Manage your homepage hero banner content and CTAs</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-muted">Visible</span>
          <Switch
            isSelected={visible}
            isDisabled={togglingVisible}
            onChange={(val) => void toggleVisible(val)}
          />
        </div>
      </div>

      <div className="space-y-6">
        <AiGenerate
          entity="hero"
          label="Hero"
          current={hero}
          disabled={saving}
          onApply={(fields) => {
            for (const [key, value] of Object.entries(fields)) {
              if (key === "availabilityLabel") updateField("availability.label", value);
              else if (key === "rotatorLines") updateField("rotator.lines", value);
              else updateField(key, value);
            }
          }}
        />
        <DashboardCard icon="User" title="Basic Information" description="Greeting, name, and role">
          <div className="space-y-4">
            <Field label="Greeting"><Input placeholder="Hello, I'm" value={hero.greeting} onChange={(e) => updateField("greeting", e.target.value)} className={inputCls} /></Field>
            <Field label="Name"><Input placeholder="John Doe" value={hero.name} onChange={(e) => updateField("name", e.target.value)} className={inputCls} /></Field>
            <Field label="Highlighted Name" description="Name with accent styling"><Input placeholder="John Doe" value={hero.highlightedName} onChange={(e) => updateField("highlightedName", e.target.value)} className={inputCls} /></Field>
            <Field label="Role"><Input placeholder="Full Stack Developer" value={hero.role} onChange={(e) => updateField("role", e.target.value)} className={inputCls} /></Field>
            <Field label="Description"><TextArea placeholder="Your brief introduction..." value={hero.description} onChange={(e) => updateField("description", e.target.value)} rows={4} className={inputCls} /></Field>
          </div>
        </DashboardCard>

        <DashboardCard icon="Type" title="Typewriter Animation" description="Rotating text lines">
          <div className="space-y-4">
            <Field label="Prefix (optional)"><Input placeholder="I'm a" value={hero.rotator?.prefix || ""} onChange={(e) => updateField("rotator.prefix", e.target.value)} className={inputCls} /></Field>
            <Field label="Rotating Lines (one per line)"><TextArea placeholder={"Developer\nDesigner\nCreator"} value={hero.rotator?.lines?.join("\n") || ""} onChange={(e) => updateField("rotator.lines", e.target.value.split("\n").filter(Boolean))} rows={6} className={inputCls} /></Field>
          </div>
        </DashboardCard>

        <DashboardCard icon="MousePointer" title="Call-to-Action Buttons" description="Primary and secondary CTAs">
          <div className="space-y-6">
            <div className="space-y-3">
              <h4 className="text-[13px] font-semibold text-ink">Primary CTA</h4>
              <Field label="Label"><Input placeholder="Get in touch" value={hero.primaryCta.label} onChange={(e) => updateField("primaryCta.label", e.target.value)} className={inputCls} /></Field>
              <Field label="URL"><Input placeholder="/#contact" value={hero.primaryCta.href} onChange={(e) => updateField("primaryCta.href", e.target.value)} className={inputCls} /></Field>
            </div>
            <div className="h-px bg-line" />
            <div className="space-y-3">
              <h4 className="text-[13px] font-semibold text-ink">Secondary CTA</h4>
              <Field label="Label"><Input placeholder="View projects" value={hero.secondaryCta.label} onChange={(e) => updateField("secondaryCta.label", e.target.value)} className={inputCls} /></Field>
              <Field label="URL"><Input placeholder="/#projects" value={hero.secondaryCta.href} onChange={(e) => updateField("secondaryCta.href", e.target.value)} className={inputCls} /></Field>
            </div>
          </div>
        </DashboardCard>

        <DashboardCard icon="Image" title="Portrait & Availability" description="Profile image and status">
          <div className="space-y-5">
            {/* Portrait Upload */}
            <div className="space-y-3">
              <label className={labelCls}>Portrait Image</label>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                {/* Preview */}
                <div className="relative h-32 w-32 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-2/40">
                  {hero.portraitUrl ? (
                    <img src={hero.portraitUrl} alt="Portrait preview" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Icon name="User" className="h-10 w-10 text-faint" />
                    </div>
                  )}
                  {uploadingPortrait && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                      <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    </div>
                  )}
                </div>
                {/* Upload controls */}
                <div className="flex flex-1 flex-col gap-3">
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => void handlePortraitUpload(e)} disabled={uploadingPortrait} />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPortrait}
                    className="inline-flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/15 px-4 py-2 text-[13px] font-medium text-accent transition-all hover:bg-accent/25 disabled:opacity-60"
                  >
                    <Icon name={uploadingPortrait ? "Loader" : "Upload"} className={`h-4 w-4 ${uploadingPortrait ? "animate-spin" : ""}`} />
                    {uploadingPortrait ? "Uploading..." : "Upload Portrait"}
                  </button>
                  <Field label="Or paste image URL" description="Direct link to hosted image (ImgBB, Cloudinary, etc.)">
                    <Input placeholder="https://i.ibb.co/..." value={hero.portraitUrl} onChange={(e) => updateField("portraitUrl", e.target.value)} className={inputCls} />
                  </Field>
                </div>
              </div>
            </div>

            <Field label="Tagline (optional)"><Input placeholder="Crafting digital experiences" value={hero.tagline || ""} onChange={(e) => updateField("tagline", e.target.value)} className={inputCls} /></Field>

            <div className="space-y-3">
              <h4 className="text-[13px] font-semibold text-ink">Availability Status</h4>
              <Field label="Label"><Input placeholder="Available for hire" value={hero.availability.label} onChange={(e) => updateField("availability.label", e.target.value)} className={inputCls} /></Field>
              <div className="flex items-center gap-2">
                <Switch isSelected={hero.availability.isAvailable} onChange={(val) => updateField("availability.isAvailable", val)} />
                <span className="text-[13px] text-ink">Currently available</span>
              </div>
            </div>
          </div>
        </DashboardCard>

        <div className="flex items-center gap-3">
          <button type="button" onClick={() => void handleSave()} disabled={saving} className="inline-flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/15 px-5 py-2.5 text-[14px] font-medium text-accent transition-all hover:bg-accent/25 disabled:opacity-60">
            {saving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent/30 border-t-accent" /> : <Icon name="Save" className="h-4 w-4" />}
            {saving ? "Saving..." : "Save Changes"}
          </button>
          {success && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-[13px] font-medium text-emerald-500">
              <Icon name="CheckCircle" className="h-4 w-4" /><span>Hero section saved!</span>
            </div>
          )}
          {saveError && (
            <div className="flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-[13px] font-medium text-danger">
              <Icon name="AlertTriangle" className="h-4 w-4" /><span>{saveError}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
