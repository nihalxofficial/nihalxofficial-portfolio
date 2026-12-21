"use client";

import { useEffect, useRef, useState } from "react";

// The projects block renders as `id="showcase"`, so a `#projects` nav link watches
// that element to stay highlighted. Keep nav on one of the two and this is moot.
const SECTION_ELEMENT_ID: Record<string, string> = {
  "#projects": "showcase",
};

/**
 * Tracks which `#anchor` section the visitor is looking at with ZERO layout reflow on scroll.
 *
 * Pre-caches every section's top offset relative to `#stage` whenever sizes change
 * (via ResizeObserver), then compares `stage.scrollTop` against those cached numbers
 * inside a single rAF-deduplicated scroll handler.
 */
export function useActiveSection(hrefs: string[]): string {
  const [active, setActive] = useState("");
  const key = hrefs.join("|");
  const activeRef = useRef("");

  useEffect(() => {
    const anchors = key.split("|").filter((href) => href.startsWith("#"));
    const stage = document.getElementById("stage");
    const content = document.getElementById("stage-content");

    const entries: Array<{ el: HTMLElement; href: string }> = [];
    const seen = new Set<string>();
    for (const href of anchors) {
      const el = document.getElementById(SECTION_ELEMENT_ID[href] ?? href.slice(1));
      if (el && !seen.has(el.id)) {
        seen.add(el.id);
        entries.push({ el, href });
      }
    }

    if (entries.length === 0) return;

    // Cached offsetTops relative to #stage (computed outside scroll loop)
    let offsets: Array<{ top: number; href: string }> = [];
    let threshold = 160;

    const measure = () => {
      const stageTop = stage ? stage.getBoundingClientRect().top : 0;
      const stageScroll = stage ? stage.scrollTop : window.scrollY;
      const rootH = stage ? stage.clientHeight : window.innerHeight;
      threshold = Math.min(180, rootH * 0.35);

      offsets = entries.map(({ el, href }) => ({
        top: el.getBoundingClientRect().top - stageTop + stageScroll,
        href,
      }));
      offsets.sort((a, b) => a.top - b.top);
    };

    const compute = () => {
      const scrollTop = stage ? stage.scrollTop : window.scrollY;
      const line = scrollTop + threshold;
      let current = offsets[0]?.href ?? "";
      for (let i = 0; i < offsets.length; i++) {
        if (offsets[i].top <= line) {
          current = offsets[i].href;
        } else {
          break;
        }
      }
      if (current && current !== activeRef.current) {
        activeRef.current = current;
        setActive(current);
      }
    };

    measure();
    compute();

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        compute();
      });
    };

    const onResize = () => {
      measure();
      compute();
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(onResize);
      if (stage) ro.observe(stage);
      if (content) ro.observe(content);
    }

    if (stage) {
      stage.addEventListener("scroll", onScroll, { passive: true });
    } else {
      window.addEventListener("scroll", onScroll, { passive: true });
    }
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      if (stage) stage.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [key]);

  return active;
}
