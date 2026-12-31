export type SceneId = 'journey' | 'fireworks' | 'memories' | 'letter' | 'finale';

export type SceneArtworkId =
  | 'sunset-walk'
  | 'coffee-date'
  | 'starry-drive'
  | 'fairy-lights'
  | 'midnight-sky';

export type LetterInkColor = 'blue' | 'royal' | 'burgundy' | 'charcoal';

export interface MemoryItem {
  id: string;
  caption: string;
  dateLabel: string;
  imageUrl?: string;
  artworkId: SceneArtworkId;
}

export interface SurpriseConfig {
  id: string;
  title: string;
  targetYear: string;
  roadHeadline: string;
  senderPill: string;
  recipientPill: string;
  recipientName: string;
  senderName: string;
  welcomeBadge: string;
  welcomeHeadline: string;
  memoriesHeadline: string;
  memoriesSubtitle: string;
  memories: MemoryItem[];
  letterHeadline: string;
  letterHint: string;
  letterBody: string;
  letterInkColor: LetterInkColor;
  letterButtonLabel: string;
  songUrl: string;
  songTitle: string;
  qrCardTopText: string;
  qrCardBottomText: string;
  ownerId?: string;
  updatedAt: string;
}

export interface SavedSurpriseRecord {
  id: string;
  title: string;
  config: SurpriseConfig;
  updatedAt: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export interface StarSpec {
  id: number;
  x: number;
  y: number;
  size: number;
  minOpacity: number;
  maxOpacity: number;
  duration: number;
  delay: number;
  tint: string;
}

export interface HeartTargetPoint {
  x: number;
  y: number;
}
