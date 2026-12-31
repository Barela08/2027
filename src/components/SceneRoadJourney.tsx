import { useEffect, useRef, useState } from 'react';
import type { SurpriseConfig } from '../types/surprise';
import { clampProgress, computePillOffsets } from '../utils/surpriseLogic';

interface SceneRoadJourneyProps {
  config: SurpriseConfig;
  onComplete: () => void;
  onFirstInteract?: () => void;
}

const ROAD_PATH_D =
  'M 340 760 C 330 620, 290 540, 210 490 C 122 435, 118 355, 178 292 C 218 250, 206 200, 198 158';

export function SceneRoadJourney({
  config,
  onComplete,
  onFirstInteract,
}: SceneRoadJourneyProps) {
  const pathRef = useRef<SVGPathElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [progress, setProgress] = useState(0.06);
  const [exiting, setExiting] = useState(false);
  const [pillPos, setPillPos] = useState({
    me: { x: 266, y: 548 },
    you: { x: 300, y: 562 },
  });

  const finishedRef = useRef(false);

  useEffect(() => {
    const pathEl = pathRef.current;
    if (!pathEl) return;
    const totalLength = pathEl.getTotalLength();
    const { senderOffset, recipientOffset } = computePillOffsets(progress);

    const mePt = pathEl.getPointAtLength(totalLength * senderOffset);
    const youPt = pathEl.getPointAtLength(totalLength * recipientOffset);
    const spreadX = 24 * (1 - progress * 0.25);

    setPillPos({
      me: { x: mePt.x - spreadX, y: mePt.y + 4 },
      you: { x: youPt.x + spreadX, y: youPt.y + 10 },
    });
  }, [progress]);

  useEffect(() => {
    if (exiting) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      setProgress((prev) => {
        const next = clampProgress(prev + dt * 0.175);
        if (next >= 0.99 && !finishedRef.current) {
          finishedRef.current = true;
          setExiting(true);
          window.setTimeout(() => {
            onCompleteRef.current();
          }, 680);
        }
        return next;
      });

      if (!finishedRef.current) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [exiting]);

  const handleTapAdvance = () => {
    onFirstInteract?.();
    setProgress((prev) => {
      const next = clampProgress(prev + 0.22);
      if (next >= 0.99 && !finishedRef.current) {
        finishedRef.current = true;
        setExiting(true);
        window.setTimeout(() => onCompleteRef.current(), 520);
      }
      return next;
    });
  };

  const glowIntensity = 0.65 + progress * 0.55;

  return (
    <section
      aria-label="Road journey into the new year"
      data-scene="journey"
      onClick={handleTapAdvance}
      className={`relative flex h-[100dvh] w-full cursor-pointer flex-col items-center justify-between overflow-hidden px-4 pt-10 pb-8 transition-opacity duration-700 sm:pt-12 ${
        exiting ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Top golden script headline — pure video fidelity */}
      <div className="fade-slide-in relative z-10 text-center">
        <h1 className="font-script gold-glow text-balance text-[clamp(1.85rem,6vw,3.15rem)] leading-tight text-[#f8d77a]">
          {config.roadHeadline}
        </h1>
      </div>

      {/* Full-height winding SVG Road & Archway */}
      <div className="relative flex w-full max-w-[440px] flex-1 items-end justify-center pt-2">
        <div
          className="gold-arch-glow pointer-events-none absolute top-[2%] left-1/2 h-[220px] w-[260px] rounded-full transition-opacity duration-300"
          style={{
            opacity: glowIntensity,
            transform: `translate(-50%, 0) scale(${0.92 + progress * 0.25})`,
          }}
        />

        <svg
          viewBox="0 0 400 720"
          className="h-[min(80dvh,700px)] w-full overflow-visible"
          role="img"
          aria-label={`Winding purple road leading ${config.senderPill} and ${config.recipientPill} to ${config.targetYear}`}
        >
          <defs>
            <linearGradient id="road-surface" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#4c2894" />
              <stop offset="55%" stopColor="#6136b5" />
              <stop offset="100%" stopColor="#7748cf" />
            </linearGradient>
            <linearGradient id="arch-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff0b8" />
              <stop offset="100%" stopColor="#e8bf68" />
            </linearGradient>
            <radialGradient id="portal-light" cx="0.5" cy="0.6" r="0.55">
              <stop offset="0%" stopColor="#fff4ce" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#f5c976" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#f5c976" stopOpacity="0" />
            </radialGradient>
            <filter id="pill-shadow" x="-30%" y="-30%" width="160%" height="180%">
              <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#10061e" floodOpacity="0.55" />
            </filter>
          </defs>

          <ellipse
            cx="198"
            cy="118"
            rx="68"
            ry="62"
            fill="url(#portal-light)"
            opacity={0.55 + progress * 0.45}
          />

          <path d={ROAD_PATH_D} fill="none" stroke="#f5ebd4" strokeWidth="78" strokeLinecap="butt" />
          <path
            ref={pathRef}
            d={ROAD_PATH_D}
            fill="none"
            stroke="url(#road-surface)"
            strokeWidth="68"
            strokeLinecap="butt"
          />
          <path
            d={ROAD_PATH_D}
            fill="none"
            stroke="#f8efd8"
            strokeWidth="3.2"
            strokeDasharray="13 11"
            strokeLinecap="round"
            opacity="0.9"
          />

          <path
            d="M 140 162 L 140 100 A 58 58 0 0 1 256 100 L 256 162"
            fill="none"
            stroke="url(#arch-gold)"
            strokeWidth="7"
            strokeLinecap="round"
          />

          <g transform="translate(198, 46)">
            <rect
              x="-52"
              y="-22"
              width="104"
              height="44"
              rx="22"
              fill="#1b102f"
              stroke="#f5d57d"
              strokeWidth="2"
            />
            <text
              x="0"
              y="7"
              textAnchor="middle"
              fill="#fdf1d0"
              fontSize="24"
              fontWeight="700"
              className="tabular-nums"
              style={{ fontFamily: 'var(--font-sans)', letterSpacing: '0.04em' }}
            >
              {config.targetYear}
            </text>
          </g>

          <g transform={`translate(${pillPos.me.x}, ${pillPos.me.y})`} filter="url(#pill-shadow)">
            <rect
              x="-24"
              y="-15"
              width="48"
              height="30"
              rx="15"
              fill="#f38ba8"
              stroke="#ffdbe5"
              strokeWidth="1.2"
            />
            <text
              x="0"
              y="5"
              textAnchor="middle"
              fill="#1e0c2b"
              fontSize="13.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              {config.senderPill}
            </text>
          </g>

          <g transform={`translate(${pillPos.you.x}, ${pillPos.you.y})`} filter="url(#pill-shadow)">
            <rect
              x="-26"
              y="-15"
              width="52"
              height="30"
              rx="15"
              fill="#f9da82"
              stroke="#fff4d1"
              strokeWidth="1.2"
            />
            <text
              x="0"
              y="5"
              textAnchor="middle"
              fill="#1e0c2b"
              fontSize="13.5"
              fontWeight="700"
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              {config.recipientPill}
            </text>
          </g>
        </svg>
      </div>
    </section>
  );
}
