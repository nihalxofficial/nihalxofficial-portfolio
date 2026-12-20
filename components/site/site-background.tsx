"use client";

import { useEffect, useRef } from "react";

export type BackgroundMode = "mesh" | "rain" | "none";

/**
 * Normalizes any stored background mode value (including legacy "dna")
 * into a valid BackgroundMode.
 */
export function normalizeBgMode(value: unknown, fallback: BackgroundMode = "mesh"): BackgroundMode {
  if (value === "rain" || value === "none" || value === "mesh") return value;
  if (value === "dna") return "mesh";
  return fallback;
}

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
 * Generates a small offscreen radial glow sprite once per color change.
 * Blitting sprites via drawImage is dramatically faster than per-frame
 * radial gradients or shadowBlur calls.
 */
function createGlowSprite(rgb: [number, number, number], size = 64): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.16, rgba(rgb, 0.92));
  grad.addColorStop(0.38, rgba(rgb, 0.35));
  grad.addColorStop(0.7, rgba(rgb, 0.08));
  grad.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function createBokehSprite(rgb: [number, number, number], size = 128): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, rgba(rgb, 0.22));
  grad.addColorStop(0.55, rgba(rgb, 0.1));
  grad.addColorStop(0.88, rgba(rgb, 0.03));
  grad.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

interface SiteBackgroundProps {
  accent: string;
  secondaryAccent?: string;
  mode: BackgroundMode;
}

type MeshNode = {
  // Base 3D coordinates around origin (0,0,0)
  bx: number;
  by: number;
  bz: number;
  // Displaced 3D coordinates (reused each frame)
  px: number;
  py: number;
  pz: number;
  // Projected screen coords (reused each frame)
  sx: number;
  sy: number;
  sz: number;
  scale: number;
  // Animation metadata
  phase: number;
  speed: number;
  amp: number;
  size: number;
  secondary: boolean;
  alpha: number;
};

type MeshEdge = {
  a: number;
  b: number;
  restDist: number;
  secondary: boolean;
};

type MeshTri = {
  a: number;
  b: number;
  c: number;
};

type BokehOrb = {
  x: number;
  y: number;
  z: number;
  r: number;
  phase: number;
  speed: number;
  secondary: boolean;
};

type SignalPulse = {
  edgeIdx: number;
  t: number;
  speed: number;
  forward: boolean;
};

type RainDrop3D = {
  x: number;
  y: number;
  z: number; // depth layer 0.35 .. 1.15
  speed: number;
  length: number;
  chars: string[];
  charTick: number;
  fontSize: number;
  stepY: number;
  colorSecondary: boolean;
};

const RAIN_CHARS = "01{}[]<>/=;:+*#$&|~λΣΔΩアイウエオ";

/**
 * Fixed site background with switchable, lag-free interactive 3D engines:
 * - "mesh": 3D geometric tech wire mesh / plexus constellation with pre-computed
 *           edges, signal pulses, subtle faceted triangles, bokeh depth layer,
 *           continuous idle animation, and silky scroll-reactive rotation & scale.
 * - "rain": Pre-sorted multi-layer 3D depth digital code rain with smooth scroll
 *           velocity warp and pointer spotlight.
 * - "none": Minimalist dark space with GPU-composited grid and ambient glow.
 */
export function SiteBackground({ accent, secondaryAccent, mode }: SiteBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const orb1Ref = useRef<HTMLDivElement>(null);
  const orb2Ref = useRef<HTMLDivElement>(null);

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

    // Cap DPR at 1.5 for crisp visuals with dramatically lower fill-rate cost
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let width = 0;
    let height = 0;
    let raf = 0;
    let prevTime = 0;
    let elapsed = 0;
    let paused = false;

    // Cached color sprites (rebuilt only when accent changes)
    let rgbA: [number, number, number] = hexToRgb(accRef.current);
    let rgbB: [number, number, number] = hexToRgb(acc2Ref.current);
    let spriteA = createGlowSprite(rgbA, 64);
    let spriteB = createGlowSprite(rgbB, 64);
    let bokehA = createBokehSprite(rgbA, 128);
    let bokehB = createBokehSprite(rgbB, 128);
    spritesDirtyRef.current = false;

    const refreshSprites = () => {
      if (!spritesDirtyRef.current) return;
      rgbA = hexToRgb(accRef.current);
      rgbB = hexToRgb(acc2Ref.current);
      spriteA = createGlowSprite(rgbA, 64);
      spriteB = createGlowSprite(rgbB, 64);
      bokehA = createBokehSprite(rgbA, 128);
      bokehB = createBokehSprite(rgbB, 128);
      spritesDirtyRef.current = false;
    };

    // ── Interactive Mouse / Touch State (smoothed via exponential lerp) ──
    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let pointerPxX = -9999;
    let pointerPxY = -9999;
    let pointerActive = false;

    // ── Smooth Scroll State (cached maxScroll — zero layout reflow on scroll) ──
    let targetScrollY = 0;
    let smoothScrollY = 0;
    let targetProgress = 0;
    let smoothProgress = 0;
    let scrollVelocity = 0;
    let cachedMaxScroll = 1;
    let usesStage = false;

    const stageEl = document.getElementById("stage");
    const contentEl = document.getElementById("stage-content");

    // ── 3D Wire Mesh State (pre-allocated adjacency graph) ──
    let nodes: MeshNode[] = [];
    let edges: MeshEdge[] = [];
    let tris: MeshTri[] = [];
    let bokehs: BokehOrb[] = [];
    let pulses: SignalPulse[] = [];

    // 4 pre-allocated edge buckets per color to minimize beginPath/stroke calls
    const bucketsA: number[][] = [[], [], [], []];
    const bucketsB: number[][] = [[], [], [], []];

    // ── 3D Rain State (sorted once on build) ──
    let drops: RainDrop3D[] = [];

    const measureScrollBounds = () => {
      if (stageEl && stageEl.scrollHeight > stageEl.clientHeight + 2) {
        usesStage = true;
        cachedMaxScroll = Math.max(1, stageEl.scrollHeight - stageEl.clientHeight);
      } else {
        usesStage = false;
        cachedMaxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
      }
    };

    const readScroll = () => {
      if (usesStage && stageEl) {
        targetScrollY = stageEl.scrollTop;
      } else {
        targetScrollY = window.scrollY || 0;
      }
      targetProgress = Math.min(1, Math.max(0, targetScrollY / cachedMaxScroll));
    };

    // Observe content height changes so cachedMaxScroll stays exact without per-scroll reflow
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        measureScrollBounds();
        readScroll();
      });
      if (stageEl) ro.observe(stageEl);
      if (contentEl) ro.observe(contentEl);
    }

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

    const buildMesh = () => {
      const isMobile = width < 768;
      // Compact, tighter 3D wireframe that frames content delicately without overwhelming it
      const spreadX = Math.max(width * 0.56, 360);
      const spreadY = Math.max(height * 0.48, 280);
      const spreadZ = Math.min(Math.max(width * 0.28, 190), 330);

      const totalNodes = isMobile ? 44 : 76;
      nodes = [];

      // Layered distribution: outer geometric shell + inner constellation
      for (let i = 0; i < totalNodes; i++) {
        const isShell = i < totalNodes * 0.65;
        let bx: number;
        let by: number;
        let bz: number;

        if (isShell) {
          // Structured 3D geodesic ring
          const ringT = (i / (totalNodes * 0.65)) * Math.PI * 2;
          const layer = ((i % 4) - 1.5) / 1.5; // -1 .. 1
          const radScale = 0.68 + Math.random() * 0.36;
          bx = Math.cos(ringT) * spreadX * radScale;
          by = layer * spreadY * 0.85 + (Math.random() - 0.5) * 65;
          bz = Math.sin(ringT) * spreadZ * radScale;
        } else {
          // Sparse inner/mid floating nodes for delicate triangular cross-links
          bx = (Math.random() - 0.5) * spreadX * 1.25;
          by = (Math.random() - 0.5) * spreadY * 1.15;
          bz = (Math.random() - 0.5) * spreadZ * 1.3;
        }

        const secondary = Math.random() < 0.32;
        nodes.push({
          bx,
          by,
          bz,
          px: bx,
          py: by,
          pz: bz,
          sx: 0,
          sy: 0,
          sz: 0,
          scale: 1,
          phase: Math.random() * Math.PI * 2,
          speed: 0.42 + Math.random() * 0.55,
          amp: 8 + Math.random() * 14,
          size: isShell ? 1.25 + Math.random() * 1.1 : 0.95 + Math.random() * 0.85,
          secondary,
          alpha: 0.48 + Math.random() * 0.36,
        });
      }

      // Pre-compute edges ONCE on resize (tighter link distance)
      const maxDist = isMobile ? 195 : 220;
      const maxDistSq = maxDist * maxDist;
      const edgeSet = new Set<string>();
      const adj: number[][] = Array.from({ length: nodes.length }, () => []);
      edges = [];

      for (let i = 0; i < nodes.length; i++) {
        const candidates: Array<{ j: number; dSq: number }> = [];
        const ni = nodes[i];
        for (let j = 0; j < nodes.length; j++) {
          if (i === j) continue;
          const nj = nodes[j];
          const dx = ni.bx - nj.bx;
          const dy = ni.by - nj.by;
          const dz = ni.bz - nj.bz;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq < maxDistSq) {
            candidates.push({ j, dSq });
          }
        }
        candidates.sort((c1, c2) => c1.dSq - c2.dSq);
        const take = Math.min(candidates.length, isMobile ? 3 : 4);
        for (let k = 0; k < take; k++) {
          const j = candidates[k].j;
          const lo = i < j ? i : j;
          const hi = i < j ? j : i;
          const key = `${lo}:${hi}`;
          if (edgeSet.has(key)) continue;
          edgeSet.add(key);
          edges.push({
            a: lo,
            b: hi,
            restDist: Math.sqrt(candidates[k].dSq),
            secondary: nodes[lo].secondary && nodes[hi].secondary,
          });
          adj[lo].push(hi);
          adj[hi].push(lo);
        }
      }

      // Collect subtle translucent triangles for 3D faceted crystal feel
      tris = [];
      const maxTris = isMobile ? 16 : 34;
      for (let i = 0; i < nodes.length && tris.length < maxTris; i++) {
        const nbrs = adj[i];
        for (let x = 0; x < nbrs.length && tris.length < maxTris; x++) {
          const a = nbrs[x];
          if (a <= i) continue;
          for (let y = x + 1; y < nbrs.length && tris.length < maxTris; y++) {
            const b = nbrs[y];
            if (b <= a) continue;
            if (edgeSet.has(`${a}:${b}`)) {
              tris.push({ a: i, b, c: a });
            }
          }
        }
      }

      // Soft far-background bokeh orbs (like reference image 1)
      const bokehCount = isMobile ? 7 : 12;
      bokehs = Array.from({ length: bokehCount }, (_, i) => ({
        x: (Math.random() - 0.5) * spreadX * 1.6,
        y: (Math.random() - 0.5) * spreadY * 1.5,
        z: -120 - Math.random() * 260,
        r: (isMobile ? 48 : 74) + Math.random() * (isMobile ? 55 : 95),
        phase: Math.random() * Math.PI * 2,
        speed: 0.18 + Math.random() * 0.25,
        secondary: i % 2 === 0,
      }));

      // Animated neon signal pulses traveling along mesh wires
      const pulseCount = isMobile ? 10 : 18;
      pulses =
        edges.length === 0
          ? []
          : Array.from({ length: pulseCount }, () => ({
              edgeIdx: Math.floor(Math.random() * edges.length),
              t: Math.random(),
              speed: 0.22 + Math.random() * 0.36,
              forward: Math.random() > 0.5,
            }));
    };

    const makeDrop = (x: number, randomizeY: boolean): RainDrop3D => {
      const z = 0.35 + Math.random() * 0.8;
      const fontSize = Math.round(10 + z * 7);
      const length = Math.floor(8 + z * 14);
      return {
        x,
        y: randomizeY
          ? Math.random() * (height + 400) - 200
          : -Math.random() * height * 0.7 - 40,
        z,
        speed: (0.7 + Math.random() * 0.75) * (0.45 + z * 1.1),
        length,
        chars: Array.from(
          { length },
          () => RAIN_CHARS[Math.floor(Math.random() * RAIN_CHARS.length)]
        ),
        charTick: Math.random() * 10,
        fontSize,
        stepY: fontSize * 1.18,
        colorSecondary: z < 0.55,
      };
    };

    const buildRain = () => {
      const colSpacing = width < 768 ? 24 : 20;
      const count = Math.ceil(width / colSpacing);
      drops = Array.from({ length: count }, (_, i) =>
        makeDrop(i * colSpacing + (Math.random() - 0.5) * 6, true)
      );
      // Sort ONCE at build time instead of allocating & sorting every frame
      drops.sort((a, b) => a.z - b.z);
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (mode === "mesh") {
        buildMesh();
      } else if (mode === "rain") {
        buildRain();
      }
      measureScrollBounds();
      readScroll();
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", readScroll, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });

    if (stageEl) {
      stageEl.addEventListener("scroll", readScroll, { passive: true });
    }

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused) prevTime = 0;
    };
    document.addEventListener("visibilitychange", onVisibility);

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const updateAmbientLayers = () => {
      const gx = -smoothMouseX * 14;
      const gy = -((smoothScrollY * 0.05) % 64) - smoothMouseY * 10;
      if (gridRef.current) {
        gridRef.current.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;
      }
      if (orb1Ref.current) {
        const ox1 = smoothMouseX * 26 + Math.sin(elapsed * 0.25) * 18;
        const oy1 = smoothMouseY * 20 + smoothProgress * 75;
        const os1 = 1 + Math.sin(elapsed * 0.35 + smoothProgress * 3) * 0.08;
        orb1Ref.current.style.transform = `translate3d(${ox1.toFixed(1)}px, ${oy1.toFixed(1)}px, 0) scale(${os1.toFixed(3)})`;
      }
      if (orb2Ref.current) {
        const ox2 = -smoothMouseX * 30 - Math.cos(elapsed * 0.22) * 20;
        const oy2 = -smoothMouseY * 24 - smoothProgress * 85;
        const os2 = 1 + Math.cos(elapsed * 0.3 + smoothProgress * 2.5) * 0.1;
        orb2Ref.current.style.transform = `translate3d(${ox2.toFixed(1)}px, ${oy2.toFixed(1)}px, 0) scale(${os2.toFixed(3)})`;
      }
    };

    const drawMesh = (dt: number) => {
      refreshSprites();
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const fov = Math.max(700, Math.min(width, 1300) * 0.78);

      // Smooth idle ambient rotation + scroll-reactive 3D rotation
      const velAbs = Math.min(40, Math.abs(scrollVelocity));
      const rotY =
        elapsed * 0.095 +
        smoothProgress * Math.PI * 1.35 +
        smoothMouseX * 0.26;
      const rotX =
        Math.sin(elapsed * 0.28) * 0.09 +
        (smoothProgress - 0.5) * 0.42 -
        smoothMouseY * 0.2;
      const rotZ =
        Math.sin(elapsed * 0.14) * 0.04 +
        smoothProgress * 0.28;

      // Dynamic zoom/scale: breathes gently when idle, zooms in/out with scroll ("choto boro")
      const idleBreath = Math.sin(elapsed * 0.52) * 0.04;
      const scrollZoom =
        Math.sin(smoothProgress * Math.PI * 2) * 0.14 +
        Math.sin(smoothProgress * Math.PI) * 0.05;
      const velZoom = Math.min(0.06, velAbs * 0.002);
      const meshScale = 0.88 + idleBreath + scrollZoom + velZoom;

      // Precompute rotation trig ONCE per frame
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const cosZ = Math.cos(rotZ);
      const sinZ = Math.sin(rotZ);

      // ── 1. Far Ambient Bokeh Depth Orbs ──
      for (let i = 0; i < bokehs.length; i++) {
        const b = bokehs[i];
        const bx = b.x + Math.sin(elapsed * b.speed + b.phase) * 32;
        const by = b.y + Math.cos(elapsed * b.speed * 0.8 + b.phase) * 24;
        const bz = b.z;
        const x1 = bx * cosY * 0.35 - bz * sinY * 0.35;
        const y1 = by + (smoothProgress - 0.5) * -90;
        const pScale = fov / Math.max(240, fov + 360);
        const sx = cx + x1 * pScale * (0.95 + idleBreath);
        const sy = cy + y1 * pScale;
        const sr = b.r * pScale * (1 + Math.sin(elapsed * 0.6 + b.phase) * 0.1);
        ctx.drawImage(b.secondary ? bokehB : bokehA, sx - sr, sy - sr, sr * 2, sr * 2);
      }

      // ── 2. Transform & Project All 3D Mesh Nodes ──
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        // Continuous organic drift when idle
        const wave = elapsed * n.speed + n.phase;
        const wx = (n.bx + Math.sin(wave) * n.amp) * meshScale;
        const wy = (n.by + Math.cos(wave * 0.82) * n.amp * 0.85) * meshScale;
        const wz = (n.bz + Math.sin(wave * 0.68 + 1.2) * n.amp * 0.7) * meshScale;

        // Rotate Z
        const x0 = wx * cosZ - wy * sinZ;
        const y0 = wx * sinZ + wy * cosZ;
        // Rotate Y
        const x1 = x0 * cosY - wz * sinY;
        const z1 = x0 * sinY + wz * cosY;
        // Rotate X
        const y2 = y0 * cosX - z1 * sinX;
        const z2 = y0 * sinX + z1 * cosX;

        const perspective = fov / Math.max(180, fov + z2 + 260);
        let sx = cx + x1 * perspective;
        let sy = cy + y2 * perspective;

        // Subtle pointer magnetic push on nearby nodes
        if (pointerActive) {
          const dx = sx - pointerPxX;
          const dy = sy - pointerPxY;
          const dSq = dx * dx + dy * dy;
          if (dSq < 25600 && dSq > 1) {
            const d = Math.sqrt(dSq);
            const push = (1 - d / 160) * 16 * perspective;
            sx += (dx / d) * push;
            sy += (dy / d) * push;
          }
        }

        n.px = wx;
        n.py = wy;
        n.pz = z2;
        n.sx = sx;
        n.sy = sy;
        n.sz = z2;
        n.scale = perspective;
      }

      // ── 3. Subtle Translucent Faceted Triangles (3D depth volume) ──
      ctx.beginPath();
      for (let i = 0; i < tris.length; i++) {
        const t = tris[i];
        const a = nodes[t.a];
        const b = nodes[t.b];
        const c = nodes[t.c];
        // Cull triangles that are too far behind
        const avgZ = (a.sz + b.sz + c.sz) * 0.333;
        if (avgZ > 220) continue;
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.lineTo(c.sx, c.sy);
        ctx.closePath();
      }
      ctx.fillStyle = rgba(rgbB, 0.012);
      ctx.fill();

      // ── 4. Batched Wireframe Edges (4 alpha buckets = only 8 stroke calls total!) ──
      for (let b = 0; b < 4; b++) {
        bucketsA[b].length = 0;
        bucketsB[b].length = 0;
      }

      for (let i = 0; i < edges.length; i++) {
        const e = edges[i];
        const na = nodes[e.a];
        const nb = nodes[e.b];
        const avgZ = (na.sz + nb.sz) * 0.5;
        // Depth visibility factor (0 = far, 1 = near)
        const depthF = Math.max(0, Math.min(1, 0.62 - avgZ / 620));
        const bucketIdx = depthF > 0.72 ? 3 : depthF > 0.48 ? 2 : depthF > 0.25 ? 1 : 0;
        const target = e.secondary ? bucketsB[bucketIdx] : bucketsA[bucketIdx];
        target.push(na.sx, na.sy, nb.sx, nb.sy);
      }

      const alphaLevels = [0.04, 0.10, 0.19, 0.30];
      const widthLevels = [0.45, 0.6, 0.75, 0.95];

      for (let b = 0; b < 4; b++) {
        const arrA = bucketsA[b];
        if (arrA.length > 0) {
          ctx.beginPath();
          for (let i = 0; i < arrA.length; i += 4) {
            ctx.moveTo(arrA[i], arrA[i + 1]);
            ctx.lineTo(arrA[i + 2], arrA[i + 3]);
          }
          ctx.strokeStyle = rgba(rgbA, alphaLevels[b]);
          ctx.lineWidth = widthLevels[b];
          ctx.stroke();
        }

        const arrB = bucketsB[b];
        if (arrB.length > 0) {
          ctx.beginPath();
          for (let i = 0; i < arrB.length; i += 4) {
            ctx.moveTo(arrB[i], arrB[i + 1]);
            ctx.lineTo(arrB[i + 2], arrB[i + 3]);
          }
          ctx.strokeStyle = rgba(rgbB, alphaLevels[b] * 0.9);
          ctx.lineWidth = widthLevels[b];
          ctx.stroke();
        }
      }

      // ── 5. Signal Pulses Traveling Along Mesh Wires ──
      if (edges.length > 0) {
        const speedBoost = 1 + Math.min(2.2, velAbs * 0.08);
        for (let i = 0; i < pulses.length; i++) {
          const p = pulses[i];
          p.t += p.speed * speedBoost * dt;
          if (p.t >= 1) {
            p.t = 0;
            p.edgeIdx = Math.floor(Math.random() * edges.length);
            p.forward = Math.random() > 0.5;
          }
          const e = edges[p.edgeIdx];
          const na = nodes[e.a];
          const nb = nodes[e.b];
          const frac = p.forward ? p.t : 1 - p.t;
          const px = na.sx + (nb.sx - na.sx) * frac;
          const py = na.sy + (nb.sy - na.sy) * frac;
          const pScale = (na.scale + nb.scale) * 0.5;
          const r = 4.6 * pScale;
          ctx.drawImage(e.secondary ? spriteB : spriteA, px - r, py - r, r * 2, r * 2);
        }
      }

      // ── 6. Glowing Vertex Nodes (fast GPU sprite blit) ──
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.sx < -40 || n.sx > width + 40 || n.sy < -40 || n.sy > height + 40) continue;

        const depthF = Math.max(0.18, Math.min(1, 0.65 - n.sz / 620));
        const pulse = 0.94 + Math.sin(elapsed * 2.0 + n.phase) * 0.1;
        const glowR = n.size * (2.6 + depthF * 1.8) * n.scale * pulse;
        ctx.globalAlpha = Math.min(0.85, n.alpha * depthF * 0.8);
        ctx.drawImage(
          n.secondary ? spriteB : spriteA,
          n.sx - glowR,
          n.sy - glowR,
          glowR * 2,
          glowR * 2
        );
      }
      ctx.globalAlpha = 1;
    };

    const drawRain = (dt: number) => {
      refreshSprites();
      ctx.clearRect(0, 0, width, height);

      const velBoost = 1 + Math.min(3.2, Math.abs(scrollVelocity) * 0.085);
      const tiltX = smoothMouseX * 16;
      const scrollScale = 1 + Math.sin(smoothProgress * Math.PI * 2) * 0.06;

      ctx.textBaseline = "top";

      for (let k = 0; k < drops.length; k++) {
        const d = drops[k];
        const fontSize = Math.round(d.fontSize * scrollScale);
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
        const baseRgb = d.colorSecondary ? rgbB : rgbA;

        ctx.font = `${fontSize}px "JetBrains Mono", monospace`;

        for (let i = 0; i < d.length; i++) {
          const cy = d.y - i * stepY;
          if (cy < -fontSize || cy > height + fontSize) continue;

          const cx = parallaxX - i * slant * stepY;
          const ratio = 1 - i / d.length;
          const glow = pointerActive
            ? Math.max(0, 1 - Math.hypot(cx - pointerPxX, cy - pointerPxY) / 140)
            : 0;

          if (i === 0) {
            ctx.fillStyle =
              glow > 0.25
                ? "rgba(255,255,255,0.95)"
                : rgba(rgbA, Math.min(1, 0.55 + d.z * 0.45));
          } else {
            const alpha = Math.min(0.95, ratio * (0.28 + d.z * 0.46) + glow * 0.45);
            ctx.fillStyle = rgba(baseRgb, alpha);
          }

          ctx.fillText(d.chars[i], cx, cy);
        }

        if (d.y - d.length * stepY > height + 20) {
          const fresh = makeDrop(d.x, false);
          d.y = fresh.y;
          d.speed = fresh.speed;
          d.length = fresh.length;
          d.chars = fresh.chars;
          d.fontSize = fresh.fontSize;
          d.stepY = fresh.stepY;
        }
      }
    };

    const draw = (timestamp: number) => {
      raf = requestAnimationFrame(draw);
      if (paused) return;

      if (!prevTime) prevTime = timestamp;
      const dt = Math.min(0.05, Math.max(0.001, (timestamp - prevTime) / 1000));
      prevTime = timestamp;
      elapsed += dt;

      // Frame-rate independent smoothing — fast enough to track Lenis tightly with zero lag
      const mouseLerp = 1 - Math.exp(-6.0 * dt);
      const scrollLerp = 1 - Math.exp(-14.0 * dt);
      const progLerp = 1 - Math.exp(-12.0 * dt);

      smoothMouseX += (targetMouseX - smoothMouseX) * mouseLerp;
      smoothMouseY += (targetMouseY - smoothMouseY) * mouseLerp;

      const prevScroll = smoothScrollY;
      smoothScrollY += (targetScrollY - smoothScrollY) * scrollLerp;
      smoothProgress += (targetProgress - smoothProgress) * progLerp;
      scrollVelocity = (smoothScrollY - prevScroll) / (dt * 60);

      updateAmbientLayers();

      if (mode === "mesh") {
        drawMesh(dt);
      } else if (mode === "rain") {
        drawRain(dt);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    if (reduceMotion) {
      if (mode === "mesh") drawMesh(0.016);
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
      document.removeEventListener("visibilitychange", onVisibility);
      if (stageEl) {
        stageEl.removeEventListener("scroll", readScroll);
      }
      if (ro) {
        ro.disconnect();
      }
    };
  }, [mode]);

  const primaryColor = accent || "#00e5ff";
  const secondaryColor = secondaryAccent || "#7c4dff";

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none bg-[#03050f] overflow-hidden"
      style={{ contain: "strict" }}
    >
      {/* Dynamic Animated 3D Canvas Engine */}
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 transition-opacity duration-700 ${
          mode === "none" ? "opacity-0" : mode === "rain" ? "opacity-[0.30]" : "opacity-[0.55]"
        }`}
      />

      {/* Center content-protection vignette so foreground text stays effortless to read */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(3,5,15,0.62) 0%, rgba(3,5,15,0.28) 58%, transparent 100%)",
        }}
      />

      {/* Parallax Cyber Grid Mask Overlay */}
      <div
        ref={gridRef}
        className="absolute -inset-16 grid-bg opacity-45 will-change-transform"
      />

      {/* Subtle depth ambient washes — kept quiet so the wire mesh leads */}
      <div
        ref={orb1Ref}
        className="absolute -top-48 -left-48 w-[640px] h-[640px] rounded-full opacity-[0.12] pointer-events-none will-change-transform"
        style={{
          background: `radial-gradient(circle, ${primaryColor} 0%, transparent 66%)`,
        }}
      />
      <div
        ref={orb2Ref}
        className="absolute -bottom-56 -right-48 w-[720px] h-[720px] rounded-full opacity-[0.10] pointer-events-none will-change-transform"
        style={{
          background: `radial-gradient(circle, ${secondaryColor} 0%, transparent 66%)`,
        }}
      />
    </div>
  );
}
