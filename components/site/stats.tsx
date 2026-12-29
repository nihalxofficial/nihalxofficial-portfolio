"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useInView } from "framer-motion";
import { Icon } from "@/components/ui/icon";
import { StatValue } from "@/components/site/stat-value";
import type { SectionMeta, Statistic } from "@/lib/types";

/* ─── Seeded SVG Mini Sparkline Curve ──────────────────────────────────── */
function Sparkline({ seed, color = "var(--acc)" }: { seed: number; color?: string }) {
  const points = useMemo(() => {
    const pts: number[] = [];
    let current = 20 + (seed % 30);
    for (let i = 0; i < 9; i++) {
      current = Math.max(8, Math.min(42, current + (((seed * (i + 1) * 17) % 21) - 9)));
      pts.push(current);
    }
    pts[pts.length - 1] = 40; // end high
    return pts;
  }, [seed]);

  const path = points
    .map((y, i) => `${i === 0 ? "M" : "L"} ${(i * 120) / (points.length - 1)} ${50 - y}`)
    .join(" ");

  const area = `${path} L 120 50 L 0 50 Z`;

  return (
    <svg viewBox="0 0 120 50" className="w-24 h-9 overflow-visible opacity-75">
      <defs>
        <linearGradient id={`spark-${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${seed})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/* ─── Segmented Power Level Bar ────────────────────────────────────────── */
function MetricBar({ filled = 8, total = 10 }: { filled?: number; total?: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => {
      setCount(filled);
    }, 150);
    return () => clearTimeout(t);
  }, [inView, filled]);

  return (
    <div ref={ref} className="flex gap-[3px] items-center">
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={`h-1.5 w-2 rounded-xs transition-all duration-500 ${
            i < count ? "bg-acc shadow-[0_0_5px_var(--acc)] opacity-100" : "bg-white/10 opacity-40"
          }`}
          style={{ transitionDelay: `${i * 45}ms` }}
        />
      ))}
    </div>
  );
}

/* ─── Stats Main Component ────────────────────────────────────────────── */
export function Stats({
  statistics,
  technologiesCount,
  section,
  index,
}: {
  statistics: Statistic[];
  technologiesCount: number;
  section?: SectionMeta;
  index: number;
}) {
  // Add real non-fake stat card (Technologies & Tools, counted from the
  // visible skills list) placed BEFORE "Learning Never Stops"
  const enhancedStats = useMemo(() => {
    const list = [...statistics];

    const techStat: Statistic = {
      _id: "stat-tech-stack",
      value: String(technologiesCount),
      label: "Technologies & Tools",
      description: "Modern languages, frameworks & databases",
      icon: "Cpu",
      order: 3,
      isVisible: true,
    };

    // Find "Learning Never Stops" or infinity stat
    const learningIdx = list.findIndex(
      (s) =>
        s.label?.toLowerCase().includes("learning") ||
        s.value === "∞" ||
        s.value?.toLowerCase().includes("infinity")
    );

    if (learningIdx !== -1) {
      // Insert right before "Learning Never Stops"
      list.splice(learningIdx, 0, techStat);
    } else {
      list.push(techStat);
    }

    return list;
  }, [statistics, technologiesCount]);

  if (enhancedStats.length === 0) return null;

  return (
    <section id="stats" className="relative py-12">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="eyebrow mb-2 font-mono text-xs text-acc">
            {"// system telemetry · developer metrics"}
          </p>
          <h2 className="text-3xl font-bold">
            {section?.heading ? (
              <>
                {section.heading.split(" ").slice(0, -1).join(" ")}{" "}
                <span className="text-grad">{section.heading.split(" ").slice(-1)[0]}</span>
              </>
            ) : (
              <>Numbers <span className="text-grad">Speak</span></>
            )}
          </h2>
          {section?.description && (
            <p className="text-slate-400 text-sm mt-1 max-w-xl">
              {section.description}
            </p>
          )}
        </div>

        {/* Live Status Signal Badge */}
        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="px-3 py-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 text-emerald-300 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]" />
            LIVE TELEMETRY
          </span>
          <span className="text-slate-500 hidden sm:inline">CH-404 · ACTIVE</span>
        </div>
      </div>

      {/* Primary Statistics HUD Grid (Cards with sparklines, icons, and segment bars) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {enhancedStats.map((stat, i) => {
          const filledPips = 7 + (i % 4);
          return (
            <div
              key={stat._id}
              className="hud hud-hover group p-5 flex flex-col justify-between transition-all duration-300 relative overflow-hidden"
            >
              {/* Top Row: Icon + Sparkline */}
              <div className="flex items-start justify-between gap-2">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-acc/10 ring-acc text-acc group-hover:glow transition-all">
                  <Icon name={stat.icon} className="h-5 w-5" />
                </span>
                <Sparkline seed={i * 29 + 13} color="var(--acc)" />
              </div>

              {/* Number + Label */}
              <div className="mt-4">
                <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white group-hover:text-grad transition-colors">
                  <StatValue value={stat.value} />
                </div>
                <div className="text-sm font-semibold text-slate-200 mt-1">
                  {stat.label}
                </div>
                {stat.description && (
                  <p className="text-xs text-slate-400 mt-1 leading-snug line-clamp-2">
                    {stat.description}
                  </p>
                )}
              </div>

              {/* Bottom Row: Micro Metric Bar + Tag */}
              <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
                <MetricBar filled={filledPips} total={10} />
                <span className="font-mono text-[9.5px] uppercase tracking-wider text-acc/80">
                  METRIC_0{i + 1}
                </span>
              </div>
            </div>
          );
        })}
      </div>

    </section>
  );
}
