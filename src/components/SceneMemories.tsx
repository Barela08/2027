import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import type { SurpriseConfig } from '../types/surprise';
import { MemoryArtwork } from './MemoryArtwork';

interface SceneMemoriesProps {
  config: SurpriseConfig;
  onContinue: () => void;
}

export function SceneMemories({ config, onContinue }: SceneMemoriesProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const pointerStartX = useRef<number | null>(null);
  const memories = config.memories;
  const total = memories.length;

  useEffect(() => {
    if (activeIndex >= total) {
      setActiveIndex(Math.max(0, total - 1));
    }
  }, [activeIndex, total]);

  const goPrev = () => setActiveIndex((prev) => (prev > 0 ? prev - 1 : total - 1));
  const goNext = () => setActiveIndex((prev) => (prev < total - 1 ? prev + 1 : 0));

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') goPrev();
      if (event.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (pointerStartX.current === null) return;
    const dx = e.clientX - pointerStartX.current;
    if (dx < -45) goNext();
    if (dx > 45) goPrev();
    pointerStartX.current = null;
  };

  return (
    <section
      aria-label="Cute memories polaroid gallery"
      data-scene="memories"
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-4 pt-16 pb-20"
    >
      {/* Header matching frames 00:11 - 00:13 */}
      <div className="fade-slide-in mb-7 text-center sm:mb-9">
        <h1 className="font-script gold-glow text-balance text-[clamp(2.3rem,5.4vw,3.5rem)] leading-tight text-[#f8d77a]">
          {config.memoriesHeadline}
        </h1>
        <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#c7b9dc]">
          <span>{config.memoriesSubtitle}</span>
          <Heart className="h-3.5 w-3.5 text-[#f38ba8]" aria-hidden="true" />
        </p>
      </div>

      {/* Horizontal peeking Polaroid carousel */}
      <div
        className="relative flex w-full max-w-[1180px] items-center justify-center select-none"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous memory"
          className="z-20 mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#4c3074] bg-[#21113b]/85 text-[#f5ecd9] backdrop-blur-sm transition hover:border-[#f8d77a] hover:text-[#f8d77a] sm:mr-6 lg:mr-14"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="relative h-[420px] w-full max-w-[780px] overflow-visible sm:h-[465px]">
          {memories.map((memory, idx) => {
            let offset = idx - activeIndex;
            if (total > 2) {
              if (offset > total / 2) offset -= total;
              if (offset < -total / 2) offset += total;
            }
            const isActive = offset === 0;
            const isVisible = Math.abs(offset) <= 1;

            return (
              <div
                key={memory.id}
                aria-hidden={!isActive}
                onClick={() => !isActive && setActiveIndex(idx)}
                className={`absolute top-1/2 left-1/2 w-[min(76vw,300px)] cursor-pointer transition-all duration-500 ease-out sm:w-[325px] ${
                  isVisible ? 'pointer-events-auto' : 'pointer-events-none opacity-0'
                }`}
                style={{
                  transform: `translate(calc(-50% + ${offset * 102}%), -50%) scale(${
                    isActive ? 1 : 0.86
                  }) rotate(${isActive ? 0 : offset * 2.5}deg)`,
                  opacity: isActive ? 1 : isVisible ? 0.54 : 0,
                  zIndex: isActive ? 15 : 5,
                }}
              >
                <div className="rounded-lg bg-[#faf2e2] p-3.5 pb-6 shadow-2xl shadow-black/55 sm:p-4 sm:pb-7">
                  <div className="aspect-[4/4.4] w-full overflow-hidden rounded-[4px] bg-[#24123b]">
                    <MemoryArtwork
                      artworkId={memory.artworkId}
                      imageUrl={memory.imageUrl}
                      alt={memory.caption}
                    />
                  </div>
                  <div className="mt-3.5 px-1 text-center">
                    <p className="font-script text-[17px] leading-snug text-[#2a1736]">
                      {memory.caption}
                    </p>
                    {memory.dateLabel && (
                      <p className="mt-1 text-xs font-medium text-[#755a7c]">
                        {memory.dateLabel}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next memory"
          className="z-20 ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#4c3074] bg-[#21113b]/85 text-[#f5ecd9] backdrop-blur-sm transition hover:border-[#f8d77a] hover:text-[#f8d77a] sm:ml-6 lg:ml-14"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Pagination dots & Swipe hint matching video */}
      <div className="mt-6 flex flex-col items-center gap-3">
        <div className="flex items-center gap-2.5" role="tablist" aria-label="Memory slides">
          {memories.map((memory, idx) => (
            <button
              key={memory.id}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              aria-label={`View memory ${idx + 1}: ${memory.caption}`}
              onClick={() => setActiveIndex(idx)}
              className={`h-2.5 rounded-full transition-all duration-300 ${
                idx === activeIndex
                  ? 'w-6 bg-[#f8d77a]'
                  : 'w-2.5 bg-[#5a427a] hover:bg-[#9c84bf]'
              }`}
            />
          ))}
        </div>

        <span className="text-xs tracking-wide text-[#9e8db8]">
          Swipe or use arrows · {activeIndex + 1} / {total}
        </span>

        <button
          type="button"
          onClick={onContinue}
          className="mt-3 inline-flex min-h-[46px] items-center gap-2 whitespace-nowrap rounded-full bg-[#f8d77a] px-7 py-2.5 text-sm font-semibold text-[#1a0d2d] shadow-lg shadow-[#f8d77a]/15 transition hover:bg-[#fce6a6] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f8d77a]"
        >
          <span>Open your letter</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
