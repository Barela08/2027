import type {
  HeartTargetPoint,
  MemoryItem,
  SceneArtworkId,
  SceneId,
  StarSpec,
  SurpriseConfig,
  ValidationResult,
} from '../types/surprise';

export const SCENE_ORDER: SceneId[] = [
  'journey',
  'fireworks',
  'memories',
  'letter',
  'finale',
];

export const SCENE_LABELS: Record<SceneId, string> = {
  journey: 'Journey',
  fireworks: '2027',
  memories: 'Memories',
  letter: 'Letter',
  finale: 'Heart',
};

export const ARTWORK_OPTIONS: Array<{ id: SceneArtworkId; label: string }> = [
  { id: 'sunset-walk', label: 'Golden Hour Walk' },
  { id: 'coffee-date', label: 'Rainy Coffee Date' },
  { id: 'starry-drive', label: 'Midnight Drive' },
  { id: 'fairy-lights', label: 'Warm Fairy Lights' },
  { id: 'midnight-sky', label: 'Starry Rooftop' },
];

export const INK_COLOR_OPTIONS: Array<{
  id: 'blue' | 'royal' | 'burgundy' | 'charcoal';
  label: string;
  hex: string;
}> = [
  { id: 'blue', label: 'Midnight Blue Pen', hex: '#1d2f5e' },
  { id: 'royal', label: 'Royal Fountain Ink', hex: '#2a2a72' },
  { id: 'burgundy', label: 'Warm Burgundy Ink', hex: '#5f1d35' },
  { id: 'charcoal', label: 'Classic Gel Charcoal', hex: '#232028' },
];

export function getInkColorHex(id: 'blue' | 'royal' | 'burgundy' | 'charcoal' | undefined): string {
  const found = INK_COLOR_OPTIONS.find((item) => item.id === id);
  return found ? found.hex : '#1d2f5e';
}

export const DEFAULT_SURPRISE: SurpriseConfig = {
  id: 'hackifypro-2027-default',
  title: 'New Year 2027 Surprise',
  targetYear: '2027',
  roadHeadline: 'A little journey together...',
  senderPill: 'Me',
  recipientPill: 'You',
  recipientName: 'Joy',
  senderName: 'Aarav',
  welcomeBadge: 'WELCOME 2027',
  welcomeHeadline: 'Happy New Year!',
  memoriesHeadline: 'Cute Memories',
  memoriesSubtitle: 'A few moments I never want to forget',
  memories: [
    {
      id: 'mem-1',
      caption: 'Walking into golden hour with you',
      dateLabel: 'March 2026',
      artworkId: 'sunset-walk',
    },
    {
      id: 'mem-2',
      caption: 'Shared earphones & quiet laughs',
      dateLabel: 'June 2026',
      artworkId: 'starry-drive',
    },
    {
      id: 'mem-3',
      caption: 'Warm coffee while it rained outside',
      dateLabel: 'September 2026',
      artworkId: 'coffee-date',
    },
    {
      id: 'mem-4',
      caption: 'Under fairy lights, making new wishes',
      dateLabel: 'December 2026',
      artworkId: 'fairy-lights',
    },
  ],
  letterHeadline: 'A Letter for You',
  letterHint: 'Tap the heart seal to open your letter',
  letterBody: [
    'I wanted to make something small and quiet just to tell you how glad I am to have you in my life.',
    'Thank you for the laughs that came out of nowhere, for the patience on my difficult days, and for all the small moments that made this year feel lighter. You may not always notice what you do for me, but I do.',
    'I hope 2027 brings you good health, big wins and many quiet, happy days. I hope you get closer to everything you have been wishing for, and that you never doubt how much you matter.',
    'I am cheering for you, today and always. Happy New Year!',
  ].join('\n\n'),
  letterInkColor: 'blue',
  letterButtonLabel: 'One last thing',
  songUrl: '',
  songTitle: '',
  qrCardTopText: 'a little surprise',
  qrCardBottomText: 'scan to open it',
  updatedAt: '2026-12-31T00:00:00.000Z',
};

export function createSurpriseId(prefix = 'srp'): string {
  const random = Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36).slice(-4);
  return `${prefix}-${stamp}${random}`;
}

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function isValidImageSrc(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (trimmed.length === 0) return true;
  if (trimmed.startsWith('data:image/')) return true;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidAudioSrc(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (trimmed.length === 0) return true;
  if (trimmed.startsWith('/uploads/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeMemoriesForFirestore(memories: MemoryItem[]): MemoryItem[] {
  return memories.slice(0, 12).map((m, idx) => {
    const base: MemoryItem = {
      id: (m.id || `mem-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `mem-${idx + 1}`,
      caption: (m.caption || '').slice(0, 140),
      dateLabel: (m.dateLabel || '').slice(0, 40),
      artworkId: ARTWORK_OPTIONS.some((a) => a.id === m.artworkId) ? m.artworkId : 'sunset-walk',
    };
    if (
      m.imageUrl &&
      m.imageUrl.trim() &&
      !m.imageUrl.startsWith('data:') &&
      m.imageUrl.length <= 600 &&
      isValidImageSrc(m.imageUrl)
    ) {
      base.imageUrl = m.imageUrl.trim();
    }
    return base;
  });
}

export function validateSurpriseConfig(config: SurpriseConfig): ValidationResult {
  const errors: Record<string, string> = {};

  if (!config.targetYear.trim() || !/^\d{4}$/.test(config.targetYear.trim())) {
    errors.targetYear = 'Enter a valid 4-digit year (e.g. 2027).';
  }
  if (!config.recipientName.trim() || config.recipientName.trim().length > 50) {
    errors.recipientName = 'Recipient name is required (max 50 characters).';
  }
  if (!config.senderName.trim() || config.senderName.trim().length > 50) {
    errors.senderName = 'Sender name is required (max 50 characters).';
  }
  if (!config.senderPill.trim() || config.senderPill.trim().length > 12) {
    errors.senderPill = 'Road label must be 1–12 characters.';
  }
  if (!config.recipientPill.trim() || config.recipientPill.trim().length > 12) {
    errors.recipientPill = 'Road label must be 1–12 characters.';
  }
  if (!config.letterBody.trim() || config.letterBody.trim().length < 10) {
    errors.letterBody = 'Write at least a short note (10+ characters).';
  } else if (config.letterBody.length > 4000) {
    errors.letterBody = 'Letter must be under 4000 characters.';
  }
  if (!isValidAudioSrc(config.songUrl)) {
    errors.songUrl = 'Audio URL must be uploaded or start with https:// or http://.';
  }
  if (config.memories.length === 0) {
    errors.memories = 'Add at least one memory card.';
  }
  if (config.memories.length > 12) {
    errors.memories = 'Maximum 12 memory cards allowed.';
  }
  for (const memory of config.memories) {
    if (!memory.caption.trim()) {
      errors[`memory-${memory.id}`] = 'Each memory needs a short caption.';
    }
    if (!isValidImageSrc(memory.imageUrl)) {
      errors[`memory-img-${memory.id}`] = 'Image URL must start with http(s):// or be uploaded.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generateHeartTargets(
  count: number,
  centerX: number,
  centerY: number,
  scale: number,
  seed = 2027
): HeartTargetPoint[] {
  const points: HeartTargetPoint[] = [];
  if (count <= 0) return points;

  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    // Cluster 78% tightly on the outline so the heart silhouette matches the video crisply,
    // and float 22% softly inside/outside like luminous stardust.
    const onOutline = i < Math.floor(count * 0.78);
    const t = (i / Math.max(1, count)) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const baseX = 16 * Math.pow(Math.sin(t), 3);
    const baseY = -(
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)
    );

    const radialJitter = onOutline
      ? 0.96 + rand() * 0.09
      : 0.35 + Math.pow(rand(), 0.7) * 0.72;
    const px = centerX + baseX * scale * radialJitter + (rand() - 0.5) * scale * 0.6;
    const py = centerY + baseY * scale * radialJitter + (rand() - 0.5) * scale * 0.6;
    points.push({ x: px, y: py });
  }

  return points;
}

export function createStarfield(count: number, seed = 42): StarSpec[] {
  const tints = ['#ffffff', '#f8e6b8', '#e2d4f5', '#f5c7d7'];
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  return Array.from({ length: count }, (_, id) => {
    const minOpacity = 0.14 + rand() * 0.25;
    const maxOpacity = Math.min(0.95, minOpacity + 0.35 + rand() * 0.38);
    return {
      id,
      x: Math.round(rand() * 10000) / 100,
      y: Math.round(rand() * 10000) / 100,
      size: 1 + rand() * 2.1,
      minOpacity: Number(minOpacity.toFixed(2)),
      maxOpacity: Number(maxOpacity.toFixed(2)),
      duration: Number((2.4 + rand() * 4.2).toFixed(2)),
      delay: Number((rand() * 5).toFixed(2)),
      tint: tints[Math.floor(rand() * tints.length)],
    };
  });
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const base64 = padded + '='.repeat(padLen);
  let binary = '';
  if (typeof atob === 'function') {
    binary = atob(base64);
  } else {
    binary = Buffer.from(base64, 'base64').toString('binary');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSurpriseForUrl(config: SurpriseConfig): string {
  // Strip base64 inline images so URL-hash links stay compact and scannable as QR codes.
  const lightweight: SurpriseConfig = {
    ...config,
    memories: config.memories.map((m) => ({
      ...m,
      imageUrl: m.imageUrl && m.imageUrl.startsWith('data:') ? undefined : m.imageUrl,
    })),
  };
  return toBase64Url(JSON.stringify(lightweight));
}

export function decodeSurpriseFromUrl(encoded: string): SurpriseConfig | null {
  try {
    const raw = fromBase64Url(encoded);
    const parsed = JSON.parse(raw) as Partial<SurpriseConfig>;
    if (!parsed || typeof parsed !== 'object') return null;

    const memories: MemoryItem[] = Array.isArray(parsed.memories)
      ? parsed.memories
          .filter((m): m is MemoryItem => Boolean(m && typeof m.caption === 'string'))
          .slice(0, 12)
          .map((m, idx) => ({
            id: typeof m.id === 'string' && m.id ? m.id : `mem-${idx + 1}`,
            caption: m.caption.slice(0, 140),
            dateLabel: typeof m.dateLabel === 'string' ? m.dateLabel.slice(0, 40) : '',
            artworkId: ARTWORK_OPTIONS.some((a) => a.id === m.artworkId)
              ? m.artworkId
              : 'sunset-walk',
            imageUrl: isValidImageSrc(m.imageUrl) ? m.imageUrl : undefined,
          }))
      : DEFAULT_SURPRISE.memories;

    return {
      ...DEFAULT_SURPRISE,
      id: typeof parsed.id === 'string' ? parsed.id.slice(0, 64) : DEFAULT_SURPRISE.id,
      title: typeof parsed.title === 'string' ? parsed.title.slice(0, 80) : DEFAULT_SURPRISE.title,
      targetYear:
        typeof parsed.targetYear === 'string' && /^\d{4}$/.test(parsed.targetYear)
          ? parsed.targetYear
          : DEFAULT_SURPRISE.targetYear,
      roadHeadline:
        typeof parsed.roadHeadline === 'string'
          ? parsed.roadHeadline.slice(0, 80)
          : DEFAULT_SURPRISE.roadHeadline,
      senderPill:
        typeof parsed.senderPill === 'string'
          ? parsed.senderPill.slice(0, 10)
          : DEFAULT_SURPRISE.senderPill,
      recipientPill:
        typeof parsed.recipientPill === 'string'
          ? parsed.recipientPill.slice(0, 10)
          : DEFAULT_SURPRISE.recipientPill,
      recipientName:
        typeof parsed.recipientName === 'string'
          ? parsed.recipientName.slice(0, 40)
          : DEFAULT_SURPRISE.recipientName,
      senderName:
        typeof parsed.senderName === 'string'
          ? parsed.senderName.slice(0, 40)
          : DEFAULT_SURPRISE.senderName,
      welcomeBadge:
        typeof parsed.welcomeBadge === 'string'
          ? parsed.welcomeBadge.slice(0, 40)
          : DEFAULT_SURPRISE.welcomeBadge,
      welcomeHeadline:
        typeof parsed.welcomeHeadline === 'string'
          ? parsed.welcomeHeadline.slice(0, 60)
          : DEFAULT_SURPRISE.welcomeHeadline,
      memoriesHeadline:
        typeof parsed.memoriesHeadline === 'string'
          ? parsed.memoriesHeadline.slice(0, 60)
          : DEFAULT_SURPRISE.memoriesHeadline,
      memoriesSubtitle:
        typeof parsed.memoriesSubtitle === 'string'
          ? parsed.memoriesSubtitle.slice(0, 100)
          : DEFAULT_SURPRISE.memoriesSubtitle,
      memories: memories.length > 0 ? memories : DEFAULT_SURPRISE.memories,
      letterHeadline:
        typeof parsed.letterHeadline === 'string'
          ? parsed.letterHeadline.slice(0, 60)
          : DEFAULT_SURPRISE.letterHeadline,
      letterHint:
        typeof parsed.letterHint === 'string'
          ? parsed.letterHint.slice(0, 80)
          : DEFAULT_SURPRISE.letterHint,
      letterBody:
        typeof parsed.letterBody === 'string'
          ? parsed.letterBody.slice(0, 2400)
          : DEFAULT_SURPRISE.letterBody,
      letterButtonLabel:
        typeof parsed.letterButtonLabel === 'string'
          ? parsed.letterButtonLabel.slice(0, 36)
          : DEFAULT_SURPRISE.letterButtonLabel,
      qrCardTopText:
        typeof parsed.qrCardTopText === 'string'
          ? parsed.qrCardTopText.slice(0, 40)
          : DEFAULT_SURPRISE.qrCardTopText,
      qrCardBottomText:
        typeof parsed.qrCardBottomText === 'string'
          ? parsed.qrCardBottomText.slice(0, 40)
          : DEFAULT_SURPRISE.qrCardBottomText,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : DEFAULT_SURPRISE.updatedAt,
    };
  } catch {
    return null;
  }
}

export function splitLetterParagraphs(body: string): string[] {
  return body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function computePillOffsets(progress: number): {
  senderOffset: number;
  recipientOffset: number;
} {
  const p = clampProgress(progress);
  // Gently converge together as the pair walks into the 2027 archway
  const spread = 0.022 * (1 - p * 0.55);
  return {
    senderOffset: clampProgress(p + spread * 0.3),
    recipientOffset: clampProgress(p - spread * 0.3),
  };
}

export function formatShortDate(iso: string): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return 'Recently';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(parsed));
}
