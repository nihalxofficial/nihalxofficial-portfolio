"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FolderCode,
  Github,
  Play,
  Sparkles,
  Zap,
} from "lucide-react";
import type { Project } from "@/lib/types";
import { projectCategories } from "@/lib/categories";
import { AnimatedProgressBar, AnimatedNumber } from "@/components/ui/animated-progress";
import { SkillIcon } from "@/components/site/skills";
import { ImageLightbox, type LightboxState } from "@/components/site/image-lightbox";

/* ─── Status Config ───────────────────────────────────────────────────── */
const STATUS_CONFIG: Record<
  string,
  { label: string; progress: number; cls: string; dotCls: string }
> = {
  Live: {
    label: "Live",
    progress: 100,
    cls: "text-emerald-300 border-emerald-400/40 bg-emerald-400/10",
    dotCls: "bg-emerald-400",
  },
  "In Progress": {
    label: "In Progress",
    progress: 78,
    cls: "text-amber-300 border-amber-400/40 bg-amber-400/10",
    dotCls: "bg-amber-400",
  },
};

/* ─── Main ProjectDetailView Client Component ──────────────────────────── */
export function ProjectDetailView({
  project,
  related = [],
}: {
  project: Project;
  related: Project[];
}) {
  const screenshots = useMemo(() => {
    const list = [project.thumbnailUrl, ...project.screenshots].filter(Boolean);
    return Array.from(new Set(list));
  }, [project.thumbnailUrl, project.screenshots]);

  const [activeImage, setActiveImage] = useState<string>(
    screenshots[0] || project.thumbnailUrl || ""
  );
  const [lightbox, setLightbox] = useState<LightboxState>(null);

  const statusKey = project.isPublished ? "Live" : "In Progress";
  const statusInfo = STATUS_CONFIG[statusKey] || STATUS_CONFIG.Live;
  const year = project.createdAt ? new Date(project.createdAt).getFullYear() : 2025;
  const categories = projectCategories(project);

  // Show a dedicated overview section when description adds detail beyond shortDescription
  const hasSeparateOverview = Boolean(
    project.description &&
      project.shortDescription &&
      project.description.trim() !== project.shortDescription.trim()
  );

  const currentIndex = related.findIndex((p) => p.slug === project.slug);
  const prevProject =
    related.length > 0
      ? related[(currentIndex - 1 + related.length) % related.length]
      : null;
  const nextProject =
    related.length > 0 ? related[(currentIndex + 1) % related.length] : null;

  const hasActions = Boolean(
    project.liveUrl ||
      project.downloadUrl?.trim() ||
      project.sourceUrl ||
      project.documentationUrl ||
      project.videoUrl
  );

  return (
    <article className="container-page py-6 w-full max-w-full overflow-hidden">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-white/5 min-w-0">
        <Link
          href="/#showcase"
          className="inline-flex items-center gap-2 font-mono text-xs text-slate-400 hover:text-acc transition-colors whitespace-nowrap"
        >
          <ArrowLeft size={14} strokeWidth={1.75} />
          Back to projects
        </Link>
        <div className="flex items-center gap-2.5 font-mono text-xs text-slate-500 min-w-0">
          <span className="text-slate-300 truncate max-w-[200px] sm:max-w-xs">{project.slug}</span>
          <span className="text-slate-700">·</span>
          <span className="text-acc truncate">{categories.join(" · ")}</span>
        </div>
      </div>

      {/* Balanced Top Hero: Showcase + Core Project Dossier (equal height) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6 lg:gap-8 items-stretch w-full min-w-0">
        {/* Left: Visual Showcase Browser Frame */}
        <div className="hud overflow-hidden min-w-0 w-full flex flex-col h-full">
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/10 bg-white/[0.02] shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/70 shrink-0" />
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/70 shrink-0" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70 shrink-0" />
            <span className="ml-auto font-mono text-[11px] text-slate-400 truncate max-w-[220px] sm:max-w-xs">
              {project.liveUrl || `/${project.slug}`}
            </span>
          </div>

          <button
            type="button"
            disabled={!activeImage}
            onClick={() =>
              setLightbox({
                images: screenshots,
                index: Math.max(0, screenshots.indexOf(activeImage)),
                title: project.title,
              })
            }
            aria-label={`View ${project.title} image`}
            className="relative block flex-1 aspect-[16/10] lg:aspect-auto lg:min-h-[360px] w-full bg-[#050a24] overflow-hidden cursor-zoom-in text-left"
          >
            {activeImage ? (
              <Image
                src={activeImage}
                alt={project.title}
                fill
                priority
                className="object-cover object-top transition-transform duration-500"
                sizes="(max-width: 1024px) 100vw, 56vw"
              />
            ) : (
              <div className="grid h-full place-items-center">
                <FolderCode size={48} className="text-acc/30" />
              </div>
            )}
          </button>

          {screenshots.length > 1 && (
            <div className="flex gap-2 p-3 overflow-x-auto no-scrollbar border-t border-white/5 bg-[#03050f]/80 shrink-0">
              {screenshots.map((shot, idx) => (
                <button
                  key={shot}
                  type="button"
                  onClick={() => {
                    setActiveImage(shot);
                    setLightbox({ images: screenshots, index: idx, title: project.title });
                  }}
                  className={`relative w-20 h-12 rounded-md overflow-hidden shrink-0 border transition-colors ${
                    activeImage === shot
                      ? "border-acc ring-1 ring-acc/60"
                      : "border-white/10 opacity-65 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={shot}
                    alt={`${project.title} screenshot ${idx + 1}`}
                    fill
                    className="object-cover object-top"
                    sizes="80px"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Clean Core Details & Actions Card */}
        <div className="hud !bg-[#050a24]/95 p-5 sm:p-6 min-w-0 w-full h-full flex flex-col gap-5">
          {/* Header Row */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-acc truncate">
                {categories.join(" · ")} · {year}
              </span>
              <span
                className={`font-mono text-[10px] px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 shrink-0 ${statusInfo.cls}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusInfo.dotCls}`} />
                {statusInfo.label}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight break-words">
              {project.title}
            </h1>

            <p className="text-slate-300 text-sm leading-relaxed break-words">
              {hasSeparateOverview
                ? project.shortDescription
                : project.description || project.shortDescription}
            </p>
          </div>

          {/* Release Readiness Bar */}
          <div className="p-3.5 rounded-lg border border-white/10 bg-white/[0.02] space-y-2">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-slate-400">Release readiness</span>
              <span className={project.isPublished ? "text-emerald-400" : "text-amber-400"}>
                <AnimatedNumber value={statusInfo.progress} suffix="%" /> · {statusInfo.label}
              </span>
            </div>
            <AnimatedProgressBar
              value={statusInfo.progress}
              className="h-1.5 bg-white/5 border border-white/10 p-[1px]"
              barClassName={
                project.isPublished
                  ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                  : "bg-gradient-to-r from-amber-500 to-yellow-400"
              }
            />
          </div>

          {/* Tech Stack */}
          {project.techStack.length > 0 && (
            <div className="space-y-2.5 min-w-0">
              <div className="font-mono text-[11px] text-slate-400">Tech stack</div>
              <div className="flex flex-wrap gap-1.5">
                {project.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="font-mono text-[11px] px-2.5 py-1 rounded-md bg-acc/10 text-acc border border-acc/25 inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <SkillIcon
                      name={tech}
                      className="w-3.5 h-3.5 text-current shrink-0"
                      size={13}
                    />
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons — kept cleanly in one row with safe wrapping */}
          {hasActions && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary inline-flex flex-1 min-w-[116px] justify-center items-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs sm:text-sm whitespace-nowrap"
                >
                  <span>Live site</span>
                  <ExternalLink size={14} className="shrink-0" />
                </a>
              )}
              {project.downloadUrl?.trim() && (
                <a
                  href={project.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="btn-primary inline-flex flex-1 min-w-[116px] justify-center items-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs sm:text-sm whitespace-nowrap"
                >
                  <Download size={14} className="shrink-0" />
                  <span>Download</span>
                </a>
              )}
              {project.sourceUrl && (
                <a
                  href={project.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost inline-flex flex-1 min-w-[100px] justify-center items-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs sm:text-sm whitespace-nowrap"
                >
                  <Github size={14} className="shrink-0" />
                  <span>Source</span>
                </a>
              )}
              {project.documentationUrl && (
                <a
                  href={project.documentationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost inline-flex flex-1 min-w-[92px] justify-center items-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs sm:text-sm whitespace-nowrap"
                >
                  <BookOpen size={14} className="shrink-0" />
                  <span>Docs</span>
                </a>
              )}
              {project.videoUrl && (
                <a
                  href={project.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost inline-flex flex-1 min-w-[92px] justify-center items-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs sm:text-sm whitespace-nowrap"
                >
                  <Play size={14} className="shrink-0" />
                  <span>Video</span>
                </a>
              )}
            </div>
          )}

          {/* Prev / Next Project Switcher */}
          {(prevProject || nextProject) && (
            <div className="flex items-center justify-between gap-4 pt-3 mt-auto border-t border-white/10 min-w-0 text-xs font-mono">
              {prevProject ? (
                <Link
                  href={`/projects/${prevProject.slug}`}
                  className="text-slate-400 hover:text-acc flex items-center gap-1 transition-colors truncate max-w-[46%]"
                >
                  <ChevronLeft size={14} className="shrink-0" />
                  <span className="truncate">{prevProject.title || prevProject.slug}</span>
                </Link>
              ) : (
                <div />
              )}
              {nextProject && (
                <Link
                  href={`/projects/${nextProject.slug}`}
                  className="text-slate-400 hover:text-acc flex items-center gap-1 transition-colors truncate max-w-[46%] ml-auto justify-end"
                >
                  <span className="truncate">{nextProject.title || nextProject.slug}</span>
                  <ChevronRight size={14} className="shrink-0" />
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Detailed Overview (only when longer/distinct from shortDescription) */}
      {hasSeparateOverview && (
        <section className="mt-8 hud p-5 sm:p-6 min-w-0">
          <h2 className="font-mono text-xs text-acc mb-2.5">Project overview</h2>
          <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed max-w-4xl break-words">
            {project.description}
          </p>
        </section>
      )}

      {/* Key Features & Capabilities */}
      {project.features.length > 0 && (
        <section className="mt-8 min-w-0">
          <h2 className="font-mono text-xs text-acc mb-3">Key features & capabilities</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0">
            {project.features.map((feature) => (
              <div
                key={feature}
                className="hud hud-hover p-4 flex items-start gap-2.5 min-w-0"
              >
                <span className="text-acc shrink-0 mt-0.5 leading-none">▹</span>
                <span className="text-sm text-slate-300 leading-snug break-words">{feature}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Challenges & Future Roadmap */}
      {(project.challenges || project.improvements) && (
        <section
          className={`mt-8 grid gap-4 min-w-0 ${
            project.challenges && project.improvements ? "sm:grid-cols-2" : "grid-cols-1"
          }`}
        >
          {project.challenges && (
            <div className="hud p-5 min-w-0">
              <h2 className="font-mono text-xs text-acc mb-2 flex items-center gap-1.5">
                <Zap size={14} strokeWidth={1.75} />
                Challenges solved
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed break-words">
                {project.challenges}
              </p>
            </div>
          )}
          {project.improvements && (
            <div className="hud p-5 min-w-0">
              <h2 className="font-mono text-xs text-acc mb-2 flex items-center gap-1.5">
                <Sparkles size={14} strokeWidth={1.75} />
                Future roadmap
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed break-words">
                {project.improvements}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Related Projects Showcase */}
      {related.length > 0 && (
        <section className="mt-14 pt-10 border-t border-white/10 w-full min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-6 min-w-0">
            <div>
              <p className="font-mono text-xs text-acc mb-1">Explore related</p>
              <h2 className="text-2xl font-bold font-display text-white">More projects</h2>
            </div>
            <Link
              href="/#showcase"
              className="font-mono text-xs text-slate-400 hover:text-acc transition-colors whitespace-nowrap"
            >
              View all projects ↗
            </Link>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 min-w-0">
            {related.slice(0, 3).map((item) => (
              <Link
                key={item._id}
                href={`/projects/${item.slug}`}
                className="hud hud-hover group overflow-hidden block min-w-0"
              >
                {item.thumbnailUrl && (
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <Image
                      src={item.thumbnailUrl}
                      alt={item.title}
                      fill
                      className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
                      sizes="(max-width: 640px) 100vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#050a24] via-transparent to-transparent" />
                    <span className="absolute top-2.5 left-2.5 font-mono text-[10px] px-2 py-0.5 rounded-full bg-black/65 border border-white/15 text-slate-200">
                      {projectCategories(item).join(" · ")}
                    </span>
                  </div>
                )}
                <div className="p-4 min-w-0">
                  <h3 className="font-display font-bold text-white group-hover:text-acc transition-colors truncate">
                    {item.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                    {item.shortDescription}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <ImageLightbox
        state={lightbox}
        onClose={() => setLightbox(null)}
        onIndexChange={(index) => {
          setLightbox((s) => (s ? { ...s, index } : s));
          if (screenshots[index]) setActiveImage(screenshots[index]);
        }}
      />
    </article>
  );
}
