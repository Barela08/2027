import { useMemo } from 'react';
import { createStarfield } from '../utils/surpriseLogic';

interface StarfieldBackgroundProps {
  count?: number;
  seed?: number;
}

export function StarfieldBackground({ count = 95, seed = 2027 }: StarfieldBackgroundProps) {
  const stars = useMemo(() => createStarfield(count, seed), [count, seed]);

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle midnight plum atmospheric depth */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(62, 32, 108, 0.42) 0%, rgba(28, 13, 49, 0.85) 45%, #140923 100%)',
        }}
      />

      {stars.map((star) => (
        <span
          key={star.id}
          className="starfield-twinkle absolute rounded-full"
          style={
            {
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              backgroundColor: star.tint,
              '--star-min-opacity': star.minOpacity,
              '--star-max-opacity': star.maxOpacity,
              '--twinkle-duration': `${star.duration}s`,
              '--twinkle-delay': `${star.delay}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
