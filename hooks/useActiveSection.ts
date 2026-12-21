"use client";

import { useEffect, useRef, useState } from "react";

// The projects block renders as `id="showcase"`, so a `#projects` nav link watches
// that element to stay highlighted. Keep nav on one of the two and this is moot.
const SECTION_ELEMENT_ID: Record<string, string> = {
  "#projects": "showcase",
};

/**
 * Tracks which `#anchor` section the visitor is looking at.
 *
 * Uses IntersectionObserver with the `#stage` scroll container as root,
 * since `body { overflow: hidden }` and all scrolling happens inside `#stage`.
 * Reports the nav href (not the raw element id) so `activeSection === item.href`
 * always matches, whichever alias form the saved navigation uses.
 */
export function useActiveSection(hrefs: string[]): string {
  const [active, setActive] = useState("");
  const key = hrefs.join("|");
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const anchors = key.split("|").filter((href) => href.startsWith("#"));

    // Resolve each href to the element to observe, keeping a back-map to the href.
    const hrefByElementId = new Map<string, string>();
    const targets: HTMLElement[] = [];
    for (const href of anchors) {
      const el = document.getElementById(SECTION_ELEMENT_ID[href] ?? href.slice(1));
      if (el && !hrefByElementId.has(el.id)) {
        hrefByElementId.set(el.id, href);
        targets.push(el);
      }
    }

    if (targets.length === 0) return;

    const stage = document.getElementById("stage");
    const compute = () => {
      const rootTop = stage?.getBoundingClientRect().top ?? 0;
      const rootH = stage?.clientHeight ?? window.innerHeight;
      const line = rootTop + Math.min(160, rootH * 0.4);
      let current = targets[0];
      for (const el of targets) {
        if (el.getBoundingClientRect().top <= line) current = el;
      }
      const href = current ? hrefByElementId.get(current.id) : undefined;
      if (href) setActive(href);
    };
    compute();
    const raf = () => requestAnimationFrame(compute);
    stage?.addEventListener("scroll", raf, { passive: true });
    window.addEventListener("resize", raf);
    cleanupRef.current = () => {
      stage?.removeEventListener("scroll", raf);
      window.removeEventListener("resize", raf);
    };

    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [key]);

  return active;
}
