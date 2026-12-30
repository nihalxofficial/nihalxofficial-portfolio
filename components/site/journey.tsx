"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Briefcase, ChevronDown, Copy, Flag, GitBranch,
  GitCommitHorizontal, GraduationCap, MapPin,
} from "lucide-react";
import { Icon } from "@/components/ui/icon";
import type { Education as EducationEntry, Experience } from "@/lib/types";
import { formatMonth } from "@/lib/utils";

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

/* ─── Real GitHub contribution heatmap + recent commits ──────────────────
   Data: /api/github-activity (GitHub public contributions calendar +
   public Events API, cached 1h). No seeded/fake numbers. */
type GhDay = { date: string; level: number; count: number };
type GhCommit = { repo: string; message: string; sha: string; date: string; url: string };
type GhActivity = { total: number; days: GhDay[]; commits: GhCommit[]; profile: string };

function Heatmap() {
  const [data, setData] = useState<GhActivity | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/github-activity")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => live && setData(d))
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, []);

  // Group real days into week columns (Sun..Sat), last 53 weeks like GitHub.
  const weeks = useMemo(() => {
    if (!data) return [];
    const cols: (GhDay | null)[][] = [];
    let col: (GhDay | null)[] = Array(7).fill(null);
    for (const day of data.days) {
      const dow = new Date(day.date + "T00:00:00Z").getUTCDay();
      if (dow === 0 && col.some(Boolean)) { cols.push(col); col = Array(7).fill(null); }
      col[dow] = day;
    }
    if (col.some(Boolean)) cols.push(col);
    return cols.slice(-53);
  }, [data]);

  // Inline colours (not Tailwind opacity utilities) so cells always paint
  // clearly against the dark hud panel, whatever the theme vars do.
  const shade = ["#1b2740", "#0e4d63", "#07809e", "#00b8d9", "#00e5ff"];

  // One columns array for month labels + cells. While loading/failed,
  // weeks is empty, so render 53 blank columns; prev-month lookup must
  // read this same array (weeks[w - 1] was undefined -> prerender crash).
  const columns: (GhDay | null)[][] = weeks.length
    ? weeks
    : Array.from({ length: 53 }, () => Array(7).fill(null));

  return (
    <div className="hud p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <div className="font-mono text-[11px] text-acc uppercase tracking-widest">
            {"// github contribution activity"}
          </div>
          <div className="text-sm text-slate-300 mt-1">
            {data ? (
              <><b className="text-white font-display text-lg">{data.total.toLocaleString()}</b>{" "}
              contributions in the last year ·{" "}
              <a href={data.profile} target="_blank" rel="noreferrer" className="text-acc hover:underline">@nihalxofficial</a></>
            ) : failed ? (
              <>Live GitHub activity unavailable right now ·{" "}
              <a href="https://github.com/nihalxofficial" target="_blank" rel="noreferrer" className="text-acc hover:underline">view on GitHub</a></>
            ) : "Loading real GitHub activity…"}
          </div>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
          less{" "}
          {shade.map((s, i) => (
            <span key={i} className="w-3.5 h-3.5 rounded-sm border border-white/10" style={{ background: s }} />
          ))}{" "}
          more
        </div>
      </div>
      <div className="overflow-x-auto pb-2" data-lenis-prevent>
        <div className="min-w-[880px]">
          <div className="flex gap-[3px] mb-1.5 pl-9 font-mono text-[10px] text-slate-400">
            {columns.map((col, w) => {
              const first = (col as (GhDay | null)[]).find(Boolean);
              const prev = w > 0 ? columns[w - 1]?.find(Boolean) : null;
              const label = first && (!prev || first.date.slice(5, 7) !== prev.date.slice(5, 7))
                ? MONTHS[Number(first.date.slice(5, 7)) - 1] : "";
              return <span key={w} className="w-[13px] shrink-0 overflow-visible">{label}</span>;
            })}
          </div>
          <div className="flex gap-[3px]">
            <div className="flex w-9 shrink-0 flex-col gap-[3px] pr-1.5 text-right font-mono text-[9px] leading-[13px] text-slate-500">
              {["", "Mon", "", "Wed", "", "Fri", ""].map((d, i) => <span key={i} className="h-[13px]">{d}</span>)}
            </div>
            {columns.map((col, w) => (
              <div key={w} className="flex flex-col gap-[3px]">
                {(col as (GhDay | null)[]).map((day, d) => (
                  <span
                    key={d}
                    title={day ? `${day.count} contribution${day.count === 1 ? "" : "s"} on ${day.date}` : undefined}
                    style={{ background: shade[day?.level ?? 0] }}
                    className={`block w-[13px] h-[13px] rounded-[3px] border border-white/10 hover:scale-150 transition ${data ? "" : "animate-pulse"}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {data && data.commits.length > 0 && (
        <div className="mt-4 border-t border-white/10 pt-3">
          <div className="font-mono text-[11px] text-acc uppercase tracking-widest mb-2">{"// recent commits"}</div>
          <ul className="space-y-1.5">
            {data.commits.map((c) => (
              <li key={c.sha + c.repo} className="flex flex-wrap items-baseline gap-x-2 font-mono text-xs">
                <a href={c.url} target="_blank" rel="noreferrer" className="text-amber-300 hover:underline shrink-0">{c.sha}</a>
                <span className="text-slate-200 truncate max-w-full">{c.message}</span>
                <span className="text-slate-500">{c.repo} · {new Date(c.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ─── Type metadata ────────────────────────────────────────────────────── */
const TYPE_META = {
  work:      { icon: Briefcase,      color: "var(--acc)",  label: "work" },
  edu:       { icon: GraduationCap,  color: "var(--acc2)", label: "learning" },
  milestone: { icon: Flag,           color: "#fbbf24",     label: "milestone" },
} as const;

/** Map Experience status → commit type */
function toCommitType(entry: Experience): "work" | "edu" | "milestone" {
  if (entry.status === "current" || entry.employmentType?.toLowerCase().includes("edu")) return "work";
  return "work";
}

/* ─── Status badge config ──────────────────────────────────────────────── */
const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  current:   { label: "HEAD → Current", cls: "text-emerald-400 border-emerald-400/40 bg-emerald-400/15 animate-pulse" },
  ongoing:   { label: "Ongoing",        cls: "text-acc border-acc/40 bg-acc/10" },
  upcoming:  { label: "Upcoming",       cls: "text-amber-400 border-amber-400/40 bg-amber-400/10" },
  completed: { label: "Completed",      cls: "text-slate-500 border-white/10 bg-white/4" },
};

function period(entry: Experience): string {
  const start = formatMonth(entry.startDate) || entry.startDate;
  const end   = entry.isCurrent ? "Present" : formatMonth(entry.endDate) || entry.endDate;
  if (!start && !end) return "";
  return [start, end].filter(Boolean).join(" — ");
}

function shortHash(id: string) { return id.slice(-7); }

/* ─── Enhanced CommitCard (matches reference layout) ───────────────────── */
function CommitCard({
  entry,
  index,
  open,
  toggle,
}: {
  entry: Experience;
  index: number;
  open: boolean;
  toggle: () => void;
}) {
  const isCurrent = entry.status === "current" || entry.isCurrent;
  const status    = STATUS_CFG[entry.status] ?? STATUS_CFG.completed;
  const range     = period(entry);
  const hash      = shortHash(entry._id);
  const branch    = entry.employmentType || "employment";
  const typeMeta  = TYPE_META.work;

  return (
    <div
      className="relative pl-14 sm:pl-16 rise"
      style={{ animationDelay: `${index * 90}ms` }}
    >
      {/* Timeline node (lit dynamically by scroll-linked progress line) */}
      <span
        data-timeline-node
        data-active="false"
        style={{ ["--node-color" as string]: typeMeta.color }}
        className="timeline-node absolute left-0 top-4 w-10 h-10 rounded-full grid place-items-center bg-[#050a26] z-10"
      >
        <typeMeta.icon size={16} />
      </span>

      <div className={`hud hud-hover overflow-hidden ${isCurrent ? "ring-acc glow-sm" : ""}`}>
        <button onClick={toggle} className="w-full text-left p-4 sm:p-5 cursor-pointer">
          {/* Metadata row */}
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 text-amber-300">
              <GitCommitHorizontal size={12} />{hash}
            </span>
            <span className="flex items-center gap-1 px-2 py-0.5 rounded border border-acc/30 text-acc">
              <GitBranch size={11} />{branch}
            </span>
            {isCurrent && (
              <span className={`px-2 py-0.5 rounded-full border font-mono text-[10px] ${status.cls}`}>
                {status.label}
              </span>
            )}
            <span className="ml-auto text-slate-400">{range}</span>
          </div>

          {/* Role + org */}
          <div className="mt-3 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold">{entry.role}</h3>
              <div className="text-sm text-slate-400">@ {entry.organization}</div>
            </div>
            <ChevronDown
              size={18}
              className={`text-acc shrink-0 mt-1 transition-transform ${open ? "rotate-180" : ""}`}
            />
          </div>

          {/* Location */}
          {entry.location && (
            <div className="mt-2 font-mono text-xs text-slate-500 flex items-center gap-1">
              <MapPin size={10} /> {entry.location}
            </div>
          )}

          {/* Short preview when collapsed */}
          {!open && entry.description && (
            <div className="mt-2 font-mono text-xs text-slate-500">
              &gt; {entry.description.slice(0, 80)}{entry.description.length > 80 ? "…" : ""}
            </div>
          )}
        </button>

        {/* Expandable body: full description + responsibilities + chips */}
        {open && (
          <div className="fade px-4 sm:px-5 pb-5 border-t border-white/10 pt-4 space-y-3">
            {entry.description && (
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                {entry.description}
              </p>
            )}
            {entry.responsibilities.length > 0 && (
              <ul className="space-y-2">
                {entry.responsibilities.map((b) => (
                  <li key={b} className="flex gap-2 text-sm text-slate-300">
                    <span className="text-emerald-400 font-mono shrink-0">+</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
            {entry.technologies.length > 0 && (
              <div className="pt-1 flex flex-wrap gap-2">
                {entry.technologies.map((s) => (
                  <span key={s} className="font-mono text-[10.5px] px-2.5 py-0.5 rounded bg-acc/10 text-acc border border-acc/25">
                    {s}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Education Card ───────────────────────────────────────────────────── */
function EduCard({ entry, index }: { entry: EducationEntry; index: number }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      className="relative pl-14 sm:pl-16 rise"
      style={{ animationDelay: `${index * 90}ms` }}
    >
      <span
        data-timeline-node
        data-active="false"
        style={{ ["--node-color" as string]: "var(--acc2)" }}
        className="timeline-node absolute left-0 top-4 w-10 h-10 rounded-full grid place-items-center bg-[#050a26] z-10"
      >
        <GraduationCap size={16} />
      </span>

      <div className="hud hud-hover overflow-hidden">
        <button onClick={() => setExpanded(v => !v)} className="w-full text-left p-4 sm:p-5 cursor-pointer">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="flex items-center gap-1 px-2 py-0.5 rounded border border-acc2/30 text-acc2">
              <GraduationCap size={11} />{entry.field || "education"}
            </span>
            <span className="ml-auto text-slate-400">{entry.period}</span>
          </div>
          <div className="mt-3 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-bold">{entry.degree}</h3>
              <div className="text-sm text-slate-400">@ {entry.institution}</div>
            </div>
            <ChevronDown
              size={18}
              className={`text-acc2 shrink-0 mt-1 transition-transform ${expanded ? "rotate-180" : ""}`}
            />
          </div>
          {!expanded && entry.description && (
            <div className="mt-2 font-mono text-xs text-slate-500">
              &gt; {entry.description.slice(0, 80)}{entry.description.length > 80 ? "…" : ""}
            </div>
          )}
        </button>
        {expanded && (entry.description || entry.highlights.length > 0) && (
          <div className="fade px-4 sm:px-5 pb-5 border-t border-white/10 pt-4 space-y-3">
            {entry.description && (
              <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                {entry.description}
              </p>
            )}
            {entry.highlights.length > 0 && (
              <ul className="space-y-2">
                {entry.highlights.map((b) => (
                  <li key={b} className="flex gap-2 text-sm text-slate-300">
                    <span className="text-emerald-400 font-mono shrink-0">+</span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Main exported component ──────────────────────────────────────────── */
export function JourneySection({
  experience,
  education,
}: {
  experience: Experience[];
  education: EducationEntry[];
}) {
  const cleanEducation = useMemo(() => {
    return education
      .filter((e) => !/ssc|school/i.test(e.degree) && !/ssc/i.test(e.field))
      // Diploma started earliest, so it stays at the very bottom.
      .sort((a, b) => Number(/diploma/i.test(a.degree)) - Number(/diploma/i.test(b.degree)))
      .map((e) => {
        if (/diploma/i.test(e.degree) || /polytechnic/i.test(e.institution)) {
          return { ...e, period: "2023 - Present" };
        }
        return e;
      });
  }, [education]);

  const [openId, setOpenId] = useState<string>(experience[0]?._id ?? "");
  const timelineRef = useRef<HTMLDivElement>(null);
  const progressLineRef = useRef<HTMLDivElement>(null);

  // Smooth scroll-linked timeline progress line & node glow (zero React re-renders!)
  useEffect(() => {
    const container = timelineRef.current;
    const line = progressLineRef.current;
    if (!container || !line) return;

    const stage = document.getElementById("stage");
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const rect = container.getBoundingClientRect();
      const viewH = stage ? stage.clientHeight : window.innerHeight;
      const stageTop = stage ? stage.getBoundingClientRect().top : 0;
      // Reading line at ~62% down the viewport
      const triggerY = stageTop + viewH * 0.62;
      const total = Math.max(1, rect.height - 32);
      const progressed = triggerY - (rect.top + 16);
      const ratio = Math.max(0, Math.min(1, progressed / total));

      // Anchor at bottom: starts fully highlighted, drains top→bottom when scrolling down,
      // and refills bottom→top when scrolling back up.
      const remaining = 1 - ratio;
      line.style.transform = `scaleY(${remaining.toFixed(4)})`;

      const nodes = container.querySelectorAll<HTMLElement>("[data-timeline-node]");
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const nr = node.getBoundingClientRect();
        const nodeCenterY = nr.top + nr.height * 0.5;
        const active = nodeCenterY >= triggerY;
        const nextVal = active ? "true" : "false";
        if (node.dataset.active !== nextVal) {
          node.dataset.active = nextVal;
        }
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(update);
    };

    update();
    if (stage) stage.addEventListener("scroll", onScroll, { passive: true });
    else window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(onScroll);
      ro.observe(container);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      if (stage) stage.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [experience.length, cleanEducation.length, openId]);

  // Compute unique branches for repo stats
  const branches = new Set(experience.map((e) => e.employmentType || "employment")).size;

  return (
    <section id="journey" className="relative py-12">
      {/* View Header */}
      <div className="mb-6">
        <p className="eyebrow mb-2 font-mono text-xs text-acc">{"// my journey"}</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl font-bold">
            Experience <span className="text-grad">Timeline</span>
          </h2>
        </div>
      </div>

      {/* Heatmap */}
      <Heatmap />

      {/* Timeline + Sidepanels */}
      <div className="mt-6 grid xl:grid-cols-[1fr_320px] gap-6 items-start">
        {/* Main timeline */}
        <div>
          {/* Terminal command hint */}
          <div className="font-mono text-xs text-slate-400 mb-4 flex items-center gap-2 flex-wrap">
            <span className="text-emerald-400">➜</span>{" "}
            <span className="text-acc">~/career</span> git log --graph --oneline
            <button
              onClick={() => navigator.clipboard?.writeText("git log --graph --oneline")}
              aria-label="Copy command"
              className="text-slate-600 hover:text-acc cursor-pointer"
            >
              <Copy size={12} />
            </button>
          </div>

          <div ref={timelineRef} className="relative space-y-5">
            {/* Base dim rail */}
            <div className="absolute left-[19px] top-4 bottom-4 w-[2px] bg-white/10 rounded-full" />
            {/* Scroll-linked glowing progress line (bottom-anchored) */}
            <div
              ref={progressLineRef}
              style={{ transform: "scaleY(1)", transformOrigin: "bottom" }}
              className="absolute left-[19px] top-4 bottom-4 w-[2px] rounded-full bg-gradient-to-b from-acc via-acc2 to-acc shadow-[0_0_12px_var(--acc)] will-change-transform"
            />

            {/* Work experience entries */}
            {experience.map((entry, i) => (
              <CommitCard
                key={entry._id}
                entry={entry}
                index={i}
                open={openId === entry._id}
                toggle={() => setOpenId(openId === entry._id ? "" : entry._id)}
              />
            ))}

            {/* Education entries */}
            {cleanEducation.map((entry, i) => (
              <EduCard key={entry._id} entry={entry} index={i} />
            ))}

          </div>
        </div>

        {/* Sidepanels */}
        <div className="space-y-5 xl:sticky xl:top-6">
          {/* Repo stats */}
          <div className="hud p-5">
            <div className="font-mono text-[11px] text-acc uppercase tracking-widest mb-3">{"// repo stats"}</div>
            {[
              ["Timeline entries", experience.length + cleanEducation.length],
              ["Branches",         branches],
              ["Years coding",     "2+"],
              ["Merge conflicts",  "resolved ✓"],
            ].map(([k, v]) => (
              <div key={k as string} className="flex justify-between py-2 border-b border-dashed border-white/10 last:border-0 text-sm">
                <span className="text-slate-400">{k}</span>
                <span className="font-mono text-acc">{v}</span>
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="hud p-5">
            <div className="font-mono text-[11px] text-acc uppercase tracking-widest mb-3">{"// legend"}</div>
            <div className="space-y-2.5 text-sm">
              {(Object.values(TYPE_META) as { icon: React.ElementType; color: string; label: string }[]).map((m) => (
                <div key={m.label} className="flex items-center gap-3">
                  <span
                    className="w-7 h-7 rounded-full grid place-items-center"
                    style={{ border: `2px solid ${m.color}`, color: m.color }}
                  >
                    <m.icon size={13} />
                  </span>
                  <span className="capitalize text-slate-300">{m.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Current Focus */}
          <div className="hud p-5">
            <div className="font-mono text-[11px] text-acc uppercase tracking-widest mb-3">{"// current focus"}</div>
            <ul className="space-y-2 text-xs text-slate-300 font-mono">
              {[
                "Full-Stack Next.js & Express apps",
                "System design & DSA fundamentals",
                "Server & Database Management",
                "Cross-Platform Apps Development",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="text-acc shrink-0 mt-0.5">▹</span>
                  <span className="leading-snug">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Availability / Status */}
          <div className="hud p-5">
            <div className="font-mono text-[11px] text-acc uppercase tracking-widest mb-2.5">{"// status"}</div>
            <div className="flex items-center gap-2 text-sm text-white font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              Open to remote & freelance roles
            </div>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">
              Based in Bangladesh (GMT+6). Available for full-stack product builds, API architecture, and long-term collaboration.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Legacy export — kept for backward compat ─────────────────────────── */
export function JourneyTimeline({ experience }: { experience: Experience[] }) {
  const [openId, setOpenId] = useState<string>(experience[0]?._id ?? "");
  return (
    <div className="relative space-y-5 mt-6">
      <div className="absolute left-[19px] top-4 bottom-4 w-[2px] bg-gradient-to-b from-acc via-acc2 to-transparent opacity-60" />
      {experience.map((entry, i) => (
        <CommitCard
          key={entry._id}
          entry={entry}
          index={i}
          open={openId === entry._id}
          toggle={() => setOpenId(openId === entry._id ? "" : entry._id)}
        />
      ))}
    </div>
  );
}
