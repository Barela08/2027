import { useEffect, useRef } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { SurpriseConfig } from '../types/surprise';

interface SceneFireworksProps {
  config: SurpriseConfig;
  onContinue: () => void;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
}

interface Rocket {
  x: number;
  y: number;
  vy: number;
  targetY: number;
  color: string;
}

const BURST_COLORS = ['#fce39d', '#f5a5bf', '#dfd2fa', '#fff5dc', '#f6c37e'];

export function SceneFireworks({ config, onContinue }: SceneFireworksProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const rockets: Rocket[] = [];
    const particles: BurstParticle[] = [];

    const spawnBurst = (cx: number, cy: number, baseColor: string) => {
      const count = 42;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.15;
        const speed = 1.4 + Math.random() * 3.1;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: 0.012 + Math.random() * 0.012,
          color: i % 3 === 0 ? '#fff7e0' : baseColor,
          size: 1.5 + Math.random() * 1.8,
        });
      }
    };

    const launchRocket = (xRatio?: number) => {
      const x = width * (xRatio ?? 0.2 + Math.random() * 0.6);
      const targetY = height * (0.2 + Math.random() * 0.26);
      const color = BURST_COLORS[Math.floor(Math.random() * BURST_COLORS.length)];
      rockets.push({
        x,
        y: height * 0.96,
        vy: -(7.2 + Math.random() * 2.6),
        targetY,
        color,
      });
    };

    // Immediate opening bursts matching frames 00:08 - 00:10
    spawnBurst(width * 0.5, height * 0.34, '#f5a5bf');
    spawnBurst(width * 0.28, height * 0.42, '#fce39d');
    spawnBurst(width * 0.72, height * 0.38, '#dfd2fa');

    let rafId = 0;
    let lastLaunch = performance.now();

    const frame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      if (!reduced && now - lastLaunch > 1050) {
        launchRocket();
        if (Math.random() > 0.55) {
          launchRocket(0.18 + Math.random() * 0.64);
        }
        lastLaunch = now;
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy;
        r.vy *= 0.988;

        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Short luminous tail
        ctx.strokeStyle = 'rgba(255, 240, 200, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x, r.y + 18);
        ctx.stroke();

        if (r.y <= r.targetY || r.vy > -1.2) {
          spawnBurst(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.vx *= 0.985;
        p.alpha -= p.decay;

        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = p.alpha;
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
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <section
      aria-label="Happy New Year celebration"
      data-scene="fireworks"
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-6 pt-16 pb-20 text-center"
    >
      <canvas
        ref={canvasRef}
        data-testid="fireworks-canvas"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      <div className="fade-slide-in relative z-10 flex max-w-xl flex-col items-center">
        {/* Welcome 2027 capsule badge echoing frame 00:08 */}
        <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-[#61428a] bg-[#21113b]/80 px-5 py-2 text-xs font-semibold tracking-[0.16em] text-[#fce8a8] backdrop-blur-sm">
          <Sparkles className="h-3.5 w-3.5 text-[#f8d77a]" aria-hidden="true" />
          <span>{config.welcomeBadge}</span>
        </div>

        {/* Glowing gold script headline */}
        <h1 className="font-script gold-glow text-balance text-[clamp(3.2rem,9vw,5.4rem)] leading-[1.08] text-[#f9d97f]">
          {config.welcomeHeadline}
        </h1>

        <p className="mt-5 max-w-md text-sm leading-relaxed text-[#cbbde0] sm:text-base">
          Here is to another bright year with you,{' '}
          <span className="font-semibold text-[#fce8a8]">{config.recipientName}</span>.
        </p>

        <button
          type="button"
          onClick={onContinue}
          className="mt-10 inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-full bg-[#f8d77a] px-7 py-3 text-sm font-semibold text-[#1a0d2d] shadow-lg shadow-[#f8d77a]/15 transition hover:bg-[#fce6a6] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8d77a]"
        >
          <span>See our memories</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
