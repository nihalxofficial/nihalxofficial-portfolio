"use client";

import Lenis from "lenis";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ADMIN_BASE } from "@/lib/admin-routes";

interface LenisScrollToOptions {
  offset?: number;
  duration?: number;
  immediate?: boolean;
  lock?: boolean;
}

interface LenisContextValue {
  lenis: Lenis | null;
  scrollTo: (target: string | number | HTMLElement, options?: LenisScrollToOptions) => void;
}

const LenisContext = createContext<LenisContextValue>({
  lenis: null,
  scrollTo: () => {},
});

/**
 * Access the global Lenis smooth-scroll instance and programmatic scrollTo helper.
 */
export const useLenis = () => useContext(LenisContext);

const ANCHOR_ALIASES: Record<string, string> = {
  "#projects": "#showcase",
};

function resolveAnchor(target: string): string {
  return ANCHOR_ALIASES[target] ?? target;
}

/**
 * Programmatic helper usable outside React component trees.
 */
export function scrollToTarget(
  target: string | number | HTMLElement,
  options?: LenisScrollToOptions
) {
  const normalised = typeof target === "string" ? resolveAnchor(target) : target;
  const globalLenis = (typeof window !== "undefined"
    ? (window as unknown as { lenis?: Lenis }).lenis
    : undefined);

  if (globalLenis) {
    globalLenis.scrollTo(normalised, {
      offset: options?.offset ?? -20,
      duration: options?.duration ?? 1.05,
      immediate: options?.immediate ?? false,
      lock: options?.lock ?? false,
    });
    return;
  }

  if (typeof normalised === "number") {
    const stage = document.getElementById("stage");
    if (stage) stage.scrollTo({ top: normalised, behavior: "smooth" });
    else window.scrollTo({ top: normalised, behavior: "smooth" });
  } else {
    const el = typeof normalised === "string" ? document.querySelector(normalised) : normalised;
    if (el) (el as HTMLElement).scrollIntoView({ behavior: "smooth" });
  }
}

/**
 * Fresh, zero-lag Lenis v1 smooth-scroll provider.
 *
 * Uses a single controlled rAF loop, keeps `ResizeObserver` synced so dynamic
 * sections never cause stale scroll limits, and explicitly disables native CSS
 * `scroll-behavior: smooth` on the active container so nothing fights Lenis.
 */
export function SmoothScroll({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = Boolean(pathname?.startsWith(ADMIN_BASE));
  const [lenisInstance, setLenisInstance] = useState<Lenis | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (isAdmin) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const stage = document.getElementById("stage");
    const content = stage
      ? document.getElementById("stage-content") ||
        (stage.firstElementChild as HTMLElement | null) ||
        stage
      : undefined;

    // Ensure native smooth scroll never competes with Lenis
    const prevBehavior = stage ? stage.style.scrollBehavior : "";
    if (stage) stage.style.scrollBehavior = "auto";

    const lenis = new Lenis({
      ...(stage ? { wrapper: stage, content, eventsTarget: stage } : {}),
      lerp: 0.085,
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.0,
      syncTouch: false,
      infinite: false,
      autoRaf: false,
      anchors: false,
      prevent: (node: HTMLElement) =>
        node.hasAttribute("data-lenis-prevent") ||
        Boolean(node.closest("[data-lenis-prevent]")),
    });

    lenisRef.current = lenis;
    setLenisInstance(lenis);
    (window as unknown as { lenis?: Lenis }).lenis = lenis;

    // Single crisp rAF loop
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    // Keep Lenis bounds accurate when dynamic content/images load
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => lenis.resize());
      if (stage) ro.observe(stage);
      if (content) ro.observe(content);
    }

    return () => {
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      lenis.destroy();
      if (stage) stage.style.scrollBehavior = prevBehavior;
      lenisRef.current = null;
      setLenisInstance(null);
      if ((window as unknown as { lenis?: Lenis }).lenis === lenis) {
        delete (window as unknown as { lenis?: Lenis }).lenis;
      }
    };
  }, [isAdmin, pathname]);

  const scrollTo = useCallback(
    (target: string | number | HTMLElement, options?: LenisScrollToOptions) => {
      const scrollWith = (selector: string | number | HTMLElement) => {
        if (lenisRef.current) {
          lenisRef.current.scrollTo(selector, {
            offset: options?.offset ?? -20,
            duration: options?.duration ?? 1.05,
            immediate: options?.immediate ?? false,
            lock: options?.lock ?? false,
          });
        } else {
          scrollToTarget(selector, options);
        }
      };

      if (typeof target === "string" && target.startsWith("#")) {
        const selector = resolveAnchor(target);
        const exists =
          typeof document !== "undefined" && Boolean(document.querySelector(selector));
        if (exists) {
          scrollWith(selector);
          return;
        }
        if (pathname && pathname !== "/") router.push(`/${selector}`);
        return;
      }

      scrollWith(target);
    },
    [pathname, router]
  );

  return (
    <LenisContext.Provider value={{ lenis: lenisInstance, scrollTo }}>
      {children}
    </LenisContext.Provider>
  );
}
