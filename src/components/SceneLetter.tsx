import { useState } from 'react';
import { Heart } from 'lucide-react';
import type { SurpriseConfig } from '../types/surprise';
import { splitLetterParagraphs } from '../utils/surpriseLogic';

interface SceneLetterProps {
  config: SurpriseConfig;
  onContinue: () => void;
}

export function SceneLetter({ config, onContinue }: SceneLetterProps) {
  const [stage, setStage] = useState<'sealed' | 'opening' | 'open'>('sealed');
  const paragraphs = splitLetterParagraphs(config.letterBody);

  const handleOpenSeal = () => {
    if (stage !== 'sealed') return;
    setStage('opening');
    window.setTimeout(() => {
      setStage('open');
    }, 680);
  };

  return (
    <section
      aria-label="A letter for you"
      data-scene="letter"
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 pt-16 pb-20"
    >
      {/* Header visible while sealed / opening */}
      {stage !== 'open' && (
        <div className="fade-slide-in mb-10 text-center">
          <h1 className="font-script gold-glow text-balance text-[clamp(2.3rem,5.4vw,3.4rem)] leading-tight text-[#f8d77a]">
            {config.letterHeadline}
          </h1>
          <p className="mt-2 text-sm text-[#c7b9dc]">{config.letterHint}</p>
        </div>
      )}

      {/* Interactive Royal Purple Envelope with wax heart seal (frames 00:14 - 00:15) */}
      {stage !== 'open' && (
        <div className="envelope-perspective relative w-full max-w-[440px]">
          <div className="relative aspect-[16/10.4] w-full rounded-xl bg-[#3c2066] shadow-2xl shadow-black/55">
            {/* Inner letter peeking when flap opens */}
            <div
              className={`absolute inset-x-4 top-3 bottom-3 rounded-lg bg-[#faf2e2] transition-transform duration-700 ${
                stage === 'opening' ? '-translate-y-16 opacity-100' : 'translate-y-0 opacity-0'
              }`}
            />

            {/* Envelope front side/bottom fold SVG matching frame 00:14 */}
            <svg
              viewBox="0 0 440 286"
              className="pointer-events-none absolute inset-0 h-full w-full rounded-xl"
              aria-hidden="true"
            >
              {/* Left & right side flaps */}
              <polygon points="0,0 220,152 0,286" fill="#462575" />
              <polygon points="440,0 220,152 440,286" fill="#42226e" />
              {/* Bottom flap */}
              <polygon points="0,286 220,144 440,286" fill="#4d2980" />
              {/* Crisp subtle fold lines */}
              <line x1="0" y1="0" x2="220" y2="150" stroke="#7d59aa" strokeWidth="1" opacity="0.45" />
              <line x1="440" y1="0" x2="220" y2="150" stroke="#7d59aa" strokeWidth="1" opacity="0.45" />
              <line x1="0" y1="286" x2="220" y2="146" stroke="#8f6bbb" strokeWidth="1" opacity="0.45" />
              <line x1="440" y1="286" x2="220" y2="146" stroke="#8f6bbb" strokeWidth="1" opacity="0.45" />
              <rect
                x="0.5"
                y="0.5"
                width="439"
                height="285"
                rx="12"
                fill="none"
                stroke="#7d59aa"
                strokeOpacity="0.35"
              />
            </svg>

            {/* Hinged Top Triangular Flap */}
            <div
              className={`envelope-flap pointer-events-none absolute inset-x-0 top-0 z-10 h-[58%] origin-top overflow-hidden rounded-t-xl ${
                stage === 'opening' ? 'envelope-flap-open' : ''
              }`}
            >
              <svg viewBox="0 0 440 166" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
                <polygon points="0,0 440,0 220,162" fill="#522c87" />
                <polyline
                  points="0,0 220,162 440,0"
                  fill="none"
                  stroke="#916cbf"
                  strokeWidth="1.2"
                  opacity="0.55"
                />
              </svg>
            </div>

            {/* Center Rose-Gold Wax Seal with Red Heart */}
            <button
              type="button"
              onClick={handleOpenSeal}
              aria-label="Open love letter"
              className={`seal-pulse absolute top-[50%] left-1/2 z-20 flex h-[78px] w-[78px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-[#f4cda0] bg-[#c97e8c] shadow-xl transition-all duration-300 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8d77a] ${
                stage === 'opening' ? 'scale-125 opacity-0' : 'opacity-100'
              }`}
            >
              <Heart className="h-9 w-9 fill-[#c82d41] text-[#a61f33]" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Opened Cream Stationery Letter Card (frames 00:16 - 00:17) */}
      {stage === 'open' && (
        <div className="letter-rise relative z-10 flex w-full max-w-[460px] flex-col items-center">
          <div className="max-h-[70vh] w-full overflow-y-auto rounded-2xl bg-[#fbf4e6] px-7 py-9 text-[#2b1a30] shadow-2xl shadow-black/55 sm:px-9 sm:py-10">
            <div className="space-y-5 text-[16px] leading-[1.72] italic sm:text-[17px]">
              <p className="font-script text-xl text-[#6c2848] not-italic">
                Dear {config.recipientName},
              </p>
              {paragraphs.map((paragraph, idx) => (
                <p key={idx} className="font-medium text-[#2d1d2f]">
                  {paragraph}
                </p>
              ))}
              <p className="pt-2 font-script text-xl text-[#5a203e] not-italic">
                — {config.senderName}
              </p>
            </div>
          </div>

          {/* Rose-pink "One last thing" capsule CTA matching frame 00:17 */}
          <button
            type="button"
            onClick={onContinue}
            className="mt-6 min-h-[48px] whitespace-nowrap rounded-full bg-[#f08ca9] px-8 py-3 text-sm font-semibold text-[#1f0b23] shadow-lg shadow-[#f08ca9]/25 transition hover:bg-[#f6a5bd] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f08ca9]"
          >
            {config.letterButtonLabel}
          </button>
        </div>
      )}
    </section>
  );
}
