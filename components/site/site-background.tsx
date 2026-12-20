"use client";

import { useEffect, useRef } from "react";

export type BackgroundMode = "dna" | "rain" | "none";

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const num = parseInt(
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean,
    16
  );
  if (isNaN(num)) return `rgba(34,211,238,${alpha})`;
  return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${alpha})`;
}

interface SiteBackgroundProps {
  accent: string;
  secondaryAccent?: string;
  mode: BackgroundMode;
}

type Particle3D = {
  x: number;
  y: number;
  z: number; // depth 0.25 (far) .. 1.0 (near)
  vx: number;
  vy: number;
  r: number;
  baseAlpha: number;
};

type RainDrop3D = {
  x: number;
  y: number;
  z: number; // depth layer 0.35 .. 1.15
  speed: number;
  length: number;
  chars: string[];
  charTick: number;
};

type ProjectedPoint = {
  x: number;
  y: number;
  z: number;
  scale: number;
};

const RAIN_CHARS = "01{}[]<>/=;:+*#$&|~λΣΔΩアイウエオ";

function project3D(
  px: number,
  py: number,
  pz: number,
  cx: number,
  cy: number,
  rotX: number,
  rotY: number,
  fov: number
): ProjectedPoint {
  // Rotate around Y axis
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = px * cosY - pz * sinY;
  const z1 = px * sinY + pz * cosY;

  // Rotate around X axis
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = py * cosX - z1 * sinX;
  const z2 = py * sinX + z1 * cosX;

  const perspective = fov / Math.max(120, fov + z2);
  return {
    x: cx + x1 * perspective,
    y: cy + y2 * perspective,
    z: z2,
    scale: perspective,
  };
}

/**
 * Fixed site background with switchable interactive 3D engines:
 * - "dna": 3D perspective double-helix with depth-sorted rungs, dual glowing ribbons,
 *          and scroll/pointer-reactive 3D particle constellation.
 * - "rain": Multi-layer 3D depth digital code rain with scroll velocity warp and pointer glow.
 * - "none": Minimalist dark space with parallax cyber grid and ambient glow orbs.
 */
export function SiteBackground({ accent, secondaryAccent, mode }: SiteBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const orb1Ref = useRef<HTMLDivElement>(null);
  const orb2Ref = useRef<HTMLDivElement>(null);

  const accRef = useRef(accent);
  const acc2Ref = useRef(secondaryAccent || "#7c4dff");

  useEffect(() => {
    accRef.current = accent;
    acc2Ref.current = secondaryAccent || "#7c4dff";
  }, [accent, secondaryAccent]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;
    let raf = 0;
    let prevTime = 0;

    // ── Interactive Mouse / Touch State (smoothed via lerp) ──
    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let pointerPxX = -9999;
    let pointerPxY = -9999;
    let pointerActive = false;

    // ── Smooth Scroll State (tracks #stage and window) ──
    let targetScrollY = 0;
    let smoothScrollY = 0;
    let scrollVelocity = 0;
    let scrollProgress = 0;

    // ── DNA & Particle Field State ──
    let particles: Particle3D[] = [];
    let helixPhase = 0;
    const LINK_DIST = 145;

    // ── 3D Rain State ──
    let drops: RainDrop3D[] = [];

    const readScroll = () => {
      const stage = document.getElementById("stage");
      if (stage && stage.scrollHeight > stage.clientHeight + 2) {
        targetScrollY = stage.scrollTop;
        const maxScroll = Math.max(1, stage.scrollHeight - stage.clientHeight);
        scrollProgress = Math.min(1, Math.max(0, stage.scrollTop / maxScroll));
      } else {
        targetScrollY = window.scrollY || 0;
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        scrollProgress = Math.min(1, Math.max(0, targetScrollY / maxScroll));
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerPxX = e.clientX;
      pointerPxY = e.clientY;
      targetMouseX = (e.clientX / Math.max(1, width)) * 2 - 1;
      targetMouseY = (e.clientY / Math.max(1, height)) * 2 - 1;
      pointerActive = true;
    };

    const onPointerLeave = () => {
      pointerActive = false;
      targetMouseX = 0;
      targetMouseY = 0;
      pointerPxX = -9999;
      pointerPxY = -9999;
    };

    const makeDrop = (x: number, randomizeY: boolean): RainDrop3D => {
      const z = 0.35 + Math.random() * 0.8; // far to near
      const length = Math.floor(8 + z * 16);
      return {
        x,
        y: randomizeY ? Math.random() * (height + 400) - 200 : -Math.random() * height * 0.7 - 40,
        z,
        speed: (0.7 + Math.random() * 0.75) * (0.45 + z * 1.1),
        length,
        chars: Array.from(
          { length },
          () => RAIN_CHARS[Math.floor(Math.random() * RAIN_CHARS.length)]
        ),
        charTick: Math.random() * 10,
      };
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (mode === "dna") {
        const count = width < 768 ? 42 : 92;
        particles = Array.from({ length: count }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          z: 0.28 + Math.random() * 0.72,
          vx: (Math.random() - 0.5) * 0.32,
          vy: (Math.random() - 0.5) * 0.32,
          r: Math.random() * 1.7 + 0.65,
          baseAlpha: Math.random() * 0.42 + 0.32,
        }));
      } else if (mode === "rain") {
        const colSpacing = width < 768 ? 22 : 18;
        const count = Math.ceil(width / colSpacing);
        drops = Array.from({ length: count }, (_, i) =>
          makeDrop(i * colSpacing + (Math.random() - 0.5) * 6, true)
        );
      }
      readScroll();
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", readScroll, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });

    const stageEl = document.getElementById("stage");
    if (stageEl) {
      stageEl.addEventListener("scroll", readScroll, { passive: true });
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const updateAmbientLayers = () => {
      const gx = -smoothMouseX * 14;
      const gy = -(smoothScrollY * 0.06) % 64 - smoothMouseY * 10;
      if (gridRef.current) {
        gridRef.current.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;
      }
      if (orb1Ref.current) {
        const ox1 = smoothMouseX * 28;
        const oy1 = smoothMouseY * 22 + scrollProgress * 90;
        orb1Ref.current.style.transform = `translate3d(${ox1.toFixed(1)}px, ${oy1.toFixed(1)}px, 0)`;
      }
      if (orb2Ref.current) {
        const ox2 = -smoothMouseX * 34;
        const oy2 = -smoothMouseY * 26 - scrollProgress * 110;
        orb2Ref.current.style.transform = `translate3d(${ox2.toFixed(1)}px, ${oy2.toFixed(1)}px, 0)`;
      }
    };

    const drawDNA = (dt: number) => {
      ctx.clearRect(0, 0, width, height);

      const currentAcc = accRef.current || "#22d3ee";
      const currentAcc2 = acc2Ref.current || "#7c4dff";

      // Advance phase smoothly + boost slightly with scroll velocity
      helixPhase += dt * (0.55 + Math.min(1.6, Math.abs(scrollVelocity) * 0.035));

      const cx = width * 0.5;
      const cy = height * 0.44 - (scrollProgress - 0.5) * height * 0.14;
      const fov = Math.max(680, width * 0.8);

      // Subtle 3D camera tilt from pointer + scroll progress
      const rotY = smoothMouseX * 0.22 + (scrollProgress - 0.5) * 0.35;
      const rotX = -smoothMouseY * 0.16 + Math.sin(helixPhase * 0.22) * 0.06;

      // ── 1. Primary 3D Double Helix ──
      const span = width * 1.18;
      const numRungs = width < 768 ? 30 : 48;
      const radius = Math.min(height * 0.16, 118);
      const turns = width < 768 ? 2.4 : 3.2;

      type Rung = {
        p1: ProjectedPoint;
        p2: ProjectedPoint;
        depth: number;
      };
      const rungs: Rung[] = [];
      const strandA: ProjectedPoint[] = [];
      const strandB: ProjectedPoint[] = [];

      for (let i = 0; i <= numRungs; i++) {
        const t = i / numRungs; // 0..1
        const worldX = (t - 0.5) * span;
        const angle =
          t * Math.PI * 2 * turns -
          helixPhase +
          scrollProgress * Math.PI * 2.2;

        // Gentle organic 3D wave along Y
        const waveY = Math.sin(t * Math.PI * 2 - helixPhase * 0.4) * 34;
        const y1 = waveY + Math.sin(angle) * radius;
        const z1 = Math.cos(angle) * radius;
        const y2 = waveY - Math.sin(angle) * radius;
        const z2 = -Math.cos(angle) * radius;

        const p1 = project3D(worldX, y1, z1, cx, cy, rotX, rotY, fov);
        const p2 = project3D(worldX, y2, z2, cx, cy, rotX, rotY, fov);

        strandA.push(p1);
        strandB.push(p2);
        rungs.push({ p1, p2, depth: (p1.z + p2.z) * 0.5 });
      }

      // Draw continuous smooth 3D backbone ribbons
      const drawStrand = (pts: ProjectedPoint[], color: string, widthPx: number, alpha: number) => {
        if (pts.length < 2) return;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) * 0.5;
          const midY = (pts[i].y + pts[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.strokeStyle = hexToRgba(color, alpha);
        ctx.lineWidth = widthPx;
        ctx.stroke();
        ctx.restore();
      };

      // Subtle glow pass for ribbons
      drawStrand(strandA, currentAcc, 3.2, 0.14);
      drawStrand(strandA, currentAcc, 1.3, 0.36);
      drawStrand(strandB, currentAcc2, 3.2, 0.12);
      drawStrand(strandB, currentAcc2, 1.3, 0.32);

      // Sort rungs back-to-front (painter's algorithm)
      rungs.sort((a, b) => b.depth - a.depth);

      for (const r of rungs) {
        const frontA = Math.max(0.06, Math.min(1, 0.5 + (-r.p1.z / (radius * 1.4)) * 0.5));
        const frontB = Math.max(0.06, Math.min(1, 0.5 + (-r.p2.z / (radius * 1.4)) * 0.5));
        const rungAlpha = ((frontA + frontB) * 0.5) * 0.34 + 0.04;

        // Connecting base-pair rung with gradient
        const grad = ctx.createLinearGradient(r.p1.x, r.p1.y, r.p2.x, r.p2.y);
        grad.addColorStop(0, hexToRgba(currentAcc, rungAlpha));
        grad.addColorStop(1, hexToRgba(currentAcc2, rungAlpha));
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(0.7, ((r.p1.scale + r.p2.scale) * 0.5) * 1.15);
        ctx.beginPath();
        ctx.moveTo(r.p1.x, r.p1.y);
        ctx.lineTo(r.p2.x, r.p2.y);
        ctx.stroke();

        // Node A (primary accent) with subtle depth halo
        const rA = Math.max(1.2, 2.7 * r.p1.scale * (0.65 + frontA * 0.55));
        ctx.fillStyle = hexToRgba(currentAcc, frontA * 0.18);
        ctx.beginPath();
        ctx.arc(r.p1.x, r.p1.y, rA * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hexToRgba(currentAcc, frontA * 0.85 + 0.1);
        ctx.beginPath();
        ctx.arc(r.p1.x, r.p1.y, rA, 0, Math.PI * 2);
        ctx.fill();

        // Node B (secondary accent) with subtle depth halo
        const rB = Math.max(1.2, 2.5 * r.p2.scale * (0.65 + frontB * 0.55));
        ctx.fillStyle = hexToRgba(currentAcc2, frontB * 0.18);
        ctx.beginPath();
        ctx.arc(r.p2.x, r.p2.y, rB * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = hexToRgba(currentAcc2, frontB * 0.8 + 0.1);
        ctx.beginPath();
        ctx.arc(r.p2.x, r.p2.y, rB, 0, Math.PI * 2);
        ctx.fill();
      }

      // ── 2. Depth-Layered 3D Particle Constellation ──
      const scrollDriftY = scrollVelocity * 0.16;

      for (const p of particles) {
        p.x += (p.vx + smoothMouseX * 0.08 * p.z) * (dt * 60);
        p.y += (p.vy - scrollDriftY * p.z) * (dt * 60);

        // Wrap softly around viewport
        if (p.x < -10) p.x = width + 10;
        else if (p.x > width + 10) p.x = -10;
        if (p.y < -10) p.y = height + 10;
        else if (p.y > height + 10) p.y = -10;

        // Subtle interactive pointer repulsion
        if (pointerActive) {
          const dx = p.x - pointerPxX;
          const dy = p.y - pointerPxY;
          const dist = Math.hypot(dx, dy);
          if (dist < 130 && dist > 1) {
            const push = (1 - dist / 130) * 0.45 * p.z;
            p.x += (dx / dist) * push;
            p.y += (dy / dist) * push;
          }
        }
      }

      // Draw luminous connecting lines between nearby particles
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        const ax = a.x + smoothMouseX * -18 * a.z;
        const ay = a.y + smoothMouseY * -12 * a.z;
        for (let j = i + 1; j < particles.length; j++) {
          const b = particles[j];
          const bx = b.x + smoothMouseX * -18 * b.z;
          const by = b.y + smoothMouseY * -12 * b.z;
          const d = Math.hypot(ax - bx, ay - by);
          if (d < LINK_DIST) {
            const depthWeight = (a.z + b.z) * 0.5;
            const alpha = (1 - d / LINK_DIST) * 0.19 * depthWeight;
            ctx.strokeStyle = hexToRgba(currentAcc, alpha);
            ctx.lineWidth = 0.7 + depthWeight * 0.4;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
        }
      }

      // Draw particle nodes
      for (const p of particles) {
        const px = p.x + smoothMouseX * -18 * p.z;
        const py = p.y + smoothMouseY * -12 * p.z;
        const nearPointer = pointerActive ? Math.max(0, 1 - Math.hypot(px - pointerPxX, py - pointerPxY) / 160) : 0;
        const pr = p.r * (0.6 + p.z * 0.75) + nearPointer * 1.4;
        const alpha = Math.min(1, p.baseAlpha * (0.55 + p.z * 0.65) + nearPointer * 0.4);
        ctx.fillStyle = hexToRgba(currentAcc, alpha);
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawRain = (dt: number) => {
      // Clear with deep cyber backdrop
      ctx.clearRect(0, 0, width, height);

      const currentAcc = accRef.current || "#22d3ee";
      const currentAcc2 = acc2Ref.current || "#7c4dff";
      const velBoost = 1 + Math.min(3.5, Math.abs(scrollVelocity) * 0.09);
      const tiltX = smoothMouseX * 14;

      ctx.textBaseline = "top";

      // Sort back-to-front by depth z so nearer streams overlap far ones
      const sorted = [...drops].sort((a, b) => a.z - b.z);

      for (const d of sorted) {
        const fontSize = Math.round(10 + d.z * 7);
        const stepY = fontSize * 1.18;
        d.y += d.speed * velBoost * (dt * 68);
        d.charTick += dt * (4 + d.z * 5);

        if (d.charTick > 1) {
          d.charTick = 0;
          const idx = Math.floor(Math.random() * d.chars.length);
          d.chars[idx] = RAIN_CHARS[Math.floor(Math.random() * RAIN_CHARS.length)];
        }

        const parallaxX = d.x + (d.z - 0.7) * -tiltX * 2.2;
        const slant = smoothMouseX * 0.03 * d.z;

        ctx.font = `${fontSize}px "JetBrains Mono", monospace`;

        for (let i = 0; i < d.length; i++) {
          const cy = d.y - i * stepY;
          if (cy < -fontSize || cy > height + fontSize) continue;

          const cx = parallaxX - i * slant * stepY;
          const ratio = 1 - i / d.length;

          // Interactive mouse spotlight glow
          const glow = pointerActive
            ? Math.max(0, 1 - Math.hypot(cx - pointerPxX, cy - pointerPxY) / 145)
            : 0;

          if (i === 0) {
            // Crisp bright leading head character
            ctx.fillStyle = glow > 0.25 ? "rgba(255,255,255,0.95)" : hexToRgba(currentAcc, Math.min(1, 0.55 + d.z * 0.45));
          } else {
            const color = d.z < 0.55 ? currentAcc2 : currentAcc;
            const alpha = Math.min(0.95, ratio * (0.28 + d.z * 0.46) + glow * 0.45);
            ctx.fillStyle = hexToRgba(color, alpha);
          }

          ctx.fillText(d.chars[i], cx, cy);
        }

        if (d.y - d.length * stepY > height + 20) {
          const fresh = makeDrop(d.x, false);
          d.y = fresh.y;
          d.speed = fresh.speed;
          d.length = fresh.length;
          d.chars = fresh.chars;
        }
      }
    };

    const draw = (timestamp: number) => {
      raf = requestAnimationFrame(draw);

      if (!prevTime) prevTime = timestamp;
      const dt = Math.min(0.05, Math.max(0.001, (timestamp - prevTime) / 1000));
      prevTime = timestamp;

      // Smooth lerp for mouse and scroll
      smoothMouseX += (targetMouseX - smoothMouseX) * 0.06;
      smoothMouseY += (targetMouseY - smoothMouseY) * 0.06;

      const prevScroll = smoothScrollY;
      smoothScrollY += (targetScrollY - smoothScrollY) * 0.085;
      scrollVelocity = smoothScrollY - prevScroll;

      updateAmbientLayers();

      if (mode === "dna") {
        drawDNA(dt);
      } else if (mode === "rain") {
        drawRain(dt);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    if (reduceMotion) {
      // Render a single clean static frame respecting reduced motion
      if (mode === "dna") drawDNA(0.016);
      else if (mode === "rain") drawRain(0.016);
      else ctx.clearRect(0, 0, width, height);
    } else {
      raf = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", readScroll);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      if (stageEl) {
        stageEl.removeEventListener("scroll", readScroll);
      }
    };
  }, [mode]);

  return (
    <div className="fixed inset-0 z-0 pointer-events-none bg-[#03050f] overflow-hidden">
      {/* Dynamic Animated 3D Canvas Engine */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 transition-opacity duration-1000 ${
          mode === "none" ? "opacity-0" : mode === "rain" ? "opacity-[0.38]" : "opacity-[0.9]"
        }`}
      />

      {/* Parallax Cyber Grid Mask Overlay */}
      <div
        ref={gridRef}
        className="absolute -inset-16 grid-bg opacity-70 will-change-transform"
      />

      {/* Ambient 3D Neon Radial Glow Orbs — driven by active primary & secondary accent */}
      <div
        ref={orb1Ref}
        className="absolute -top-40 -left-40 w-[620px] h-[620px] rounded-full blur-[130px] opacity-25 pointer-events-none transition-colors duration-700 will-change-transform"
        style={{ backgroundColor: accent || "var(--acc, #00e5ff)" }}
      />
      <div
        ref={orb2Ref}
        className="absolute -bottom-52 -right-40 w-[700px] h-[700px] rounded-full blur-[150px] opacity-20 pointer-events-none transition-colors duration-700 will-change-transform"
        style={{ backgroundColor: secondaryAccent || "var(--acc2, #7c4dff)" }}
      />
    </div>
  );
}
