"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export type LightboxState = {
  images: string[];
  index: number;
  title: string;
} | null;

export function ImageLightbox({
  state,
  onClose,
  onIndexChange,
}: {
  state: LightboxState;
  onClose: () => void;
  onIndexChange: (index: number) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const open = Boolean(state && state.images.length > 0);
  const total = state?.images.length ?? 0;
  const index = state?.index ?? 0;

  useEffect(() => setMounted(true), []);

  const prev = useCallback(() => {
    if (total > 1) onIndexChange((index - 1 + total) % total);
  }, [index, total, onIndexChange]);

  const next = useCallback(() => {
    if (total > 1) onIndexChange((index + 1) % total);
  }, [index, total, onIndexChange]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    document.addEventListener("keydown", onKey);
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [open, onClose, prev, next]);

  if (!mounted) return null;

  // Portal to <body>: a transformed ancestor (Reveal/motion) would otherwise
  // trap `fixed inset-0` inside the card and break screen fit.
  return createPortal(
    <AnimatePresence>
      {open && state && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={`${state.title} image viewer`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex h-dvh w-full flex-col overflow-hidden bg-black/90 backdrop-blur-md"
          style={{
            paddingTop: "env(safe-area-inset-top)",
            paddingBottom: "env(safe-area-inset-bottom)",
            paddingLeft: "env(safe-area-inset-left)",
            paddingRight: "env(safe-area-inset-right)",
          }}
          onClick={onClose}
        >
          {/* Top bar: close stays clear of the image */}
          <div className="flex shrink-0 items-center justify-end px-3 py-2 sm:px-5 sm:py-3">
            <button
              type="button"
              aria-label="Close image viewer"
              onClick={(e) => { e.stopPropagation(); onClose(); }}
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-white/20 bg-black/60 text-white transition hover:border-acc hover:text-acc"
            >
              <X size={18} />
            </button>
          </div>

          {/* Image area: takes remaining height, image fits inside it */}
          <div className="flex min-h-0 w-full flex-1 items-center justify-center px-2 sm:px-14">
            <motion.figure
              key={state.images[index]}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="flex max-h-full max-w-full items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={state.images[index]}
                alt={`${state.title} image ${index + 1}`}
                width={1600}
                height={1000}
                sizes="96vw"
                className="h-auto max-h-[calc(100dvh-8.5rem)] w-auto max-w-[96vw] rounded-xl border border-white/15 bg-[#060b14] object-contain shadow-2xl sm:max-w-[92vw]"
                priority
              />
            </motion.figure>
          </div>

          {/* Footer: caption + prev/next below image, never covering it */}
          <div
            className="flex shrink-0 items-center justify-center gap-3 px-3 py-2.5 sm:py-3"
            onClick={(e) => e.stopPropagation()}
          >
            {total > 1 && (
              <button
                type="button"
                aria-label="Previous image"
                onClick={prev}
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-white/20 bg-black/60 text-white transition hover:border-acc hover:text-acc"
              >
                <ChevronLeft size={18} />
              </button>
            )}
            <p className="flex min-w-0 items-center gap-3 font-mono text-xs text-slate-300">
              <span className="truncate font-semibold text-white">{state.title}</span>
              {total > 1 && (
                <span className="shrink-0 text-slate-500">{index + 1} / {total}</span>
              )}
            </p>
            {total > 1 && (
              <button
                type="button"
                aria-label="Next image"
                onClick={next}
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-white/20 bg-black/60 text-white transition hover:border-acc hover:text-acc"
              >
                <ChevronRight size={18} />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
