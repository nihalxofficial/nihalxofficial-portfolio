"use client";

import { useEffect, useState } from "react";
import { SiteBackground } from "@/components/site/site-background";

const ACCENT_COLORS: Record<string, [string, string]> = {
  cyan: ["#00e5ff", "#7c4dff"],
  emerald: ["#22ff9c", "#00b8ff"],
  magenta: ["#ff4ecd", "#7c4dff"],
  amber: ["#ffb020", "#ff4d6d"],
};

/**
 * Client wrapper that hydrates the visitor's active accent color and renders
 * the unified SiteBackground across loading, 404, auth, and boot screens.
 */
export function DynamicSiteBackground() {
  const [colors, setColors] = useState<[string, string]>(["#00e5ff", "#7c4dff"]);

  useEffect(() => {
    const sync = () => {
      try {
        const saved =
          localStorage.getItem("portfolio_accent") || localStorage.getItem("accent");
        if (saved && ACCENT_COLORS[saved]) {
          setColors(ACCENT_COLORS[saved]);
        }
      } catch {}
    };

    sync();
    const onAccentChange = (e: Event) => {
      const id = (e as CustomEvent).detail as string | undefined;
      if (id && ACCENT_COLORS[id]) {
        setColors(ACCENT_COLORS[id]);
      } else {
        sync();
      }
    };
    window.addEventListener("portfolio_accent_change", onAccentChange);
    return () => window.removeEventListener("portfolio_accent_change", onAccentChange);
  }, []);

  return <SiteBackground accent={colors[0]} secondaryAccent={colors[1]} />;
}
