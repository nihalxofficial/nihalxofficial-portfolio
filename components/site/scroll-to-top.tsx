"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { useAiChat } from "@/components/site/ai-chat-context";
import { useLenis } from "@/components/providers/smooth-scroll";

/**
 * Floating "Back to Top" button in the bottom-right corner.
 * Sits directly above the AI Chatbot button without any overlap.
 * rAF-throttled scroll listener with ref guard for zero unnecessary re-renders.
 */
export function ScrollToTop() {
  const [visible, setVisible] = useState(false);
  const visibleRef = useRef(false);
  const { isOpen } = useAiChat();
  const { scrollTo } = useLenis();

  useEffect(() => {
    const stage = document.getElementById("stage");
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollTop = stage ? stage.scrollTop : window.scrollY;
      const next = scrollTop > 260;
      if (next !== visibleRef.current) {
        visibleRef.current = next;
        setVisible(next);
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(update);
    };

    update();
    if (stage) {
      stage.addEventListener("scroll", onScroll, { passive: true });
    } else {
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (stage) stage.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const scrollToTop = () => {
    scrollTo(0, { duration: 1.1 });
  };

  if (!visible || isOpen) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      title="Back to top"
      aria-label="Back to top"
      style={{ position: "fixed" }}
      className="fixed z-[68] right-4 md:right-6 bottom-[calc(8rem+env(safe-area-inset-bottom))] md:bottom-24 grid h-11 w-11 sm:h-12 sm:w-12 [@media(max-height:540px)]:hidden place-items-center rounded-2xl hud !border-acc/40 bg-[#070c30] text-slate-200 shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-[transform,border-color,color] duration-200 hover:border-acc hover:text-acc active:scale-95 group cursor-pointer"
    >
      <ArrowUp size={20} strokeWidth={1.75} className="transition-transform group-hover:-translate-y-0.5 text-acc" />
      <span className="sr-only">Back to top</span>
    </button>
  );
}
