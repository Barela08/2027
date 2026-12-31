import { useEffect, useState } from 'react';
import { QrCode, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { QRCardModal } from './components/QRCardModal';
import { SceneFireworks } from './components/SceneFireworks';
import { SceneHeartFinale } from './components/SceneHeartFinale';
import { SceneLetter } from './components/SceneLetter';
import { SceneMemories } from './components/SceneMemories';
import { SceneRoadJourney } from './components/SceneRoadJourney';
import { StarfieldBackground } from './components/StarfieldBackground';
import { StudioDrawer } from './components/StudioDrawer';
import type { SavedSurpriseRecord, SceneId, SurpriseConfig } from './types/surprise';
import { musicBox } from './utils/audio';
import {
  DEFAULT_SURPRISE,
  SCENE_LABELS,
  SCENE_ORDER,
  createSurpriseId,
  decodeSurpriseFromUrl,
} from './utils/surpriseLogic';

const STORAGE_ACTIVE_KEY = 'hackifypro_surprise_active_v1';
const STORAGE_LIBRARY_KEY = 'hackifypro_surprise_library_v1';

function readInitialConfig(): SurpriseConfig {
  try {
    const hash = window.location.hash;
    if (hash.startsWith('#s=')) {
      const decoded = decodeSurpriseFromUrl(hash.slice(3));
      if (decoded) return decoded;
    }
    const stored = window.localStorage.getItem(STORAGE_ACTIVE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as SurpriseConfig;
      if (parsed && Array.isArray(parsed.memories) && parsed.memories.length > 0) {
        return { ...DEFAULT_SURPRISE, ...parsed };
      }
    }
  } catch {
    // Use default surprise when storage is unavailable
  }
  return DEFAULT_SURPRISE;
}

function readInitialLibrary(): SavedSurpriseRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_LIBRARY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedSurpriseRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Return default seeded library record on error
  }
  return [
    {
      id: DEFAULT_SURPRISE.id,
      title: DEFAULT_SURPRISE.title,
      config: DEFAULT_SURPRISE,
      updatedAt: DEFAULT_SURPRISE.updatedAt,
    },
  ];
}

function readInitialScene(): SceneId {
  try {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get('scene') as SceneId | null;
    if (requested && SCENE_ORDER.includes(requested)) {
      return requested;
    }
    if (params.get('autostart') === '1') {
      return 'fireworks';
    }
  } catch {
    // Default to journey
  }
  return 'journey';
}

export default function App() {
  const [config, setConfig] = useState<SurpriseConfig>(readInitialConfig);
  const [savedList, setSavedList] = useState<SavedSurpriseRecord[]>(readInitialLibrary);
  const [activeScene, setActiveScene] = useState<SceneId>(readInitialScene);
  const [journeyRunKey, setJourneyRunKey] = useState(0);
  const [studioOpen, setStudioOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [sharedLoading, setSharedLoading] = useState(false);
  const [sharedNotice, setSharedNotice] = useState('');

  // Load shared surprise from Express backend if ?s=<id> is present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedId = params.get('s');
    if (!sharedId) return;

    let cancelled = false;
    setSharedLoading(true);

    fetch(`/api/surprises/${encodeURIComponent(sharedId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { config?: SurpriseConfig } | null) => {
        if (cancelled) return;
        if (payload?.config && Array.isArray(payload.config.memories)) {
          setConfig({ ...DEFAULT_SURPRISE, ...payload.config });
          setActiveScene('journey');
          setJourneyRunKey((k) => k + 1);
        } else {
          setSharedNotice('This shared surprise link could not be found. Showing the default 2027 story.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSharedNotice('Could not reach the server to load this shared link.');
        }
      })
      .finally(() => {
        if (!cancelled) setSharedLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Persist active draft locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(config));
    } catch {
      // Ignore quota errors on large embedded photos
    }
  }, [config]);

  // Persist saved library locally
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_LIBRARY_KEY, JSON.stringify(savedList));
    } catch {
      // Ignore quota errors
    }
  }, [savedList]);

  useEffect(() => {
    document.body.dataset.state = activeScene;
  }, [activeScene]);

  useEffect(() => {
    return () => {
      musicBox.stop();
    };
  }, []);

  const handleToggleMusic = () => {
    const next = musicBox.toggle();
    setMusicOn(next);
  };

  const handleSaveToLibrary = (nextConfig: SurpriseConfig) => {
    const record: SavedSurpriseRecord = {
      id: nextConfig.id,
      title: nextConfig.title.trim() || `For ${nextConfig.recipientName}`,
      config: nextConfig,
      updatedAt: new Date().toISOString(),
    };

    setSavedList((prev) => {
      const exists = prev.some((item) => item.id === record.id);
      if (exists) {
        return prev.map((item) => (item.id === record.id ? record : item));
      }
      return [record, ...prev];
    });

    // Best-effort sync to server so share links stay updated
    void fetch('/api/surprises', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config: nextConfig }),
    }).catch(() => {});
  };

  const handleLoadRecord = (record: SavedSurpriseRecord) => {
    setConfig({ ...record.config });
    setActiveScene('journey');
    setJourneyRunKey((k) => k + 1);
  };

  const handleDuplicateRecord = (record: SavedSurpriseRecord) => {
    const copyId = createSurpriseId('srp');
    const copyTitle = `${record.title} (Copy)`;
    const copyConfig: SurpriseConfig = {
      ...record.config,
      id: copyId,
      title: copyTitle,
      updatedAt: new Date().toISOString(),
    };
    const nextRecord: SavedSurpriseRecord = {
      id: copyId,
      title: copyTitle,
      config: copyConfig,
      updatedAt: copyConfig.updatedAt,
    };
    setSavedList((prev) => [nextRecord, ...prev]);
  };

  const handleDeleteRecord = (id: string) => {
    setSavedList((prev) => prev.filter((item) => item.id !== id));
    void fetch(`/api/surprises/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  };

  const handleReplay = () => {
    setActiveScene('journey');
    setJourneyRunKey((k) => k + 1);
  };

  const handleSceneSelect = (scene: SceneId) => {
    setActiveScene(scene);
    if (scene === 'journey') {
      setJourneyRunKey((k) => k + 1);
    }
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#160a26] text-[#f5ecd9]">
      <StarfieldBackground />

      {/* Minimal Top Bar: 3 crisp zones, single-line controls */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-white/[0.06] bg-[#160a26]/65 px-4 backdrop-blur-md sm:px-6">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleReplay();
          }}
          className="font-script shrink-0 whitespace-nowrap text-lg tracking-wide text-[#f8d77a] transition hover:text-[#fce8a8]"
        >
          HackifyPro
        </a>

        <nav
          aria-label="Surprise chapters"
          className="hidden items-center gap-5 text-xs font-medium text-[#cbbde0] md:flex"
        >
          {SCENE_ORDER.map((scene) => {
            const active = activeScene === scene;
            return (
              <button
                key={scene}
                type="button"
                onClick={() => handleSceneSelect(scene)}
                className={`relative shrink-0 whitespace-nowrap py-1 transition ${
                  active ? 'text-[#f8d77a]' : 'hover:text-[#faf2e2]'
                }`}
              >
                {scene === 'fireworks' ? config.targetYear : SCENE_LABELS[scene]}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#f8d77a]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMusic}
            aria-label={musicOn ? 'Mute ambient music' : 'Play ambient music'}
            aria-pressed={musicOn}
            className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
              musicOn
                ? 'border-[#f8d77a] bg-[#f8d77a]/15 text-[#f8d77a]'
                : 'border-[#4a2e72] bg-[#211138]/75 text-[#d8cae8] hover:border-[#f8d77a]'
            }`}
          >
            {musicOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setStudioOpen(true)}
            aria-label="Customize surprise"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#4a2e72] bg-[#211138]/75 px-3 text-xs font-medium text-[#e7daf5] transition hover:border-[#f8d77a] hover:text-[#f8d77a]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Customize</span>
          </button>

          <button
            type="button"
            onClick={() => setQrOpen(true)}
            aria-label="Open QR code card"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#7a1c31] px-3.5 text-xs font-semibold text-[#fce0e6] ring-1 ring-[#f8d2d9]/25 transition hover:bg-[#8e233b]"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>QR Card</span>
          </button>
        </div>
      </header>

      {/* Shared link status banner if needed */}
      {sharedNotice && (
        <div
          role="status"
          className="fixed top-16 left-1/2 z-30 w-[min(92vw,520px)] -translate-x-1/2 rounded-xl border border-[#5f3a88] bg-[#24123e]/95 px-4 py-2.5 text-center text-xs text-[#f5ecd9] shadow-lg backdrop-blur-sm"
        >
          {sharedNotice}
        </div>
      )}

      {/* Main Interactive Scene Viewport */}
      <main id="top" className="relative z-10 min-h-[100dvh] w-full">
        {sharedLoading ? (
          <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3">
            <p className="font-script text-2xl text-[#f8d77a]">Opening your surprise...</p>
          </div>
        ) : (
          <>
            {activeScene === 'journey' && (
              <SceneRoadJourney
                key={journeyRunKey}
                config={config}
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

      {/* Quiet Footer with HackifyPro Product Attribution & Mobile Scene Dots */}
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 pb-3">
        <div
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#160a26]/70 px-3 py-1.5 backdrop-blur-md md:hidden"
          role="tablist"
          aria-label="Scene navigation"
        >
          {SCENE_ORDER.map((scene) => {
            const active = activeScene === scene;
            return (
              <button
                key={scene}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Go to ${SCENE_LABELS[scene]}`}
                onClick={() => handleSceneSelect(scene)}
                className={`h-2 rounded-full transition-all ${
                  active ? 'w-5 bg-[#f8d77a]' : 'w-2 bg-[#5c427f]'
                }`}
              />
            );
          })}
        </div>
        <p className="text-[11px] font-medium tracking-wide text-[#b5a3ce]/75">
          A product of HackifyPro
        </p>
      </footer>

      {/* Customize & Saved Library Studio Drawer */}
      <StudioDrawer
        open={studioOpen}
        config={config}
        savedList={savedList}
        onClose={() => setStudioOpen(false)}
        onChange={setConfig}
        onSaveToLibrary={handleSaveToLibrary}
        onLoadRecord={handleLoadRecord}
        onDuplicateRecord={handleDuplicateRecord}
        onDeleteRecord={handleDeleteRecord}
        onOpenQr={() => setQrOpen(true)}
      />

      {/* Maroon Heart QR Card Share Modal */}
      <QRCardModal
        open={qrOpen}
        config={config}
        onClose={() => setQrOpen(false)}
        onUpdateQrText={(patch) =>
          setConfig((prev) => ({ ...prev, ...patch, updatedAt: new Date().toISOString() }))
        }
      />
    </div>
  );
}
