import React, { useEffect, useRef } from 'react';
import { FireworkEvent, subscribeFireworks } from '../lib/fireworks';

const PARTY_COLORS = [
  '#FACC15', // sunny yellow
  '#38BDF8', // sky blue
  '#34D399', // emerald
  '#FB7185', // coral pink
  '#A78BFA', // bright violet
  '#FB923C', // tangerine
  '#2DD4BF', // turquoise
  '#F472B6', // bubblegum pink
];

interface SparkParticle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  decay: number;
  gravity: number;
  drag: number;
  shape: 'star' | 'circle' | 'ring';
  rotation: number;
  vRot: number;
  twinklePhase: number;
}

interface BurstRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  rotation: number
) {
  const innerR = outerR * 0.46;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function FireworksOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: SparkParticle[] = [];
    const rings: BurstRing[] = [];
    const scheduledTimeouts: number[] = [];
    let rafId: number | null = null;
    let lastTs = 0;

    const prefersReducedMotion = () =>
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const spawnBurst = (cx: number, cy: number, count: number, speedScale = 1) => {
      const baseColor = PARTY_COLORS[Math.floor(Math.random() * PARTY_COLORS.length)];
      const secondaryColor = PARTY_COLORS[Math.floor(Math.random() * PARTY_COLORS.length)];
      const isReduced = prefersReducedMotion();

      rings.push({
        x: cx,
        y: cy,
        radius: 6,
        maxRadius: isReduced ? 44 : 68 * speedScale,
        color: baseColor,
        alpha: 0.85,
      });

      const actualCount = isReduced ? Math.min(10, count) : count;

      for (let i = 0; i < actualCount; i++) {
        const angle = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.25;
        const speed = (isReduced ? 1.4 : 3.2 + Math.random() * 5.2) * speedScale;
        const pick = Math.random();
        const color =
          pick < 0.45
            ? baseColor
            : pick < 0.78
              ? secondaryColor
              : PARTY_COLORS[Math.floor(Math.random() * PARTY_COLORS.length)];
        const shape = i % 3 === 0 ? 'star' : 'circle';

        particles.push({
          x: cx,
          y: cy,
          prevX: cx,
          prevY: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (isReduced ? 0.3 : 1.1),
          color,
          size: shape === 'star' ? 5.5 + Math.random() * 4.5 : 3 + Math.random() * 3.2,
          alpha: 1,
          decay: isReduced ? 0.032 : 0.015 + Math.random() * 0.012,
          gravity: isReduced ? 0.02 : 0.11 + Math.random() * 0.04,
          drag: 0.965,
          shape,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.18,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const tick = (ts: number) => {
      const dt = lastTs ? Math.min(2, (ts - lastTs) / 16.67) : 1;
      lastTs = ts;

      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Expanding celebratory pop rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.radius += (r.maxRadius - r.radius) * 0.18 * dt;
        r.alpha -= 0.045 * dt;
        if (r.alpha <= 0.01) {
          rings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Sparks and twinkling 5-point stars
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.prevX = p.x;
        p.prevY = p.y;
        p.vx *= Math.pow(p.drag, dt);
        p.vy = p.vy * Math.pow(p.drag, dt) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
        p.twinklePhase += 0.28 * dt;
        p.alpha -= p.decay * dt;

        if (p.alpha <= 0.01) {
          particles.splice(i, 1);
          continue;
        }

        const twinkle = 0.72 + 0.28 * Math.sin(p.twinklePhase);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * twinkle));

        if (p.shape === 'star') {
          ctx.fillStyle = p.color;
          drawFivePointStar(ctx, p.x, p.y, p.size, p.rotation);
        } else {
          // Glowing comet tail + bright head
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * 0.9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.prevX, p.prevY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (particles.length > 0 || rings.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
        lastTs = 0;
        ctx.clearRect(0, 0, w, h);
      }
    };

    const ensureLoop = () => {
      if (rafId === null) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleEvent = (event: FireworkEvent) => {
      const w = window.innerWidth;
      const h = window.innerHeight;

      const triggerAt = (nx: number, ny: number, count: number, scale: number, delayMs: number) => {
        const run = () => {
          spawnBurst(w * nx, h * ny, count, scale);
          ensureLoop();
        };
        if (delayMs <= 0) {
          run();
        } else {
          const id = window.setTimeout(run, delayMs);
          scheduledTimeouts.push(id);
        }
      };

      if (event.intensity === 'grand') {
        const spots: [number, number, number][] = [
          [0.24, 0.28, 0],
          [0.76, 0.26, 130],
          [0.5, 0.22, 260],
          [0.3, 0.42, 420],
          [0.72, 0.4, 560],
          [0.5, 0.3, 720],
        ];
        spots.forEach(([nx, ny, delay]) => triggerAt(nx, ny, 34, 1.18, delay));
      } else if (event.intensity === 'combo') {
        triggerAt(0.28, 0.3, 30, 1.12, 0);
        triggerAt(0.72, 0.28, 30, 1.12, 110);
        triggerAt(0.5, 0.22, 34, 1.2, 230);
      } else {
        const baseX = event.x ?? 0.35 + Math.random() * 0.3;
        const baseY = event.y ?? 0.24 + Math.random() * 0.16;
        triggerAt(baseX, baseY, 26, 1.0, 0);
        const secondX = baseX < 0.5 ? 0.65 + Math.random() * 0.18 : 0.18 + Math.random() * 0.18;
        const secondY = 0.22 + Math.random() * 0.2;
        triggerAt(secondX, secondY, 20, 0.9, 100);
      }
    };

    const unsub = subscribeFireworks(handleEvent);

    return () => {
      unsub();
      window.removeEventListener('resize', resize);
      scheduledTimeouts.forEach((id) => window.clearTimeout(id));
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[60] pointer-events-none"
    />
  );
}
