import { useState } from 'react';
import type { SceneArtworkId } from '../types/surprise';

interface MemoryArtworkProps {
  artworkId: SceneArtworkId;
  imageUrl?: string;
  alt: string;
}

function IllustratedScene({ artworkId }: { artworkId: SceneArtworkId }) {
  switch (artworkId) {
    case 'sunset-walk':
      return (
        <svg viewBox="0 0 360 400" className="h-full w-full object-cover" aria-hidden="true">
          <defs>
            <linearGradient id="sw-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2c1d4c" />
              <stop offset="38%" stopColor="#80436f" />
              <stop offset="68%" stopColor="#e58c73" />
              <stop offset="100%" stopColor="#f9d89c" />
            </linearGradient>
            <radialGradient id="sw-sun" cx="0.5" cy="0.62" r="0.34">
              <stop offset="0%" stopColor="#fff3d1" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#f9b57d" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#f9b57d" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="360" height="400" fill="url(#sw-sky)" />
          <rect width="360" height="400" fill="url(#sw-sun)" />
          <circle cx="180" cy="242" r="46" fill="#fff0c6" opacity="0.9" />
          {/* Distant hills */}
          <path d="M0 268 Q90 232 185 258 T360 245 L360 400 L0 400 Z" fill="#4f294d" opacity="0.65" />
          <path d="M0 296 Q110 274 220 298 T360 282 L360 400 L0 400 Z" fill="#2c1632" />
          {/* Winding golden reflection path */}
          <path d="M160 400 Q176 340 175 292 L188 292 Q188 340 218 400 Z" fill="#f7c88a" opacity="0.28" />
          {/* Couple silhouettes walking hand in hand */}
          <g fill="#1c0d24">
            <circle cx="163" cy="252" r="11" />
            <path d="M148 338 L153 266 Q163 261 173 266 L177 338 L167 338 L164 300 L160 338 Z" />
            <circle cx="195" cy="259" r="10" />
            <path d="M180 338 L185 272 Q195 268 205 272 L211 338 L200 338 L196 304 L191 338 Z" />
            <path d="M172 288 L186 293" stroke="#1c0d24" strokeWidth="5" strokeLinecap="round" />
          </g>
          {/* Floating warm motes */}
          <circle cx="72" cy="84" r="2" fill="#fff4d6" opacity="0.8" />
          <circle cx="288" cy="70" r="1.8" fill="#fff4d6" opacity="0.7" />
          <circle cx="116" cy="142" r="1.5" fill="#fff4d6" opacity="0.6" />
          <circle cx="242" cy="126" r="2.2" fill="#fff4d6" opacity="0.75" />
          <circle cx="64" cy="212" r="2.5" fill="#fce4a8" opacity="0.45" />
          <circle cx="300" cy="196" r="2" fill="#fce4a8" opacity="0.5" />
        </svg>
      );

    case 'starry-drive':
      return (
        <svg viewBox="0 0 360 400" className="h-full w-full object-cover" aria-hidden="true">
          <defs>
            <linearGradient id="sd-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#120b24" />
              <stop offset="55%" stopColor="#26194a" />
              <stop offset="100%" stopColor="#4c2c66" />
            </linearGradient>
            <radialGradient id="sd-moon" cx="0.72" cy="0.22" r="0.24">
              <stop offset="0%" stopColor="#fdf3cf" stopOpacity="0.95" />
              <stop offset="40%" stopColor="#f8db93" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#f8db93" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="360" height="400" fill="url(#sd-sky)" />
          <rect width="360" height="400" fill="url(#sd-moon)" />
          {/* Stars */}
          {[
            [45, 58, 2], [96, 36, 1.5], [142, 84, 2.2], [202, 46, 1.4],
            [308, 64, 1.9], [68, 128, 1.6], [178, 118, 1.3], [280, 146, 2],
            [118, 168, 1.2], [326, 122, 1.5], [34, 190, 1.8],
          ].map(([cx, cy, r], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={r} fill="#fff4db" opacity="0.82" />
          ))}
          {/* Crescent Moon */}
          <circle cx="262" cy="88" r="24" fill="#fce8aa" />
          <circle cx="272" cy="82" r="21" fill="#1b1235" />
          {/* City horizon bokeh */}
          <path d="M0 264 L360 264 L360 400 L0 400 Z" fill="#1c112d" />
          {[
            [28, 286, 5, '#f6c88a'], [58, 278, 4, '#f092ac'], [92, 290, 6, '#fce39d'],
            [126, 282, 3.5, '#f5c2d1'], [238, 280, 4.5, '#fce39d'], [278, 288, 6, '#f092ac'],
            [316, 276, 4, '#f7d58b'], [342, 286, 3.5, '#d5b9f7'],
          ].map(([cx, cy, r, fill], idx) => (
            <circle key={idx} cx={cx as number} cy={cy as number} r={r as number} fill={fill as string} opacity="0.65" />
          ))}
          {/* Car interior frame silhouette with shared earphones motif */}
          <path d="M0 326 Q180 288 360 326 L360 400 L0 400 Z" fill="#12091d" />
          <path d="M0 0 L360 0 L360 400 L0 400 Z M26 26 L334 26 L334 316 L26 316 Z" fill="#0f0718" fillRule="evenodd" opacity="0.22" />
          {/* Two leaning heads silhouette */}
          <g fill="#1c0f2b">
            <circle cx="152" cy="238" r="32" />
            <path d="M98 340 Q106 270 152 268 Q182 270 192 340 Z" />
            <circle cx="212" cy="244" r="30" />
            <path d="M172 340 Q180 276 212 274 Q256 276 264 340 Z" />
          </g>
          {/* Glowing earphone wire connecting both */}
          <path
            d="M168 248 Q184 314 198 254"
            fill="none"
            stroke="#f5e6d3"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity="0.92"
          />
          <circle cx="168" cy="248" r="3.5" fill="#fff8eb" />
          <circle cx="198" cy="254" r="3.5" fill="#fff8eb" />
        </svg>
      );

    case 'coffee-date':
      return (
        <svg viewBox="0 0 360 400" className="h-full w-full object-cover" aria-hidden="true">
          <defs>
            <linearGradient id="cd-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#261b30" />
              <stop offset="58%" stopColor="#4c3345" />
              <stop offset="100%" stopColor="#7a4c49" />
            </linearGradient>
            <radialGradient id="cd-lamp" cx="0.5" cy="0.28" r="0.5">
              <stop offset="0%" stopColor="#ffe5a3" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#ffe5a3" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="360" height="400" fill="url(#cd-bg)" />
          <rect width="360" height="400" fill="url(#cd-lamp)" />
          {/* Rainy cafe window */}
          <rect x="40" y="34" width="280" height="220" rx="14" fill="#1e152c" stroke="#6c4d5b" strokeWidth="6" />
          {/* Warm bokeh lights outside */}
          <circle cx="96" cy="112" r="18" fill="#f7be7e" opacity="0.34" />
          <circle cx="182" cy="96" r="24" fill="#f39ab2" opacity="0.26" />
          <circle cx="264" cy="138" r="16" fill="#fae29f" opacity="0.38" />
          <circle cx="132" cy="182" r="14" fill="#fae29f" opacity="0.28" />
          <circle cx="226" cy="196" r="20" fill="#f7be7e" opacity="0.26" />
          {/* Raindrops */}
          {[
            [72, 68, 22], [116, 128, 30], [160, 74, 24], [208, 146, 32],
            [252, 82, 26], [286, 168, 28], [88, 194, 22], [148, 212, 20],
          ].map(([x, y, h], idx) => (
            <line
              key={idx}
              x1={x}
              y1={y}
              x2={x - 4}
              y2={y + h}
              stroke="#e6ddf0"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.38"
            />
          ))}
          {/* Wooden table */}
          <rect x="0" y="256" width="360" height="144" fill="#3a232b" />
          <rect x="0" y="256" width="360" height="6" fill="#a87662" opacity="0.55" />
          {/* Two ceramic coffee mugs */}
          <g>
            <rect x="104" y="284" width="58" height="58" rx="10" fill="#faf0dc" />
            <path d="M162 296 Q180 296 180 313 Q180 330 162 330" fill="none" stroke="#faf0dc" strokeWidth="7" />
            <ellipse cx="133" cy="346" rx="44" ry="8" fill="#1e1018" opacity="0.45" />
            <path d="M118 272 Q125 256 118 242 M136 270 Q144 252 136 236" fill="none" stroke="#fce9c5" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
          </g>
          <g>
            <rect x="206" y="288" width="58" height="54" rx="10" fill="#f2a2b6" />
            <path d="M206 300 Q188 300 188 315 Q188 330 206 330" fill="none" stroke="#f2a2b6" strokeWidth="7" />
            <ellipse cx="235" cy="346" rx="44" ry="8" fill="#1e1018" opacity="0.45" />
            <path d="M222 276 Q230 260 222 246 M240 274 Q248 256 240 240" fill="none" stroke="#fce9c5" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
          </g>
          {/* Little heart steam */}
          <path
            d="M180 226 C174 218 164 224 180 238 C196 224 186 218 180 226 Z"
            fill="#f9d8a0"
            opacity="0.72"
          />
        </svg>
      );

    case 'fairy-lights':
      return (
        <svg viewBox="0 0 360 400" className="h-full w-full object-cover" aria-hidden="true">
          <defs>
            <linearGradient id="fl-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1b102d" />
              <stop offset="50%" stopColor="#351b4d" />
              <stop offset="100%" stopColor="#5c2d57" />
            </linearGradient>
          </defs>
          <rect width="360" height="400" fill="url(#fl-bg)" />
          {/* Draped fairy light strings */}
          <path d="M0 78 Q90 156 180 96 T360 72" fill="none" stroke="#6c5070" strokeWidth="2" />
          <path d="M0 138 Q120 218 240 144 T360 126" fill="none" stroke="#6c5070" strokeWidth="2" />
          {[
            [36, 108], [86, 128], [136, 118], [186, 94], [238, 102], [292, 92], [336, 78],
            [42, 162], [102, 182], [160, 178], [218, 154], [278, 146], [330, 134],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="20" fill="#fce197" opacity="0.16" />
              <circle cx={cx} cy={cy} r="8" fill="#ffe6a3" opacity="0.45" />
              <circle cx={cx} cy={cy} r="4.5" fill="#fff7db" />
            </g>
          ))}
          {/* Balcony silhouette */}
          <rect x="0" y="294" width="360" height="106" fill="#180c24" />
          <line x1="0" y1="294" x2="360" y2="294" stroke="#4f335c" strokeWidth="6" />
          {/* Hanging heart lantern */}
          <line x1="180" y1="96" x2="180" y2="210" stroke="#9e82a0" strokeWidth="1.5" />
          <circle cx="180" cy="222" r="46" fill="#f7c888" opacity="0.18" />
          <path
            d="M180 216 C166 196 144 212 180 244 C216 212 194 196 180 216 Z"
            fill="#f7a0b6"
            opacity="0.92"
          />
          <circle cx="72" cy="248" r="3" fill="#fce6a8" opacity="0.6" />
          <circle cx="294" cy="236" r="2.5" fill="#fce6a8" opacity="0.6" />
        </svg>
      );

    case 'midnight-sky':
    default:
      return (
        <svg viewBox="0 0 360 400" className="h-full w-full object-cover" aria-hidden="true">
          <defs>
            <linearGradient id="ms-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#120922" />
              <stop offset="62%" stopColor="#2d174f" />
              <stop offset="100%" stopColor="#582c69" />
            </linearGradient>
          </defs>
          <rect width="360" height="400" fill="url(#ms-bg)" />
          {/* Shooting star */}
          <line x1="88" y1="84" x2="236" y2="148" stroke="#fce8a8" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
          <circle cx="236" cy="148" r="4" fill="#fff7da" />
          {[
            [52, 42, 2], [118, 62, 1.5], [192, 48, 2.2], [296, 56, 2],
            [328, 114, 1.4], [48, 152, 1.8], [134, 178, 1.6], [268, 184, 2.2],
            [86, 224, 1.5], [220, 214, 1.3], [312, 210, 1.8],
          ].map(([cx, cy, r], idx) => (
            <circle key={idx} cx={cx} cy={cy} r={r} fill="#fff4d6" opacity="0.82" />
          ))}
          {/* Rooftop horizon */}
          <path d="M0 306 L96 306 L96 286 L160 286 L160 318 L256 318 L256 276 L360 276 L360 400 L0 400 Z" fill="#140a21" />
          <circle cx="180" cy="316" r="12" fill="#f79bb4" opacity="0.2" />
          <path d="M180 296 C172 284 160 294 180 312 C200 294 188 284 180 296 Z" fill="#f8d77a" />
        </svg>
      );
  }
}

export function MemoryArtwork({ artworkId, imageUrl, alt }: MemoryArtworkProps) {
  const [failed, setFailed] = useState(false);

  if (imageUrl && !failed) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    );
  }

  return <IllustratedScene artworkId={artworkId} />;
}
