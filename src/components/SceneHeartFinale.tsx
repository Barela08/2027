import { useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import type { SurpriseConfig } from '../types/surprise';
import { generateHeartTargets } from '../utils/surpriseLogic';

interface SceneHeartFinaleProps {
  config: SurpriseConfig;
  onReplay: () => void;
}

interface HeartParticle {
  x: number;
  y: number;
  tx: number;
  ty: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  phase: number;
}

const PARTICLE_COLORS = ['#f9c5d5', '#f5efff', '#f8d77a', '#f2a2bc', '#ffffff'];

export function SceneHeartFinale({ config, onReplay }: SceneHeartFinaleProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let particles: HeartParticle[] = [];
    const pointer = { x: -9999, y: -9999, active: false };

    const initParticles = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const scale = Math.min(width, height) / 56;
      const centerX = width / 2;
      const centerY = height * 0.39;
      const count = width < 500 ? 460 : 650;
      const targets = generateHeartTargets(count, centerX, centerY, scale, 2027);

      particles = targets.map((t, i) => ({
        x: reduced ? t.x : Math.random() * width,
        y: reduced ? t.y : Math.random() * height,
        tx: t.x,
        ty: t.y,
        vx: 0,
        vy: 0,
        size: 1.15 + (i % 5) * 0.42,
        color: PARTICLE_COLORS[i % PARTICLE_COLORS.length],
        alpha: 0.6 + (i % 4) * 0.12,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    initParticles();
    window.addEventListener('resize', initParticles);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    let rafId = 0;
    const startTime = performance.now();

    const frame = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      const elapsed = (now - startTime) / 1000;
      // Gentle heartbeat scale after particles swirl together
      const beat = reduced ? 1 : 1 + Math.sin(elapsed * 2.1) * 0.025;
      const cx = width / 2;
      const cy = height * 0.39;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const targetX = cx + (p.tx - cx) * beat;
        const targetY = cy + (p.ty - cy) * beat;

        if (!reduced) {
          const dx = targetX - p.x;
          const dy = targetY - p.y;
          p.vx += dx * 0.018;
          p.vy += dy * 0.018;

          // Subtle ripple repulsion on pointer hover/touch
          if (pointer.active) {
            const pdx = p.x - pointer.x;
            const pdy = p.y - pointer.y;
            const distSq = pdx * pdx + pdy * pdy;
            if (distSq < 8800 && distSq > 1) {
              const force = (8800 - distSq) / 8800;
              const dist = Math.sqrt(distSq);
              p.vx += (pdx / dist) * force * 2.2;
              p.vy += (pdy / dist) * force * 2.2;
            }
          }

          p.vx *= 0.87;
          p.vy *= 0.87;
          p.x += p.vx;
          p.y += p.vy;
        } else {
          p.x = targetX;
          p.y = targetY;
        }

        const twinkle = 0.72 + Math.sin(elapsed * 2.8 + p.phase) * 0.28;
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', initParticles);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <section
      aria-label="Particle heart finale"
      data-scene="finale"
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-end overflow-hidden px-6 pt-16 pb-20 text-center"
    >
      <canvas
        ref={canvasRef}
        data-testid="heart-canvas"
        className="absolute inset-0 h-full w-full touch-none"
      />

      <div className="fade-slide-in relative z-10 flex flex-col items-center pb-4">
        <h1 className="font-script gold-glow text-balance text-[clamp(2rem,5vw,3.1rem)] leading-tight text-[#f8d77a]">
          Happy New Year, {config.recipientName}
        </h1>

        <button
          type="button"
          onClick={onReplay}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full border border-[#5d4285] bg-[#1e1036]/80 px-6 py-2.5 text-sm font-medium text-[#eee4f9] backdrop-blur-sm transition hover:border-[#f8d77a] hover:text-[#fce8a8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8d77a]"
        >
          <span>watch again</span>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
