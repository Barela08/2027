import { useEffect, useRef, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { SceneFireworks } from './components/SceneFireworks';
import { SceneHeartFinale } from './components/SceneHeartFinale';
import { SceneLetter } from './components/SceneLetter';
import { SceneMemories } from './components/SceneMemories';
import { SceneRoadJourney } from './components/SceneRoadJourney';
import { StarfieldBackground } from './components/StarfieldBackground';
import { loadActiveSurpriseId, loadSurpriseById } from './lib/firestoreSurprises';
import type { SceneId, SurpriseConfig } from './types/surprise';
import { musicBox } from './utils/audio';
import { DEFAULT_SURPRISE, SCENE_ORDER } from './utils/surpriseLogic';

function isAdminRoute(): boolean {
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return path === '/admin' || path.startsWith('/admin/') || params.get('admin') === '1';
}

function readInitialScene(): SceneId {
  try {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('scene') as SceneId | null;
    if (requested && SCENE_ORDER.includes(requested)) return requested;
    if (params.get('autostart') === '1') return 'fireworks';
  } catch {
    // Default to journey
  }
  return 'journey';
}

export default function App() {
  const [adminMode, setAdminMode] = useState<boolean>(isAdminRoute);
  const [config, setConfig] = useState<SurpriseConfig>(DEFAULT_SURPRISE);
  const [loading, setLoading] = useState<boolean>(() => !isAdminRoute());
  const [activeScene, setActiveScene] = useState<SceneId>(readInitialScene);
  const [journeyRunKey, setJourneyRunKey] = useState(0);
  const startedRef = useRef(false);

  // Sync song URL and attempt immediate playback whenever the user page opens
  useEffect(() => {
    if (adminMode) {
      musicBox.stop();
      startedRef.current = false;
      return;
    }
    musicBox.setSongUrl(config.songUrl || '');
    musicBox.start();
    startedRef.current = true;
  }, [adminMode, config.songUrl]);

  // Retry audio unlock seamlessly on first gesture if mobile browser paused initial autoplay
  useEffect(() => {
    if (adminMode) return;
    const unlock = () => {
      musicBox.ensurePlaying();
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [adminMode]);

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setAdminMode(isAdminRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load surprise from Firestore for the pure user experience
  useEffect(() => {
    if (adminMode) return;
    let cancelled = false;
    setLoading(true);

    const fetchSurprise = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const requestedId = params.get('s');
        let loaded: SurpriseConfig | null = null;

        if (requestedId) {
          loaded = await loadSurpriseById(requestedId);
          if (!loaded) {
            const res = await fetch(`/api/surprises/${encodeURIComponent(requestedId)}`);
            if (res.ok) {
              const payload = (await res.json()) as { config?: SurpriseConfig };
              if (payload?.config) loaded = { ...DEFAULT_SURPRISE, ...payload.config };
            }
          }
        } else {
          const activeId = await loadActiveSurpriseId();
          if (activeId) {
            loaded = await loadSurpriseById(activeId);
          }
        }

        if (!cancelled && loaded) {
          setConfig(loaded);
        }
      } catch {
        // Gracefully display default 2027 surprise if Firestore is unreachable
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void fetchSurprise();
    return () => {
      cancelled = true;
    };
  }, [adminMode]);

  useEffect(() => {
    document.body.dataset.state = adminMode ? 'admin' : activeScene;
  }, [adminMode, activeScene]);

  useEffect(() => {
    return () => {
      musicBox.stop();
    };
  }, []);

  const returnToUser = (surpriseId?: string) => {
    const url = surpriseId ? `/?s=${encodeURIComponent(surpriseId)}` : '/';
    window.history.pushState({}, '', url);
    setAdminMode(false);
    setActiveScene('journey');
    setJourneyRunKey((k) => k + 1);
  };

  const handleReplay = () => {
    setActiveScene('journey');
    setJourneyRunKey((k) => k + 1);
    if (!startedRef.current) {
      musicBox.start();
      startedRef.current = true;
    } else {
      musicBox.ensurePlaying();
    }
  };

  if (adminMode) {
    return <AdminPanel onBackToUser={returnToUser} />;
  }

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#160a26] text-[#f5ecd9]">
      <StarfieldBackground />

      {/* Pure User Surprise Journey — zero buttons, zero nav bars, zero admin links, zero mute controls */}
      <main id="top" className="relative z-10 min-h-[100dvh] w-full">
        {loading ? (
          <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
            <p className="font-script text-2xl text-[#f8d77a]">Opening your surprise...</p>
          </div>
        ) : (
          <>
            {activeScene === 'journey' && (
              <SceneRoadJourney
                key={journeyRunKey}
                config={config}
                onFirstInteract={() => musicBox.ensurePlaying()}
                onComplete={() => setActiveScene('fireworks')}
              />
            )}
            {activeScene === 'fireworks' && (
              <SceneFireworks
                config={config}
                onContinue={() => setActiveScene('memories')}
              />
            )}
            {activeScene === 'memories' && (
              <SceneMemories
                config={config}
                onContinue={() => setActiveScene('letter')}
              />
            )}
            {activeScene === 'letter' && (
              <SceneLetter
                config={config}
                onContinue={() => setActiveScene('finale')}
              />
            )}
            {activeScene === 'finale' && (
              <SceneHeartFinale config={config} onReplay={handleReplay} />
            )}
          </>
        )}
      </main>

      {/* Quiet HackifyPro attribution only — no Admin link exposed on user side */}
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-center justify-center pb-2.5 text-[11px] font-medium tracking-wide text-[#b5a3ce]/55">
        <span>A product of HackifyPro</span>
      </footer>
    </div>
  );
}
