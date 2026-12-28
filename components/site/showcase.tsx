"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Download,
  ExternalLink,
  Github,
  Search,
  Star,
  Terminal,
  X,
} from "lucide-react";
import { SkillIcon } from "@/components/site/skills";
import { trackProjectClick } from "@/components/site/analytics";
import { Reveal } from "@/components/ui/reveal";
import type { Project, SectionMeta } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MAIN_CATEGORIES, projectCategories } from "@/lib/categories";
import { ImageLightbox, type LightboxState } from "@/components/site/image-lightbox";

const TECH_LIMIT = 8;

/**
 * Canonical stack filters: techStack lines are compound/variant names
 * ("Next.js 16 + React 19 + TypeScript", "Express.js + Node.js API",
 * "MongoDB Atlas", "JWT / JWKS Verification"). Split + map to one name
 * each, drop implied/plumbing (React/TypeScript/Node under Next/Express,
 * Better Auth, Social Login, Tailwind/UI kits, deployment, generic labels)
 * so the filter row has no redundant duplicates.
 */
const CANONICAL_STACK: [RegExp, string][] = [
  [/next/i, "Next.js"],
  [/express/i, "Express"],
  [/mongo|mongoose/i, "MongoDB"],
  [/stripe/i, "Stripe"],
  [/gemini/i, "Gemini AI"],
  [/groq/i, "Groq AI"],
  [/cloudinary/i, "Cloudinary"],
  [/docker/i, "Docker"],
  [/jwt|jwks/i, "JWT"],
  [/recharts/i, "Recharts"],
  [/redis/i, "Redis"],
  [/leaflet/i, "Leaflet"],
  [/framer/i, "Framer Motion"],
  [/swiper/i, "Swiper"],
  [/react router/i, "React Router"],
  [/^react\b/i, "React"],
];

function canonicalStacks(project: Project): string[] {
  const found = new Set<string>();
  for (const item of project.techStack) {
    for (const token of item.split("+")) {
      const hit = CANONICAL_STACK.find(([re]) => re.test(token.trim()));
      if (hit) found.add(hit[1]);
    }
  }
  // React is implied by Next.js — only a filter for non-Next projects.
  if (found.has("Next.js")) found.delete("React");
  return [...found];
}

function hostOf(project: Project): string {
  if (!project.liveUrl) return `${project.slug}.vercel.app`;
  try {
    return new URL(project.liveUrl).host;
  } catch {
    return `${project.slug}.vercel.app`;
  }
}

/**
 * Project Showcase — HUD dark terminal style.
 * Left shelf: exactly 10 projects visible with scroll on desktop, swipeable on mobile.
 * Right: compact matching-height preview with robust mobile responsiveness and cohesive buttons.
 */
export function Showcase({
  projects,
  categoryNames,
  section,
  index,
}: {
  projects: Project[];
  /** Dashboard category names in DB order; fallback list if absent. */
  categoryNames?: string[];
  section?: SectionMeta;
  index: number;
}) {
  const [category, setCategory] = useState("All");
  const [tech, setTech] = useState("All");
  const [activeSlug, setActiveSlug] = useState("");
  const [lightbox, setLightbox] = useState<LightboxState>(null);

  // Dashboard categories in DB order, only ones a project actually uses
  // (so "Client Project" appears only for client-ready work).
  const categories = useMemo(() => {
    const used = new Set(projects.flatMap((p) => projectCategories(p)));
    const ordered =
      categoryNames && categoryNames.length > 0 ? categoryNames : [...MAIN_CATEGORIES];
    const known = ordered.filter((c) => used.has(c));
    const extra = [...used].filter((c) => !ordered.includes(c));
    return ["All", ...known, ...extra];
  }, [projects, categoryNames]);

  const technologies = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of projects) {
      for (const item of canonicalStacks(p)) {
        counts.set(item, (counts.get(item) ?? 0) + 1);
      }
    }
    return [
      "All",
      ...[...counts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, TECH_LIMIT)
        .map(([name]) => name),
    ];
  }, [projects]);

  const matches = useMemo(
    () =>
      projects.filter(
        (p) =>
          (category === "All" || projectCategories(p).includes(category)) &&
          (tech === "All" || canonicalStacks(p).includes(tech)),
      ),
    [projects, category, tech],
  );

  const active = matches.find((p) => p.slug === activeSlug) ?? matches[0];
  const filtering = category !== "All" || tech !== "All";

  if (projects.length === 0) return null;

  return (
    <section id="showcase" className="relative py-14">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px rule-grad" />

      {/* View header */}
      <Reveal>
        <div className="mb-6">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-acc/70">
            // showcase
          </p>
          <h2 className="mt-1 text-[1.7rem] font-bold leading-[1.15] tracking-tight text-white sm:text-[2rem]">
            {section?.heading?.split(" ").slice(0, -1).join(" ") || "Project"}{" "}
            <span className="text-grad">
              {section?.heading?.split(" ").slice(-1)[0] || "Showcase"}
            </span>
          </h2>
          {section?.description && (
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{section.description}</p>
          )}
        </div>
      </Reveal>

      {/* Filters */}
      <Reveal delay={60}>
        <div className="mb-5 space-y-2">
          <FilterRow label="Category" options={categories} value={category} onChange={setCategory} />
          <FilterRow label="Stack" options={technologies} value={tech} onChange={setTech} />
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-500 pt-0.5">
            <span>
              {matches.length}/{projects.length} projects cataloged
            </span>
            {filtering && (
              <button
                type="button"
                onClick={() => { setCategory("All"); setTech("All"); }}
                className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-0.5 text-slate-400 transition-colors hover:border-acc/50 hover:text-acc cursor-pointer"
              >
                <X size={11} />
                clear
              </button>
            )}
          </div>
        </div>
      </Reveal>

      {/* No fixed grid height: left list is exactly 10 items tall
          (10x50px + 9x3px gaps = 527px; +30 header +4 margin +16 padding
          = 577px column) and the right card stretches to that height.
          Grid height is auto, so content can never overflow into Journey. */}
      {matches.length === 0 ? (
        <div className="hud mt-4 flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-xl border border-acc/20 bg-acc/10 text-acc">
            <Search size={20} />
          </span>
          <p className="text-sm font-medium text-white">Nothing matches those filters</p>
          <p className="max-w-sm text-[13px] text-slate-400">
            Try another category or tech filter.
          </p>
        </div>
      ) : (
        <div className="mt-2 grid gap-5 lg:grid-cols-[1.05fr_1fr] items-start lg:items-stretch min-w-0 max-w-full">
          {/* Left Shelf: exactly 10 visible (527px list), rest scroll inside */}
          <Reveal className="w-full min-w-0 min-h-0 lg:h-full">
            <div className="hud !rounded-2xl overflow-hidden !p-2 lg:h-full flex flex-col border border-white/10 min-w-0 max-w-full">
              <div className="h-[30px] px-3 mb-1 font-mono text-[10px] uppercase tracking-widest text-slate-500 border-b border-white/5 flex items-center justify-between shrink-0">
                <span>// repository catalog</span>
                <span className="text-acc">{matches.length} active</span>
              </div>
              <ul
                aria-label="Project list"
                data-lenis-prevent
                tabIndex={0}
                className="flex gap-[3px] overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:[&::-webkit-scrollbar]:block lg:[&::-webkit-scrollbar]:w-1.5 lg:[&::-webkit-scrollbar-thumb]:rounded-full lg:[&::-webkit-scrollbar-thumb]:bg-acc/30 lg:h-[527px] lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:overscroll-contain lg:touch-pan-y lg:pb-0 lg:pr-1.5 lg:[scrollbar-width:thin] lg:[scrollbar-color:rgba(0,229,255,0.35)_transparent] focus:outline-none focus-visible:ring-1 focus-visible:ring-acc/60 rounded-lg min-w-0"
              >
                {matches.map((project, position) => {
                  const isActive = project.slug === active?.slug;
                  return (
                    <li key={project._id} className="shrink-0 min-w-[150px] sm:min-w-[170px] lg:min-w-0 lg:w-full lg:h-[50px]">
                      <button
                        type="button"
                        onClick={() => setActiveSlug(project.slug)}
                        aria-current={isActive ? "true" : undefined}
                        className={cn(
                          "group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-all lg:h-[50px] lg:shrink-0 cursor-pointer",
                          isActive
                            ? "bg-acc/15 text-white ring-1 ring-acc glow-sm"
                            : "text-slate-400 hover:bg-white/5 hover:text-white",
                        )}
                      >
                        <span
                          className={cn(
                            "font-mono w-5 shrink-0 text-[10px]",
                            isActive ? "text-acc font-bold" : "text-slate-600",
                          )}
                        >
                          {String(position + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block truncate text-[12px] font-semibold leading-tight",
                              isActive ? "text-acc" : "text-slate-200",
                            )}
                          >
                            {project.title}
                          </span>
                          <span className="mt-0.5 truncate text-[9.5px] text-slate-500 block leading-none">
                            {projectCategories(project).join(" · ")}
                          </span>
                        </span>
                        <ChevronRight
                          size={13}
                          className={cn(
                            "shrink-0 transition-transform hidden sm:block lg:block",
                            isActive ? "translate-x-0.5 text-acc" : "text-slate-600",
                          )}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </Reveal>

          {/* Right Preview Card: Matches left column height on desktop, fully responsive on mobile */}
          <Reveal delay={90} className="w-full min-w-0 min-h-0 lg:h-full">
            <div className="w-full lg:h-full min-w-0 max-w-full">
              {active ? (
                <motion.div
                  key={active._id}
                  initial={{ opacity: 0.35, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="h-full min-w-0 max-w-full"
                >
                  <Preview project={active} onImageClick={() => setLightbox({ images: [active.thumbnailUrl || "/preview.png", ...(active.screenshots ?? [])].filter(Boolean), index: 0, title: active.title })} />
                </motion.div>
              ) : null}
            </div>
          </Reveal>
        </div>
      )}
      <ImageLightbox
        state={lightbox}
        onClose={() => setLightbox(null)}
        onIndexChange={(index) => setLightbox((s) => (s ? { ...s, index } : s))}
      />
    </section>
  );
}

function FilterRow({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="font-mono w-16 shrink-0 text-[10px] uppercase tracking-[0.18em] text-slate-500">
        {label}
      </span>
      {options.map((option) => {
        const selected = option === value;
        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            aria-pressed={selected}
            className={cn(
              "chip text-xs transition-colors cursor-pointer",
              selected
                ? "chip on !border-acc text-acc bg-acc/10"
                : "text-slate-400 hover:border-white/20 hover:text-white",
            )}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

function Preview({ project, onImageClick }: { project: Project; onImageClick: () => void }) {
  const router = useRouter();
  // Whole card opens the case study, except its own buttons/links:
  // image keeps the lightbox, Live/Download/Source/Case Study keep theirs.
  const openDetails = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    if (window.getSelection()?.toString()) return;
    trackProjectClick(project.slug);
    router.push(`/projects/${project.slug}`);
  };
  return (
    <div onClick={openDetails} className="hud !rounded-2xl overflow-hidden h-full flex flex-col border border-white/10 hover:border-acc/40 transition-colors min-w-0 max-w-full cursor-pointer">
        {/* Browser window chrome */}
        <div className="flex items-center gap-2 border-b border-white/5 px-3 sm:px-4 py-1.5 bg-white/[0.02] min-w-0 shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <span className="font-mono text-[10px] sm:text-[10.5px] text-slate-400 truncate min-w-0 flex-1">
            {hostOf(project)}
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse ml-auto shrink-0" />
        </div>

        {/* Thumbnail Frame */}
        {/* Image flexes to leftover height on desktop (details below are
            shrink-0, so description/tech/buttons can never be clipped);
            16/10 box only on mobile where card height is auto. */}
        <button type="button" onClick={onImageClick} aria-label={`View ${project.title} image`} className="relative block aspect-[16/10] lg:aspect-auto lg:flex-1 lg:min-h-[160px] shrink-0 lg:shrink bg-[#060b14] overflow-hidden group w-full cursor-zoom-in text-left">
          <Image
            key={project.slug}
            src={project.thumbnailUrl || "/preview.png"}
            alt={`${project.title} screenshot`}
            fill
            sizes="(max-width: 1024px) 92vw, 46vw"
            className="object-cover object-center"
          />
          {/* Subtle gradient overlay */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#030617]/70 via-transparent to-transparent" />
        </button>

      {/* Details Body: shrink-0 so it always shows in full */}
      <div className="p-3.5 sm:p-4 shrink-0 flex flex-col gap-2 min-w-0">
        <div className="min-w-0">
          {/* Title, Category & Featured Badge */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight truncate max-w-full">
              {project.title}
            </h3>
            {project.isFeatured && (
              <span className="font-mono inline-flex items-center gap-1 rounded-md bg-amber-400/10 border border-amber-400/30 px-2 py-0.5 text-[9.5px] sm:text-[10px] uppercase tracking-wider text-amber-300 shrink-0">
                <Star size={10} className="fill-amber-400 text-amber-400" />
                Featured
              </span>
            )}
          </div>

          {/* Categories: site-colour pills on their own row, no overlap */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 min-w-0">
            {projectCategories(project).map((cat) => (
              <span
                key={cat}
                className="font-mono inline-flex max-w-full items-center gap-1.5 rounded-full border border-acc/35 bg-gradient-to-r from-acc/15 via-acc/10 to-violet-500/15 px-2.5 py-[3px] text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] text-acc shadow-[0_0_10px_rgba(0,229,255,0.12)]"
              >
                <span className="h-1 w-1 shrink-0 rounded-full bg-acc" />
                <span className="truncate">{cat}</span>
              </span>
            ))}
          </div>

          <p className="mt-1.5 text-[12.5px] sm:text-[13px] leading-relaxed text-slate-300 line-clamp-2">
            {project.shortDescription || project.description}
          </p>

          {/* Tech Stack Chips with Brand Logos */}
          <div className="mt-2.5 flex flex-wrap gap-1.5 lg:flex-nowrap lg:overflow-hidden">
            {project.techStack.slice(0, 4).map((item) => (
              <span
                key={item}
                className="font-mono text-[10px] sm:text-[10.5px] px-2 py-0.5 rounded bg-acc/10 text-acc border border-acc/20 inline-flex items-center gap-1 min-w-0 max-w-full"
              >
                <SkillIcon name={item} className="w-3 h-3 text-current shrink-0" size={11} />
                <span className="truncate">{item}</span>
              </span>
            ))}
            {project.techStack.length > 4 && (
              <span className="font-mono text-[10px] sm:text-[10.5px] px-2 py-0.5 rounded bg-white/[0.04] text-slate-400 border border-white/10 inline-flex items-center">
                +{project.techStack.length - 4} more
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons: Live Site + Source Code + Case Study (Clean, Responsive) */}
        <div className="mt-3 pt-2.5 border-t border-white/5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackProjectClick(project.slug)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-acc/15 hover:bg-acc/25 text-acc border border-acc/40 hover:border-acc font-mono text-[11px] sm:text-xs font-semibold shadow-[0_0_12px_rgba(0,255,200,0.15)] hover:shadow-[0_0_16px_var(--acc)] transition-all cursor-pointer whitespace-nowrap"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span>Live Site</span>
                <ArrowUpRight size={13} className="shrink-0" />
              </a>
            )}
            {project.downloadUrl?.trim() && (
              <a
                href={project.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                onClick={() => trackProjectClick(project.slug)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-400/10 hover:bg-emerald-400/20 text-emerald-300 border border-emerald-400/40 hover:border-emerald-300 font-mono text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              >
                <Download size={13} className="shrink-0" />
                <span>Download App</span>
              </a>
            )}
            {project.sourceUrl && (
              <a
                href={project.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackProjectClick(project.slug)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-white/10 hover:border-acc/40 font-mono text-[11px] sm:text-xs transition-all cursor-pointer whitespace-nowrap"
              >
                <Github size={13} className="shrink-0 text-slate-400 group-hover:text-white" />
                <span>Source Code</span>
              </a>
            )}
          </div>
          <Link
            href={`/projects/${project.slug}`}
            onClick={() => trackProjectClick(project.slug)}
            className="inline-flex items-center gap-1.5 font-mono text-[11px] sm:text-xs font-semibold text-slate-400 hover:text-acc transition-colors uppercase tracking-widest whitespace-nowrap ml-auto sm:ml-0"
          >
            <span>Case Study</span>
            <ArrowRight size={13} className="shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
}
