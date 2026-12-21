"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Fade-and-rise on first scroll into view.
 * Uses `#stage` as the IntersectionObserver root since `body { overflow: hidden }`
 * and all scrolling happens inside the `#stage` div.
 * Animates once, respects reduced motion through the CSS media query.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const stage = document.getElementById("stage");
    // Already on screen (anchor jump / short viewport): show immediately,
    // never depend on the observer firing for tall wrappers.
    const r = element.getBoundingClientRect();
    const root = stage?.getBoundingClientRect();
    const top = root?.top ?? 0, bottom = root?.bottom ?? window.innerHeight;
    if (r.bottom > top && r.top < bottom) { setVisible(true); return; }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        }
      },
      { root: stage ?? null, rootMargin: "0px 0px 25% 0px", threshold: 0 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn("reveal", visible && "visible", className)}
      style={{ transitionDelay: delay ? `${delay}ms` : undefined }}
    >
      {children}
    </div>
  );
}
