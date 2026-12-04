import React, { useEffect, useRef } from 'react';
import type { ThemeMode } from '../useTheme';
import { SNOW_PUFF_EVENT, type SnowPuffDetail } from '../useAtmosphere';

interface WinterAtmosphereProps {
  enabled: boolean;
  theme: ThemeMode;
  hasData: boolean;
  paused?: boolean;
  reducedMotion?: boolean;
}

interface SnowflakeParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  alpha: number;
  isStar: boolean;
  rot: number;
  vRot: number;
}

interface SettledBead {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
}

interface PuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  sparkle: boolean;
}

interface CachedBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function createFlake(vw: number, vh: number, startAtTop = false): SnowflakeParticle {
  const r = 0.9 + Math.pow(Math.random(), 1.5) * 2.8;
  return {
    x: Math.random() * vw,
    y: startAtTop ? -8 - Math.random() * 24 : Math.random() * vh,
    r,
    vy: 16 + r * 9.5 + Math.random() * 10,
    vx: (Math.random() - 0.5) * 6,
    driftAmp: 6 + Math.random() * 12,
    driftFreq: 0.45 + Math.random() * 0.75,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.34 + Math.random() * 0.58,
    isStar: r >= 2.05 && Math.random() < 0.16,
    rot: Math.random() * Math.PI,
    vRot: (Math.random() - 0.5) * 0.55,
  };
}

function drawSnowStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
  rot: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.8, r * 0.2);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
    if (r >= 3.1) {
      const b = r * 0.56;
      const bl = r * 0.28;
      ctx.beginPath();
      ctx.moveTo(b, 0);
      ctx.lineTo(b + bl * 0.65, -bl);
      ctx.moveTo(b, 0);
      ctx.lineTo(b + bl * 0.65, bl);
      ctx.moveTo(-b, 0);
      ctx.lineTo(-b - bl * 0.65, -bl);
      ctx.moveTo(-b, 0);
      ctx.lineTo(-b - bl * 0.65, bl);
      ctx.stroke();
    }
    ctx.rotate(Math.PI / 3);
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.7, r * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSparkle4(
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
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.22;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Single lightweight fixed-viewport Canvas2D engine for interactive ambient snowfall:
 * - Adapts crisp Light (ice-blue halo) & Dark (glacier glow) palettes
 * - Auto-calms density & dims flakes over active spreadsheet tables
 * - Responds gently to cursor breeze, settles briefly on frosted box rims, and plays snow puff bursts
 * - Respects prefers-reduced-motion, hidden tabs, and busy/export operations
 */
export function WinterAtmosphere({
  enabled,
  theme,
  hasData,
  paused = false,
  reducedMotion = false,
}: WinterAtmosphereProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ theme, hasData, paused, reducedMotion });
  stateRef.current = { theme, hasData, paused, reducedMotion };

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const getTargetCount = () => {
      const mobile = vw <= 640;
      if (stateRef.current.hasData) return mobile ? 24 : 46;
      return mobile ? 36 : 72;
    };

    const flakes: SnowflakeParticle[] = [];
    const settled: SettledBead[] = [];
    const puffs: PuffParticle[] = [];

    const syncFlakeCount = () => {
      const target = getTargetCount();
      while (flakes.length < target) flakes.push(createFlake(vw, vh, false));
      if (flakes.length > target) flakes.length = target;
    };

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
      syncFlakeCount();
    };
    resize();

    let quietBox: CachedBox | null = null;
    let rimBoxes: CachedBox[] = [];
    let lastCacheMs = 0;

    const refreshCachedRects = () => {
      const tbl = document.querySelector<HTMLElement>('.spreadsheet-card');
      if (tbl && stateRef.current.hasData && vw > 860) {
        const rc = tbl.getBoundingClientRect();
        quietBox = { left: rc.left + 16, top: rc.top + 16, right: rc.right - 16, bottom: rc.bottom - 16 };
      } else {
        quietBox = null;
      }

      const rims = document.querySelectorAll<HTMLElement>('[data-winter-rim="true"]');
      const nextRims: CachedBox[] = [];
      rims.forEach((el) => {
        const rc = el.getBoundingClientRect();
        if (rc.width > 40 && rc.bottom > 56 && rc.top < vh) {
          nextRims.push({ left: rc.left + 16, top: rc.top, right: rc.right - 16, bottom: rc.bottom });
        }
      });
      rimBoxes = nextRims;
      lastCacheMs = performance.now();
    };
    refreshCachedRects();

    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, lastMoveMs: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const dt = Math.max(8, now - pointer.lastMoveMs);
      if (pointer.x > -1000) {
        pointer.vx = Math.max(-220, Math.min(220, ((e.clientX - pointer.x) / dt) * 180));
        pointer.vy = Math.max(-140, Math.min(140, ((e.clientY - pointer.y) / dt) * 180));
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.lastMoveMs = now;
    };

    const onSnowPuff = (e: Event) => {
      if (stateRef.current.reducedMotion || stateRef.current.paused || document.hidden) return;
      const detail = (e as CustomEvent<SnowPuffDetail>).detail;
      if (!detail) return;
      const count = Math.min(16, Math.max(4, detail.count ?? 9));
      for (let i = 0; i < count; i++) {
        if (puffs.length >= 64) break;
        const ang = -Math.PI * (0.1 + Math.random() * 0.8);
        const speed = 28 + Math.random() * 68;
        puffs.push({
          x: detail.x + (Math.random() - 0.5) * 44,
          y: detail.y + (Math.random() - 0.5) * 8,
          vx: Math.cos(ang) * speed + (Math.random() - 0.5) * 26,
          vy: Math.sin(ang) * speed - 12,
          r: 1.2 + Math.random() * 2.1,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.4,
          sparkle: Boolean(detail.sparkle) && i % 3 === 0,
        });
      }
    };

    const renderFrame = (timeSec: number) => {
      const isDark = stateRef.current.theme === 'dark';
      const activeData = stateRef.current.hasData;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      // Subtle atmospheric frost wash just beneath the sticky header
      const washH = activeData ? 115 : 195;
      const wash = ctx.createLinearGradient(0, 58, 0, 58 + washH);
      if (isDark) {
        wash.addColorStop(0, activeData ? 'rgba(56, 189, 248, 0.05)' : 'rgba(56, 189, 248, 0.085)');
        wash.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        wash.addColorStop(0, activeData ? 'rgba(147, 197, 253, 0.11)' : 'rgba(147, 197, 253, 0.18)');
        wash.addColorStop(1, 'rgba(147, 197, 253, 0)');
      }
      ctx.fillStyle = wash;
      ctx.fillRect(0, 58, vw, washH);

      // Draw falling snowflakes
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        let alpha = f.alpha;
        if (
          quietBox &&
          f.x > quietBox.left &&
          f.x < quietBox.right &&
          f.y > quietBox.top &&
          f.y < quietBox.bottom
        ) {
          alpha *= 0.22;
        } else if (!activeData && f.x > vw * 0.28 && f.x < vw * 0.72 && f.y > 250 && f.y < 480) {
          alpha *= 0.34;
        }

        if (f.isStar) {
          drawSnowStar(
            ctx,
            f.x,
            f.y,
            f.r * 1.65,
            isDark ? '#e0f2fe' : '#60a5fa',
            alpha * (isDark ? 0.9 : 0.75),
            f.rot + timeSec * f.vRot
          );
        } else {
          const rad = f.r * 2.3;
          const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
          if (isDark) {
            g.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, alpha * 1.05)})`);
            g.addColorStop(0.42, `rgba(219, 234, 254, ${alpha * 0.62})`);
            g.addColorStop(1, 'rgba(186, 230, 253, 0)');
          } else {
            g.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, alpha * 1.05)})`);
            g.addColorStop(0.32, `rgba(147, 197, 253, ${alpha * 0.85})`);
            g.addColorStop(0.68, `rgba(96, 165, 250, ${alpha * 0.34})`);
            g.addColorStop(1, 'rgba(96, 165, 250, 0)');
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(f.x, f.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw settled rim snow beads
      for (let i = 0; i < settled.length; i++) {
        const s = settled[i];
        const fade = s.life < 0.4 ? s.life / 0.4 : Math.min(1, (s.maxLife - s.life) / 0.9);
        ctx.save();
        ctx.globalAlpha = Math.max(0, fade * 0.85);
        ctx.fillStyle = isDark ? '#f0f9ff' : '#ffffff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        if (!isDark) {
          ctx.strokeStyle = 'rgba(147, 197, 253, 0.7)';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw cute interactive puff particles
      for (let i = 0; i < puffs.length; i++) {
        const p = puffs[i];
        const t = p.life / p.maxLife;
        const alpha = Math.max(0, (1 - t) * 0.92);
        if (p.sparkle) {
          drawSparkle4(ctx, p.x, p.y, p.r * 2.1, isDark ? '#7dd3fc' : '#38bdf8', alpha);
        } else {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = isDark ? '#f8fafc' : '#93c5fd';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    };

    let rafId = 0;
    let lastFrameMs = performance.now();

    const step = (now: number) => {
      if (document.hidden || stateRef.current.paused || stateRef.current.reducedMotion) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.008, (now - lastFrameMs) / 1000));
      lastFrameMs = now;
      const timeSec = now / 1000;

      if (now - lastCacheMs > 480) {
        refreshCachedRects();
      }

      syncFlakeCount();

      const pointerActive = now - pointer.lastMoveMs < 240;
      if (!pointerActive) {
        pointer.vx *= 0.88;
        pointer.vy *= 0.88;
      }

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const sway = Math.sin(timeSec * f.driftFreq + f.phase) * f.driftAmp;
        f.x += (f.vx + sway) * dt;
        f.y += f.vy * dt;

        // Cursor breeze repulsion + gentle wind carry
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < 13225 && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / 115) * 95;
          f.x += ((dx / dist) * force + pointer.vx * 0.16) * dt;
          f.y += ((dy / dist) * force * 0.45 + pointer.vy * 0.08) * dt;
        }

        // Occasional gentle settling on frosted top box rims
        if (
          settled.length < 14 &&
          f.y > 68 &&
          f.r >= 1.5 &&
          Math.random() < 0.0055
        ) {
          for (let j = 0; j < rimBoxes.length; j++) {
            const rb = rimBoxes[j];
            if (f.x >= rb.left && f.x <= rb.right && Math.abs(f.y - rb.top) < 4) {
              settled.push({
                x: f.x,
                y: rb.top - 0.5,
                r: Math.min(2.6, f.r * 0.95),
                life: 0,
                maxLife: 2.0 + Math.random() * 1.4,
              });
              Object.assign(f, createFlake(vw, vh, true));
              break;
            }
          }
        }

        if (f.y > vh + 14) {
          Object.assign(f, createFlake(vw, vh, true));
        } else if (f.x < -16) {
          f.x = vw + 12;
        } else if (f.x > vw + 16) {
          f.x = -12;
        }
      }

      for (let i = settled.length - 1; i >= 0; i--) {
        settled[i].life += dt;
        if (settled[i].life >= settled[i].maxLife) {
          settled.splice(i, 1);
        }
      }

      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += dt;
        p.vy += 125 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1);
        }
      }

      renderFrame(timeSec);
      rafId = window.requestAnimationFrame(step);
    };

    const startOrRenderStatic = () => {
      if (stateRef.current.reducedMotion) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        refreshCachedRects();
        renderFrame(0);
        return;
      }
      if (document.hidden || stateRef.current.paused) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      if (!rafId) {
        lastFrameMs = performance.now();
        rafId = window.requestAnimationFrame(step);
      }
    };

    const onVisibility = () => startOrRenderStatic();
    const onResize = () => {
      resize();
      refreshCachedRects();
      if (stateRef.current.reducedMotion) renderFrame(0);
    };
    const onScroll = () => refreshCachedRects();

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener(SNOW_PUFF_EVENT, onSnowPuff);
    document.addEventListener('visibilitychange', onVisibility);

    startOrRenderStatic();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener(SNOW_PUFF_EVENT, onSnowPuff);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [enabled, theme, hasData, paused, reducedMotion]);

  if (!enabled) return null;

  return <canvas ref={canvasRef} className="winter-snow-canvas" aria-hidden="true" />;
}
