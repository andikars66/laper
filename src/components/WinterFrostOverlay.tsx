import React, { useEffect, useId, useRef } from 'react';
import type { ThemeMode } from '../useTheme';

interface WinterFrostOverlayProps {
  enabled: boolean;
  theme: ThemeMode;
  variant: 'session' | 'hero' | 'table';
  reducedMotion?: boolean;
}

interface FrostPreset {
  reachX: number;
  reachY: number;
  bottomStrength: number;
  topStrength: number;
  seed: number;
}

const FROST_PRESETS: Record<WinterFrostOverlayProps['variant'], FrostPreset> = {
  session: {
    reachX: 74,
    reachY: 42,
    bottomStrength: 0.72,
    topStrength: 0.24,
    seed: 101,
  },
  hero: {
    reachX: 136,
    reachY: 104,
    bottomStrength: 0.92,
    topStrength: 0.46,
    seed: 202,
  },
  table: {
    reachX: 82,
    reachY: 60,
    bottomStrength: 0.68,
    topStrength: 0.22,
    seed: 303,
  },
};

function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawMicroStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.65;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();
}

/**
 * Draws whisper-thin hairline ice needles (0.30–0.58px) blended into misty micro-frost,
 * keeping corner frost delicate and glass-like without obscuring text or controls.
 */
function drawHairlineFrostBranch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  depth: number,
  rand: () => number,
  isDark: boolean,
  alpha: number
) {
  if (depth <= 0 || len < 3.2) return;
  const x2 = x + Math.cos(angle) * len;
  const y2 = y + Math.sin(angle) * len;

  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = isDark
    ? `rgba(224, 242, 254, ${alpha})`
    : `rgba(96, 165, 250, ${alpha * 1.05})`;
  ctx.lineWidth = depth >= 3 ? 0.52 : depth === 2 ? 0.38 : 0.28;
  ctx.lineCap = 'round';
  ctx.stroke();

  const branches = depth >= 3 ? 3 : 2;
  for (let i = 0; i < branches; i++) {
    const t = 0.35 + rand() * 0.55;
    const bx = x + (x2 - x) * t;
    const by = y + (y2 - y) * t;
    const side = i % 2 === 0 ? 1 : -1;
    const spread = (0.44 + rand() * 0.36) * side;
    drawHairlineFrostBranch(
      ctx,
      bx,
      by,
      angle + spread,
      len * (0.46 + rand() * 0.2),
      depth - 1,
      rand,
      isDark,
      alpha * 0.68
    );
  }
}

function drawCornerFrost(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  corner: 'bl' | 'br' | 'tl' | 'tr',
  reachX: number,
  reachY: number,
  strength: number,
  isDark: boolean,
  seed: number
) {
  const rand = mulberry32(seed);
  const cx = corner.endsWith('l') ? 0 : w;
  const cy = corner.startsWith('t') ? 0 : h;
  const baseAng =
    corner === 'bl'
      ? -Math.PI / 4
      : corner === 'br'
        ? (-3 * Math.PI) / 4
        : corner === 'tl'
          ? Math.PI / 4
          : (3 * Math.PI) / 4;

  const maxR = Math.max(reachX, reachY);

  // 1. Soft misty icy frost bloom
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(reachX / maxR, reachY / maxR);
  const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, maxR * 1.15);
  if (isDark) {
    grad.addColorStop(0, `rgba(224, 242, 254, ${0.22 * strength})`);
    grad.addColorStop(0.35, `rgba(186, 230, 253, ${0.11 * strength})`);
    grad.addColorStop(0.72, `rgba(125, 211, 252, ${0.035 * strength})`);
    grad.addColorStop(1, 'rgba(125, 211, 252, 0)');
  } else {
    grad.addColorStop(0, `rgba(147, 197, 253, ${0.28 * strength})`);
    grad.addColorStop(0.35, `rgba(186, 230, 253, ${0.16 * strength})`);
    grad.addColorStop(0.72, `rgba(219, 234, 254, ${0.06 * strength})`);
    grad.addColorStop(1, 'rgba(219, 234, 254, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, maxR * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Whisper-thin hairline ice needles (25% visual weight, subtle alpha)
  const rootCount = Math.round(9 * strength);
  for (let i = 0; i < rootCount; i++) {
    const alongX = rand() < 0.65;
    let sx = cx;
    let sy = cy;
    if (alongX) {
      const off = Math.pow(rand(), 1.55) * reachX * 0.72;
      sx += corner.endsWith('l') ? off : -off;
    } else {
      const off = Math.pow(rand(), 1.55) * reachY * 0.68;
      sy += corner.startsWith('t') ? off : -off;
    }
    const ang = baseAng + (rand() - 0.5) * 1.12;
    const len = Math.min(reachX, reachY) * (0.18 + rand() * 0.28);
    drawHairlineFrostBranch(
      ctx,
      sx,
      sy,
      ang,
      len,
      3,
      rand,
      isDark,
      (isDark ? 0.17 + rand() * 0.11 : 0.14 + rand() * 0.1) * strength
    );
  }

  // 3. Fine micro-frost stipple dust (75% visual weight)
  const dots = Math.round(320 * strength);
  for (let i = 0; i < dots; i++) {
    const rx = Math.pow(rand(), 2.0) * reachX * 1.12;
    const ry = Math.pow(rand(), 2.0) * reachY * 1.12;
    const px = cx + (corner.endsWith('l') ? rx : -rx);
    const py = cy + (corner.startsWith('t') ? ry : -ry);
    const normD = Math.hypot(rx / reachX, ry / reachY);
    if (normD > 1.12) continue;
    const falloff = Math.max(0, 1 - normD / 1.12);
    const r = 0.3 + rand() * 0.65;
    ctx.fillStyle = isDark
      ? `rgba(240, 249, 255, ${(0.16 + rand() * 0.42) * falloff * strength})`
      : `rgba(96, 165, 250, ${(0.13 + rand() * 0.34) * falloff * strength})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Tiny crystal glint on bottom corners
  if (strength >= 0.65) {
    const px = cx + (corner.endsWith('l') ? 14 + rand() * reachX * 0.32 : -(14 + rand() * reachX * 0.32));
    const py = cy + (corner.startsWith('t') ? 12 + rand() * reachY * 0.3 : -(12 + rand() * reachY * 0.3));
    drawMicroStar(ctx, px, py, 2.3 + rand() * 1.4, isDark ? '#e0f2fe' : '#60a5fa', 0.48 * strength);
  }
}

function SnowDriftSvg({
  side,
  theme,
  uid,
}: {
  side: 'left' | 'right';
  theme: ThemeMode;
  uid: string;
}) {
  const isDark = theme === 'dark';
  const gradId = `${uid}-grad-${side}`;
  const iceId = `${uid}-ice-${side}`;

  return (
    <svg
      className={`winter-snow-drift is-${side}`}
      viewBox="0 0 220 26"
      fill="none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="2" x2="0" y2="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={isDark ? 0.96 : 0.99} />
          <stop offset="62%" stopColor={isDark ? '#e0f2fe' : '#f0f9ff'} stopOpacity={isDark ? 0.88 : 0.96} />
          <stop offset="100%" stopColor="#bae6fd" stopOpacity={isDark ? 0.58 : 0.82} />
        </linearGradient>
        <linearGradient id={iceId} x1="0" y1="12" x2="0" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isDark ? '#e0f2fe' : '#bae6fd'} stopOpacity={0.9} />
          <stop offset="100%" stopColor={isDark ? '#ffffff' : '#93c5fd'} stopOpacity={0.18} />
        </linearGradient>
      </defs>

      {/* Soft icy shadow underneath the snow drift */}
      <path
        d="M8 12 C28 5, 58 3, 92 7 C124 10, 160 4, 212 11 C215 14, 198 16, 174 14.5 C144 12.8, 118 16.2, 86 14.2 C54 12.2, 26 15.8, 8 13.5 Z"
        fill={isDark ? 'rgba(125, 211, 252, 0.25)' : 'rgba(147, 197, 253, 0.38)'}
        transform="translate(0, 1.8)"
      />

      {/* Fluffy snow mound */}
      <path
        d="M8 11 C28 3.5, 58 1.8, 92 5.6 C124 9, 160 2.5, 212 10.2 C215 12.6, 198 14.5, 174 13 C144 11.2, 118 14.8, 86 12.8 C54 10.8, 26 14.4, 8 12.2 Z"
        fill={`url(#${gradId})`}
        stroke={isDark ? 'rgba(186, 230, 253, 0.45)' : 'rgba(147, 197, 253, 0.85)'}
        strokeWidth="0.9"
      />

      {/* Cute delicate mini icicle droplets */}
      <path d="M56 12.2 Q57.4 17.5 58 21 Q58.6 17.5 60 12.2 Z" fill={`url(#${iceId})`} />
      <path d="M158 12.1 Q159.3 17.8 160 22.5 Q160.7 17.8 162 12.1 Z" fill={`url(#${iceId})`} />

      {/* Tiny 4-point crest sparkle */}
      <path
        d="M72 2.2 L73 5 L75.8 6 L73 7 L72 9.8 L71 7 L68.2 6 L71 5 Z"
        fill={isDark ? '#ffffff' : '#60a5fa'}
        fillOpacity={0.9}
      />
    </svg>
  );
}

/**
 * Renders subtle glass-frost corners (whisper-thin hairline needles + fine stipple)
 * and approved fluffy top snow drifts on primary workspace boxes.
 */
export function WinterFrostOverlay({ enabled, theme, variant }: WinterFrostOverlayProps) {
  const clipRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const uid = useId().replace(/:/g, '');

  useEffect(() => {
    if (!enabled) return;
    const host = clipRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const preset = FROST_PRESETS[variant];
    const isDark = theme === 'dark';
    let lastW = 0;
    let lastH = 0;
    let rafId = 0;

    const draw = () => {
      rafId = 0;
      const rect = host.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w < 40 || h < 28) return;
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const scaleX = Math.min(1, w / 260);
      const rx = preset.reachX * scaleX;
      const ry = Math.min(preset.reachY, h * 0.56);

      drawCornerFrost(ctx, w, h, 'bl', rx, ry, preset.bottomStrength, isDark, preset.seed + 11);
      drawCornerFrost(ctx, w, h, 'br', rx, ry, preset.bottomStrength, isDark, preset.seed + 23);
      if (preset.topStrength > 0) {
        drawCornerFrost(ctx, w, h, 'tl', rx * 0.65, ry * 0.65, preset.topStrength, isDark, preset.seed + 37);
        drawCornerFrost(ctx, w, h, 'tr', rx * 0.65, ry * 0.65, preset.topStrength, isDark, preset.seed + 51);
      }
    };

    const scheduleDraw = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(draw);
    };

    draw();
    const ro = new ResizeObserver(scheduleDraw);
    ro.observe(host);

    return () => {
      ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [enabled, theme, variant]);

  if (!enabled) return null;

  return (
    <div className={`winter-frost-overlay is-${variant}`} aria-hidden="true">
      <div ref={clipRef} className="winter-frost-clip">
        <canvas ref={canvasRef} className="winter-frost-corners" />
      </div>
      <div className="winter-snow-rim" data-winter-rim="true">
        <SnowDriftSvg side="left" theme={theme} uid={uid} />
        <SnowDriftSvg side="right" theme={theme} uid={uid} />
      </div>
    </div>
  );
}
