"use client";

import { useEffect, useRef } from "react";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 229, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
}

/**
 * Generates a small offscreen radial glow sprite once per accent change.
 * Blitting via drawImage is dramatically faster than shadowBlur or per-frame gradients.
 */
function createGlowSprite(rgb: [number, number, number], size = 64): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, "rgba(255,255,255,0.92)");
  grad.addColorStop(0.22, rgba(rgb, 0.78));
  grad.addColorStop(0.48, rgba(rgb, 0.22));
  grad.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

interface SiteBackgroundProps {
  accent: string;
  secondaryAccent?: string;
}

type DotNode = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  secondary: boolean;
};

/**
 * Unified, lag-free site background inspired by modern developer-stage grids:
 * - Soft ambient stage lighting & crisp hairline grid with radial fade.
 * - Quiet drifting constellation dots with subtle connecting lines.
 * - Interactive cursor dot: nearby dots smoothly connect to the cursor with
 *   luminous accent lines, plus a subtle cursor spotlight illuminating the grid.
 * - Zero scroll listeners/reflows so Lenis scrolling stays locked at full FPS.
 */
export function SiteBackground({ accent, secondaryAccent }: SiteBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);

  const accRef = useRef(accent || "#00e5ff");
  const acc2Ref = useRef(secondaryAccent || "#7c4dff");
  const spritesDirtyRef = useRef(true);

  useEffect(() => {
    accRef.current = accent || "#00e5ff";
    acc2Ref.current = secondaryAccent || "#7c4dff";
    spritesDirtyRef.current = true;
  }, [accent, secondaryAccent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = 0;
    let height = 0;
    let raf = 0;
    let prevTime = 0;
    let paused = false;

    let rgbA: [number, number, number] = hexToRgb(accRef.current);
    let rgbB: [number, number, number] = hexToRgb(acc2Ref.current);
    let spriteA = createGlowSprite(rgbA, 64);
    let spriteB = createGlowSprite(rgbB, 64);
    spritesDirtyRef.current = false;

    const refreshSprites = () => {
      if (!spritesDirtyRef.current) return;
      rgbA = hexToRgb(accRef.current);
      rgbB = hexToRgb(acc2Ref.current);
      spriteA = createGlowSprite(rgbA, 64);
      spriteB = createGlowSprite(rgbB, 64);
      spritesDirtyRef.current = false;
    };

    // Interactive cursor state with smooth opacity fade-in / fade-out
    let targetX = -9999;
    let targetY = -9999;
    let cursorX = -9999;
    let cursorY = -9999;
    let pointerActive = false;
    let cursorStrength = 0; // 0 = released/hidden, 1 = actively connected
    let lastMoveTime = 0;

    let dots: DotNode[] = [];
    let LINK_DIST = 135;
    let LINK_DIST_SQ = LINK_DIST * LINK_DIST;
    let CURSOR_DIST = 175;
    let CURSOR_DIST_SQ = CURSOR_DIST * CURSOR_DIST;

    // 3 opacity buckets for ambient dot-to-dot lines (only 3 stroke calls!)
    const lineBuckets: number[][] = [[], [], []];
    // 2 opacity buckets for cursor-to-dot lines (bright & mid)
    const cursorBuckets: number[][] = [[], []];

    const seedDots = () => {
      const isMobile = width < 768;
      // Airy, readable density — looks sharp and stays ultra light on CPU/GPU
      const targetCount = isMobile
        ? 34
        : Math.min(82, Math.max(48, Math.round((width * height) / 18500)));

      LINK_DIST = isMobile ? 115 : 140;
      LINK_DIST_SQ = LINK_DIST * LINK_DIST;
      CURSOR_DIST = isMobile ? 135 : 185;
      CURSOR_DIST_SQ = CURSOR_DIST * CURSOR_DIST;

      dots = Array.from({ length: targetCount }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.34,
        vy: (Math.random() - 0.5) * 0.34,
        r: Math.random() * 1.4 + 0.9,
        alpha: 0.38 + Math.random() * 0.42,
        secondary: i % 4 === 0,
      }));
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedDots();
    };

    const releasePointer = () => {
      pointerActive = false;
    };

    const CONTENT_SELECTOR =
      ".hud, .panel, .panel-alt, header, aside, nav, footer, button, a, input, textarea, select, label, img, video, svg, pre, code, h1, h2, h3, h4, h5, h6, p, li, [role='dialog'], [role='menu'], [role='button'], [data-no-bg-fx]";

    const isOverBackground = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return true;
      return !target.closest(CONTENT_SELECTOR);
    };

    const onPointerMove = (e: PointerEvent) => {
      // Ignore touch drags so mobile scrolling never leaves a stuck dot
      if (e.pointerType === "touch") return;
      // Only connect dots to cursor when hovering open background space
      if (!isOverBackground(e.target)) {
        releasePointer();
        return;
      }
      targetX = e.clientX;
      targetY = e.clientY;
      lastMoveTime = performance.now();
      if (!pointerActive && cursorStrength < 0.05) {
        cursorX = e.clientX;
        cursorY = e.clientY;
      }
      pointerActive = true;
    };

    const onPointerOut = (e: PointerEvent) => {
      // relatedTarget === null means the cursor actually left the browser viewport
      if (!e.relatedTarget) {
        releasePointer();
      }
    };

    const onMouseLeave = () => releasePointer();
    const onBlur = () => releasePointer();

    const onVisibility = () => {
      paused = document.hidden;
      if (paused) {
        releasePointer();
        cursorStrength = 0;
      } else {
        prevTime = 0;
      }
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerout", onPointerOut, { passive: true });
    document.documentElement.addEventListener("mouseleave", onMouseLeave, { passive: true });
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVisibility);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderFrame = (dt: number) => {
      refreshSprites();
      ctx.clearRect(0, 0, width, height);

      // Release automatically if cursor leaves viewport OR sits idle for > 2.2s
      const idleMs = performance.now() - lastMoveTime;
      const shouldConnect = pointerActive && idleMs < 2200;

      // Smooth fade in when moving, smooth release/fade out when leaving or idling
      const targetStrength = shouldConnect ? 1 : 0;
      const strengthRate = targetStrength > cursorStrength ? 14 : 6.5;
      cursorStrength += (targetStrength - cursorStrength) * (1 - Math.exp(-strengthRate * dt));
      if (cursorStrength < 0.005) cursorStrength = 0;

      if (cursorStrength > 0) {
        const lerpF = 1 - Math.exp(-20 * dt);
        cursorX += (targetX - cursorX) * lerpF;
        cursorY += (targetY - cursorY) * lerpF;

        if (spotlightRef.current) {
          spotlightRef.current.style.opacity = cursorStrength.toFixed(3);
          spotlightRef.current.style.transform = `translate3d(${(cursorX - 240).toFixed(1)}px, ${(cursorY - 240).toFixed(1)}px, 0)`;
        }
      } else if (spotlightRef.current) {
        spotlightRef.current.style.opacity = "0";
      }

      // 1. Update drifting dots
      const step = reduceMotion ? 0 : dt * 60;
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        d.x += d.vx * step;
        d.y += d.vy * step;

        if (d.x < -12) d.x = width + 12;
        else if (d.x > width + 12) d.x = -12;
        if (d.y < -12) d.y = height + 12;
        else if (d.y > height + 12) d.y = -12;
      }

      // 2. Bucket dot-to-dot ambient lines
      lineBuckets[0].length = 0;
      lineBuckets[1].length = 0;
      lineBuckets[2].length = 0;

      for (let i = 0; i < dots.length; i++) {
        const a = dots[i];
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq >= LINK_DIST_SQ) continue;
          const ratio = 1 - dSq / LINK_DIST_SQ;
          const bucket = ratio > 0.62 ? 2 : ratio > 0.3 ? 1 : 0;
          lineBuckets[bucket].push(a.x, a.y, b.x, b.y);
        }
      }

      const ambientAlphas = [0.055, 0.11, 0.18];
      for (let b = 0; b < 3; b++) {
        const arr = lineBuckets[b];
        if (arr.length === 0) continue;
        ctx.beginPath();
        for (let i = 0; i < arr.length; i += 4) {
          ctx.moveTo(arr[i], arr[i + 1]);
          ctx.lineTo(arr[i + 2], arr[i + 3]);
        }
        ctx.strokeStyle = rgba(rgbA, ambientAlphas[b]);
        ctx.lineWidth = b === 2 ? 0.9 : 0.7;
        ctx.stroke();
      }

      // 3. Bucket cursor-to-dot connecting lines (smoothly fade in/out via cursorStrength)
      cursorBuckets[0].length = 0;
      cursorBuckets[1].length = 0;

      if (cursorStrength > 0.01) {
        for (let i = 0; i < dots.length; i++) {
          const d = dots[i];
          const dx = d.x - cursorX;
          const dy = d.y - cursorY;
          const dSq = dx * dx + dy * dy;
          if (dSq >= CURSOR_DIST_SQ) continue;
          const ratio = 1 - dSq / CURSOR_DIST_SQ;
          const bucket = ratio > 0.45 ? 1 : 0;
          cursorBuckets[bucket].push(d.x, d.y, cursorX, cursorY);

          // Highlight connected node with a crisp glow sprite
          const gR = d.r * (3.0 + ratio * 2.0);
          ctx.globalAlpha = Math.min(0.95, (0.35 + ratio * 0.55) * cursorStrength);
          ctx.drawImage(
            d.secondary ? spriteB : spriteA,
            d.x - gR,
            d.y - gR,
            gR * 2,
            gR * 2
          );
        }
        ctx.globalAlpha = 1;

        if (cursorBuckets[0].length > 0) {
          ctx.beginPath();
          const arr = cursorBuckets[0];
          for (let i = 0; i < arr.length; i += 4) {
            ctx.moveTo(arr[i], arr[i + 1]);
            ctx.lineTo(arr[i + 2], arr[i + 3]);
          }
          ctx.strokeStyle = rgba(rgbA, 0.26 * cursorStrength);
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
        if (cursorBuckets[1].length > 0) {
          ctx.beginPath();
          const arr = cursorBuckets[1];
          for (let i = 0; i < arr.length; i += 4) {
            ctx.moveTo(arr[i], arr[i + 1]);
            ctx.lineTo(arr[i + 2], arr[i + 3]);
          }
          ctx.strokeStyle = rgba(rgbA, 0.54 * cursorStrength);
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }

      // 4. Draw all dots in two crisp batched fills (primary & secondary)
      ctx.beginPath();
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        if (d.secondary) continue;
        ctx.moveTo(d.x + d.r, d.y);
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      }
      ctx.fillStyle = rgba(rgbA, 0.68);
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        if (!d.secondary) continue;
        ctx.moveTo(d.x + d.r, d.y);
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      }
      ctx.fillStyle = rgba(rgbB, 0.62);
      ctx.fill();

      // 5. Crisp glowing cursor dot (fades smoothly on release)
      if (cursorStrength > 0.01) {
        const haloR = 13;
        ctx.globalAlpha = cursorStrength;
        ctx.drawImage(spriteA, cursorX - haloR, cursorY - haloR, haloR * 2, haloR * 2);
        ctx.beginPath();
        ctx.arc(cursorX, cursorY, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = rgba([255, 255, 255], 0.92 * cursorStrength);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    };

    const tick = (timestamp: number) => {
      raf = requestAnimationFrame(tick);
      if (paused) return;
      if (!prevTime) prevTime = timestamp;
      const dt = Math.min(0.05, Math.max(0.001, (timestamp - prevTime) / 1000));
      prevTime = timestamp;
      renderFrame(dt);
    };

    if (reduceMotion) {
      renderFrame(0.016);
    } else {
      raf = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerout", onPointerOut);
      document.documentElement.removeEventListener("mouseleave", onMouseLeave);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const primary = accent || "#00e5ff";
  const secondary = secondaryAccent || "#7c4dff";

  return (
    <div
      aria-hidden
      className="fixed inset-0 z-0 pointer-events-none bg-[#03050f] overflow-hidden"
      style={{ contain: "strict" }}
    >
      {/* Top stage lighting (inspired by dsa.apnacollege.in hero glow) */}
      <div
        className="absolute inset-x-0 -top-32 h-[540px] opacity-[0.18]"
        style={{
          background: `radial-gradient(ellipse 65% 75% at 50% 0%, ${primary} 0%, transparent 72%)`,
        }}
      />

      {/* Quiet corner secondary lighting */}
      <div
        className="absolute -bottom-48 -right-40 w-[680px] h-[680px] rounded-full opacity-[0.10]"
        style={{
          background: `radial-gradient(circle, ${secondary} 0%, transparent 66%)`,
        }}
      />

      {/* Crisp architectural hairline grid with radial edge fade */}
      <div
        className="absolute inset-0 opacity-[0.55]"
        style={{
          backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.038) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.038) 1px, transparent 1px)`,
          backgroundSize: "52px 52px",
          maskImage: "radial-gradient(ellipse 80% 75% at 50% 42%, #000 35%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 75% at 50% 42%, #000 35%, transparent 100%)",
        }}
      />

      {/* Subtle cursor spotlight illuminating the grid underneath */}
      <div
        ref={spotlightRef}
        className="absolute left-0 top-0 h-[480px] w-[480px] rounded-full opacity-0 transition-opacity duration-300 will-change-transform"
        style={{
          background: `radial-gradient(circle, ${primary}1c 0%, transparent 65%)`,
        }}
      />

      {/* Interactive dot & line constellation canvas */}
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
}
