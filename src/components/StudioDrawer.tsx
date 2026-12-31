import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CopyPlus,
  ImagePlus,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  MemoryItem,
  SavedSurpriseRecord,
  SceneArtworkId,
  SurpriseConfig,
} from '../types/surprise';
import {
  ARTWORK_OPTIONS,
  DEFAULT_SURPRISE,
  createSurpriseId,
  formatShortDate,
  validateSurpriseConfig,
} from '../utils/surpriseLogic';
import { MemoryArtwork } from './MemoryArtwork';

interface StudioDrawerProps {
  open: boolean;
  config: SurpriseConfig;
  savedList: SavedSurpriseRecord[];
  onClose: () => void;
  onChange: (next: SurpriseConfig) => void;
  onSaveToLibrary: (config: SurpriseConfig) => void;
  onLoadRecord: (record: SavedSurpriseRecord) => void;
  onDuplicateRecord: (record: SavedSurpriseRecord) => void;
  onDeleteRecord: (id: string) => void;
  onOpenQr: () => void;
}

type StudioTab = 'story' | 'memories' | 'letter' | 'saved';

async function compressUploadedImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function StudioDrawer({
  open,
  config,
  savedList,
  onClose,
  onChange,
  onSaveToLibrary,
  onLoadRecord,
  onDuplicateRecord,
  onDeleteRecord,
  onOpenQr,
}: StudioDrawerProps) {
  const [tab, setTab] = useState<StudioTab>('story');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [uploadError, setUploadError] = useState('');

  const validation = useMemo(() => validateSurpriseConfig(config), [config]);

  const filteredSaved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedList;
    return savedList.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.config.recipientName.toLowerCase().includes(q) ||
        item.config.targetYear.includes(q)
    );
  }, [savedList, searchQuery]);

  if (!open) return null;

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2600);
  };

  const updateField = <K extends keyof SurpriseConfig>(key: K, value: SurpriseConfig[K]) => {
    onChange({
      ...config,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSave = () => {
    if (!validation.valid) {
      showNotice('Please fix the highlighted fields before saving.');
      return;
    }
    onSaveToLibrary({
      ...config,
      updatedAt: new Date().toISOString(),
    });
    showNotice('Saved to your library.');
  };

  const handleResetDefault = () => {
    onChange({
      ...DEFAULT_SURPRISE,
      id: createSurpriseId('srp'),
      updatedAt: new Date().toISOString(),
    });
    showNotice('Reset to the default 2027 surprise.');
  };

  const handleMemoryUpdate = (id: string, patch: Partial<MemoryItem>) => {
    updateField(
      'memories',
      config.memories.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
  };

  const handleAddMemory = () => {
    const nextArtwork: SceneArtworkId =
      ARTWORK_OPTIONS[config.memories.length % ARTWORK_OPTIONS.length].id;
    const item: MemoryItem = {
      id: createSurpriseId('mem'),
      caption: 'A favorite moment together',
      dateLabel: '2026',
      artworkId: nextArtwork,
    };
    updateField('memories', [...config.memories, item]);
    showNotice('Added a new Polaroid memory.');
  };

  const handleRemoveMemory = (id: string) => {
    if (config.memories.length <= 1) {
      setUploadError('Keep at least one memory card in your gallery.');
      return;
    }
    setUploadError('');
    updateField(
      'memories',
      config.memories.filter((m) => m.id !== id)
    );
  };

  const handleMoveMemory = (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= config.memories.length) return;
    const copy = [...config.memories];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    updateField('memories', copy);
  };

  const handleFileUpload = async (memoryId: string, file?: File | null) => {
    if (!file) return;
    setUploadError('');
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    try {
      const compressed = await compressUploadedImage(file);
      handleMemoryUpdate(memoryId, { imageUrl: compressed });
      showNotice('Photo uploaded into Polaroid card.');
    } catch {
      setUploadError('Could not process that image. Please try another file.');
    }
  };

  const fieldError = (key: string) =>
    validation.errors[key] ? (
      <span className="mt-1 block text-xs text-[#f59cb4]">{validation.errors[key]}</span>
    ) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#090313]/72 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Customize surprise studio"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-[500px] flex-col border-l border-[#402664] bg-[#1a0d2d] text-[#f5ecd9] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#341f54] px-6 py-4">
          <div>
            <h2 className="font-script text-2xl leading-none text-[#f8d77a]">Customize Studio</h2>
            <p className="mt-1 text-xs text-[#b5a4cf]">A product of HackifyPro</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customize studio"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#4a2e72] bg-[#24133d] text-[#e7daf5] transition hover:border-[#f8d77a] hover:text-[#f8d77a]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div
          className="grid grid-cols-4 gap-1 border-b border-[#341f54] bg-[#140923] px-4 py-2"
          role="tablist"
          aria-label="Studio sections"
        >
          {(
            [
              ['story', 'Story'],
              ['memories', `Photos (${config.memories.length})`],
              ['letter', 'Letter'],
              ['saved', `Saved (${savedList.length})`],
            ] as Array<[StudioTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`min-h-[38px] whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition ${
                tab === id
                  ? 'bg-[#2e184f] text-[#f8d77a]'
                  : 'text-[#bbaad3] hover:bg-[#21103a] hover:text-[#f5ecd9]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Notice Toast */}
        {notice && (
          <div className="border-b border-[#4f3378] bg-[#2a1747] px-6 py-2.5 text-xs font-medium text-[#fce8a8]">
            {notice}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === 'story' && (
            <div className="space-y-5">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                  Surprise title (saved list)
                </span>
                <input
                  type="text"
                  value={config.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Target Year
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={config.targetYear}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                      updateField('targetYear', val);
                      if (val.length === 4) {
                        updateField('welcomeBadge', `WELCOME ${val}`);
                      }
                    }}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] tabular-nums focus:border-[#f8d77a] focus:outline-none"
                  />
                  {fieldError('targetYear')}
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Welcome badge
                  </span>
                  <input
                    type="text"
                    value={config.welcomeBadge}
                    onChange={(e) => updateField('welcomeBadge', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Your road label
                  </span>
                  <input
                    type="text"
                    maxLength={10}
                    value={config.senderPill}
                    onChange={(e) => updateField('senderPill', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                  {fieldError('senderPill')}
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Partner road label
                  </span>
                  <input
                    type="text"
                    maxLength={10}
                    value={config.recipientPill}
                    onChange={(e) => updateField('recipientPill', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                  {fieldError('recipientPill')}
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Recipient name
                  </span>
                  <input
                    type="text"
                    value={config.recipientName}
                    onChange={(e) => updateField('recipientName', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                  {fieldError('recipientName')}
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Your name (sign-off)
                  </span>
                  <input
                    type="text"
                    value={config.senderName}
                    onChange={(e) => updateField('senderName', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                  {fieldError('senderName')}
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                  Road journey headline
                </span>
                <input
                  type="text"
                  value={config.roadHeadline}
                  onChange={(e) => updateField('roadHeadline', e.target.value)}
                  className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                  Fireworks headline
                </span>
                <input
                  type="text"
                  value={config.welcomeHeadline}
                  onChange={(e) => updateField('welcomeHeadline', e.target.value)}
                  className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                />
              </label>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#4a2e72] px-4 py-2 text-xs font-medium text-[#cbbde0] transition hover:border-[#f8d77a] hover:text-[#f8d77a]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset to default story</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'memories' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Gallery heading
                  </span>
                  <input
                    type="text"
                    value={config.memoriesHeadline}
                    onChange={(e) => updateField('memoriesHeadline', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Gallery subtitle
                  </span>
                  <input
                    type="text"
                    value={config.memoriesSubtitle}
                    onChange={(e) => updateField('memoriesSubtitle', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>
              </div>

              {uploadError && (
                <p role="alert" className="text-xs font-medium text-[#f59cb4]">
                  {uploadError}
                </p>
              )}

              <div className="space-y-3 pt-1">
                {config.memories.map((memory, idx) => (
                  <div
                    key={memory.id}
                    className="rounded-2xl border border-[#3e2561] bg-[#211138] p-3.5"
                  >
                    <div className="flex gap-3">
                      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-[#faf2e2] p-1">
                        <div className="h-full w-full overflow-hidden rounded-sm">
                          <MemoryArtwork
                            artworkId={memory.artworkId}
                            imageUrl={memory.imageUrl}
                            alt={memory.caption}
                          />
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <input
                          type="text"
                          aria-label={`Memory ${idx + 1} caption`}
                          value={memory.caption}
                          onChange={(e) =>
                            handleMemoryUpdate(memory.id, { caption: e.target.value })
                          }
                          placeholder="Write a sweet caption..."
                          className="w-full rounded-lg border border-[#452a6b] bg-[#160a26] px-2.5 py-1.5 text-xs text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                        />
                        {fieldError(`memory-${memory.id}`)}

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            aria-label={`Memory ${idx + 1} date`}
                            value={memory.dateLabel}
                            onChange={(e) =>
                              handleMemoryUpdate(memory.id, { dateLabel: e.target.value })
                            }
                            placeholder="e.g. June 2026"
                            className="w-full rounded-lg border border-[#452a6b] bg-[#160a26] px-2.5 py-1.5 text-xs text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                          />
                          <select
                            aria-label={`Memory ${idx + 1} scene artwork`}
                            value={memory.artworkId}
                            onChange={(e) =>
                              handleMemoryUpdate(memory.id, {
                                artworkId: e.target.value as SceneArtworkId,
                              })
                            }
                            className="w-full rounded-lg border border-[#452a6b] bg-[#160a26] px-2 py-1.5 text-xs text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                          >
                            {ARTWORK_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#341f54] pt-2.5">
                      <div className="flex items-center gap-2">
                        <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#513378] bg-[#2a1746] px-2.5 py-1 text-xs font-medium text-[#f5ecd9] transition hover:border-[#f8d77a]">
                          <Upload className="h-3.5 w-3.5 text-[#f8d77a]" />
                          <span>{memory.imageUrl ? 'Replace photo' : 'Upload photo'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              void handleFileUpload(memory.id, e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        {memory.imageUrl && (
                          <button
                            type="button"
                            onClick={() => handleMemoryUpdate(memory.id, { imageUrl: undefined })}
                            className="text-xs text-[#cbbde0] hover:text-[#f59cb4]"
                          >
                            Remove photo
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Move memory ${idx + 1} up`}
                          disabled={idx === 0}
                          onClick={() => handleMoveMemory(idx, -1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#452a6b] text-[#d8cae8] transition hover:border-[#f8d77a] disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move memory ${idx + 1} down`}
                          disabled={idx === config.memories.length - 1}
                          onClick={() => handleMoveMemory(idx, 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#452a6b] text-[#d8cae8] transition hover:border-[#f8d77a] disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete memory ${idx + 1}`}
                          onClick={() => handleRemoveMemory(memory.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#452a6b] text-[#f38ba8] transition hover:border-[#f38ba8] hover:bg-[#f38ba8]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddMemory}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#63438f] bg-[#211138]/60 text-xs font-semibold text-[#fce8a8] transition hover:border-[#f8d77a] hover:bg-[#2a1746]"
              >
                <ImagePlus className="h-4 w-4" />
                <span>Add another memory card</span>
              </button>
            </div>
          )}

          {tab === 'letter' && (
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                  Envelope headline
                </span>
                <input
                  type="text"
                  value={config.letterHeadline}
                  onChange={(e) => updateField('letterHeadline', e.target.value)}
                  className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                  Envelope tap hint
                </span>
                <input
                  type="text"
                  value={config.letterHint}
                  onChange={(e) => updateField('letterHint', e.target.value)}
                  className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                  Letter message (leave a blank line between paragraphs)
                </span>
                <textarea
                  rows={10}
                  value={config.letterBody}
                  onChange={(e) => updateField('letterBody', e.target.value)}
                  className="w-full resize-y rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-3 text-sm leading-relaxed text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                />
                {fieldError('letterBody')}
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                  Button after letter
                </span>
                <input
                  type="text"
                  value={config.letterButtonLabel}
                  onChange={(e) => updateField('letterButtonLabel', e.target.value)}
                  className="w-full rounded-xl border border-[#452a6b] bg-[#24133d] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                />
              </label>
            </div>
          )}

          {tab === 'saved' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 rounded-xl border border-[#452a6b] bg-[#140923] px-3 py-2">
                <Search className="h-4 w-4 text-[#9d8ab8]" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search saved surprises..."
                  aria-label="Search saved surprises"
                  className="w-full bg-transparent text-xs text-[#faf2e2] placeholder:text-[#7e6a9b] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  const fresh: SurpriseConfig = {
                    ...DEFAULT_SURPRISE,
                    id: createSurpriseId('srp'),
                    title: `Surprise ${savedList.length + 1}`,
                    updatedAt: new Date().toISOString(),
                  };
                  onChange(fresh);
                  setTab('story');
                  showNotice('Started a fresh surprise draft.');
                }}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#63438f] text-xs font-semibold text-[#fce8a8] transition hover:border-[#f8d77a]"
              >
                <Plus className="h-4 w-4" />
                <span>Create new surprise</span>
              </button>

              {filteredSaved.length === 0 ? (
                <div className="rounded-2xl border border-[#362054] bg-[#211138]/60 px-5 py-8 text-center">
                  <p className="text-sm font-medium text-[#e7daf5]">No saved surprises yet</p>
                  <p className="mt-1 text-xs text-[#a594bf]">
                    Save your current customization to keep and reuse it anytime.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredSaved.map((record) => (
                    <div
                      key={record.id}
                      className="rounded-2xl border border-[#3e2561] bg-[#211138] p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#faf2e2]">
                            {record.title}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#a997c4]">
                            For {record.config.recipientName} · {record.config.targetYear} ·{' '}
                            {record.config.memories.length} photos ·{' '}
                            {formatShortDate(record.updatedAt)}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadRecord(record);
                            showNotice(`Loaded "${record.title}".`);
                          }}
                          className="min-h-[34px] rounded-lg bg-[#f8d77a] px-3.5 text-xs font-semibold text-[#1a0d2d] transition hover:bg-[#fce6a6]"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          aria-label={`Duplicate ${record.title}`}
                          onClick={() => {
                            onDuplicateRecord(record);
                            showNotice(`Duplicated "${record.title}".`);
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#4a2e72] px-3 text-xs text-[#e7daf5] transition hover:border-[#f8d77a]"
                        >
                          <CopyPlus className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${record.title}`}
                          onClick={() => {
                            onDeleteRecord(record.id);
                            showNotice(`Deleted "${record.title}".`);
                          }}
                          className="ml-auto flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#4a2e72] text-[#f38ba8] transition hover:border-[#f38ba8] hover:bg-[#f38ba8]/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Sticky Actions */}
        <div className="flex items-center gap-2.5 border-t border-[#341f54] bg-[#140923] px-6 py-4">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#f8d77a] px-5 text-sm font-semibold text-[#1a0d2d] transition hover:bg-[#fce6a6]"
          >
            <Save className="h-4 w-4" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenQr();
            }}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#5d4285] bg-[#24133d] px-5 text-sm font-medium text-[#faf2e2] transition hover:border-[#f8d77a] hover:text-[#f8d77a]"
          >
            <span>QR Card</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
