import { useEffect, useMemo, useState } from 'react';
import { Feather, Heart } from 'lucide-react';
import type { SurpriseConfig } from '../types/surprise';
import { getInkColorHex, splitLetterParagraphs } from '../utils/surpriseLogic';

interface SceneLetterProps {
  config: SurpriseConfig;
  onContinue: () => void;
}

type EnvelopeStage = 'sealed' | 'flapOpen' | 'rising' | 'open';

export function SceneLetter({ config, onContinue }: SceneLetterProps) {
  const [stage, setStage] = useState<EnvelopeStage>('sealed');
  const [typedCount, setTypedCount] = useState(0);

  const inkHex = getInkColorHex(config.letterInkColor);
  const fullLetter = useMemo(() => {
    const paragraphs = splitLetterParagraphs(config.letterBody);
    return paragraphs.join('\n\n');
  }, [config.letterBody]);

  // Trigger multi-stage envelope opening: flap flips -> letter slides UP out of envelope pocket -> expands
  const handleOpenSeal = () => {
    if (stage !== 'sealed') return;
    setStage('flapOpen');
    window.setTimeout(() => {
      setStage('rising');
    }, 480);
    window.setTimeout(() => {
      setStage('open');
      setTypedCount(0);
    }, 1580);
  };

  // Smooth realistic pen-writing reveal once the letter emerges from the envelope
  useEffect(() => {
    if (stage !== 'open') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setTypedCount(fullLetter.length);
      return;
    }

    const total = fullLetter.length;
    if (typedCount >= total) return;

    const timer = window.setInterval(() => {
      setTypedCount((prev) => {
        if (prev >= total) {
          window.clearInterval(timer);
          return total;
        }
        return Math.min(total, prev + 2);
      });
    }, 26);

    return () => window.clearInterval(timer);
  }, [stage, fullLetter.length]);

  const isWriting = stage === 'open' && typedCount < fullLetter.length;
  const visibleParagraphs = fullLetter.slice(0, typedCount).split(/\n{2,}/);

  return (
    <section
      aria-label="A letter for you"
      data-scene="letter"
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-4 pt-12 pb-20"
    >
      {/* Header visible while envelope is on stage */}
      {stage !== 'open' && (
        <div className="fade-slide-in mb-14 text-center sm:mb-16">
          <h1 className="font-script gold-glow text-balance text-[clamp(2.3rem,5.4vw,3.4rem)] leading-tight text-[#f8d77a]">
            {config.letterHeadline}
          </h1>
          <p className="mt-2 text-sm text-[#c7b9dc]">
            {stage === 'sealed'
              ? config.letterHint
              : 'Opening your handwritten note...'}
          </p>
        </div>
      )}

      {/* Layered Interactive Envelope / Letter Box where the letter literally slides OUT */}
      {stage !== 'open' && (
        <div className="envelope-perspective relative mt-6 w-full max-w-[440px]">
          <div className="relative aspect-[16/10.6] w-full rounded-xl shadow-2xl shadow-black/60">
            {/* Layer 0: Dark inner envelope back wall */}
            <div className="absolute inset-0 z-0 rounded-xl bg-[#2a1548]" />

            {/* Layer 1: Cream lined handwritten letter sheet emerging OUT of the envelope pocket */}
            <div
              data-testid="emerging-letter"
              className="letter-pull-out lined-paper absolute inset-x-5 top-3 bottom-3 z-10 overflow-hidden rounded-lg px-5 py-5 shadow-lg shadow-black/30"
              style={{
                transform:
                  stage === 'rising'
                    ? 'translateY(-62%) scale(0.98)'
                    : stage === 'flapOpen'
                      ? 'translateY(-6%)'
                      : 'translateY(4%)',
              }}
            >
              <p
                className="font-handwriting text-lg font-bold"
                style={{ color: inkHex }}
              >
                Dear {config.recipientName},
              </p>
              <p
                className="font-handwriting mt-2 line-clamp-4 text-[15px] leading-[1.75]"
                style={{ color: inkHex, opacity: 0.92 }}
              >
                {splitLetterParagraphs(config.letterBody)[0] || ''}
              </p>
            </div>

            {/* Layer 2: Front envelope pocket flaps (clipped cleanly so letter emerges from behind them!) */}
            <svg
              viewBox="0 0 440 292"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full rounded-xl"
              aria-hidden="true"
            >
              {/* Left side fold */}
              <polygon points="0,0 220,154 0,292" fill="#462575" />
              {/* Right side fold */}
              <polygon points="440,0 220,154 440,292" fill="#41216c" />
              {/* Bottom front pocket flap */}
              <polygon points="0,292 220,144 440,292" fill="#512b86" />
              {/* Crisp crease highlights */}
              <line x1="0" y1="0" x2="220" y2="152" stroke="#8f6bbb" strokeWidth="1" opacity="0.4" />
              <line x1="440" y1="0" x2="220" y2="152" stroke="#8f6bbb" strokeWidth="1" opacity="0.4" />
              <line x1="0" y1="292" x2="220" y2="146" stroke="#a280cc" strokeWidth="1.2" opacity="0.45" />
              <line x1="440" y1="292" x2="220" y2="146" stroke="#a280cc" strokeWidth="1.2" opacity="0.45" />
              <rect
                x="0.5"
                y="0.5"
                width="439"
                height="291"
                rx="12"
                fill="none"
                stroke="#8562b2"
                strokeOpacity="0.35"
              />
            </svg>

            {/* Layer 3: Hinged Top Triangular Flap (flips behind the emerging letter once open!) */}
            <div
              className={`envelope-flap pointer-events-none absolute inset-x-0 top-0 h-[58%] origin-top overflow-hidden rounded-t-xl ${
                stage === 'flapOpen' || stage === 'rising'
                  ? 'envelope-flap-open z-0'
                  : 'z-30'
              }`}
            >
              <svg
                viewBox="0 0 440 168"
                preserveAspectRatio="none"
                className="h-full w-full"
                aria-hidden="true"
              >
                <polygon points="0,0 440,0 220,164" fill="#5a3193" />
                <polyline
                  points="0,0 220,164 440,0"
                  fill="none"
                  stroke="#a07ecc"
                  strokeWidth="1.2"
                  opacity="0.55"
                />
              </svg>
            </div>

            {/* Layer 4: Center Rose-Gold Wax Heart Seal */}
            <button
              type="button"
              onClick={handleOpenSeal}
              aria-label="Open love letter"
              className={`seal-pulse absolute top-[50%] left-1/2 z-40 flex h-[78px] w-[78px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-[#f4cda0] bg-[#c97e8c] shadow-xl transition-all duration-300 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8d77a] ${
                stage !== 'sealed' ? 'pointer-events-none scale-125 opacity-0' : 'opacity-100'
              }`}
            >
              <Heart className="h-9 w-9 fill-[#c82d41] text-[#a61f33]" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Expanded Lined Stationery Paper with Live Pen Handwriting */}
      {stage === 'open' && (
        <div className="letter-rise relative z-10 flex w-full max-w-[500px] flex-col items-center">
          <div className="lined-paper relative max-h-[70dvh] w-full overflow-y-auto rounded-2xl px-5 py-7 pl-10 shadow-2xl shadow-black/60 sm:px-10 sm:py-10 sm:pl-14">
            {/* Subtle top paper fold crease + tiny pen icon */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <p
                className="font-handwriting text-xl font-bold sm:text-[26px]"
                style={{ color: inkHex }}
              >
                Dear {config.recipientName},
              </p>
              {isWriting && (
                <button
                  type="button"
                  onClick={() => setTypedCount(fullLetter.length)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#efe4ce] px-2.5 py-1 text-[11px] font-medium text-[#5e3f4e] transition hover:bg-[#e5d5b6]"
                >
                  <Feather className="h-3 w-3" />
                  <span>Read all</span>
                </button>
              )}
            </div>

            <div
              className="font-handwriting space-y-5 text-[17.5px] leading-[33px] sm:text-[20px]"
              style={{ color: inkHex }}
            >
              {visibleParagraphs.map((para, idx) => {
                const isLastVisible = idx === visibleParagraphs.length - 1;
                return (
                  <p key={idx} className="whitespace-pre-wrap">
                    {para}
                    {isWriting && isLastVisible && (
                      <span
                        className="pen-cursor"
                        style={{ backgroundColor: inkHex }}
                        aria-hidden="true"
                      />
                    )}
                  </p>
                );
              })}

              {!isWriting && (
                <p className="pt-3 text-right text-2xl font-bold">
                  — {config.senderName}
                </p>
              )}
            </div>
          </div>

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
