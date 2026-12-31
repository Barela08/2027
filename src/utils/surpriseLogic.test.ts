import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SURPRISE,
  clampProgress,
  computePillOffsets,
  createStarfield,
  decodeSurpriseFromUrl,
  encodeSurpriseForUrl,
  generateHeartTargets,
  getInkColorHex,
  isValidAudioSrc,
  isValidImageSrc,
  sanitizeMemoriesForFirestore,
  splitLetterParagraphs,
  validateSurpriseConfig,
} from './surpriseLogic';

test('DEFAULT_SURPRISE passes validation cleanly', () => {
  const result = validateSurpriseConfig(DEFAULT_SURPRISE);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
});

test('validateSurpriseConfig rejects invalid year, missing names, and empty letter', () => {
  const invalid = {
    ...DEFAULT_SURPRISE,
    targetYear: '27',
    recipientName: '  ',
    senderName: '',
    letterBody: 'hi',
    memories: [],
  };
  const result = validateSurpriseConfig(invalid);
  assert.equal(result.valid, false);
  assert.ok(result.errors.targetYear);
  assert.ok(result.errors.recipientName);
  assert.ok(result.errors.senderName);
  assert.ok(result.errors.letterBody);
  assert.ok(result.errors.memories);
});

test('encodeSurpriseForUrl and decodeSurpriseFromUrl round-trip safely and strip data URIs', () => {
  const custom = {
    ...DEFAULT_SURPRISE,
    recipientName: 'Ananya',
    senderName: 'Rohan',
    targetYear: '2028',
    memories: [
      {
        id: 'm1',
        caption: 'Evening chai together',
        dateLabel: 'Oct 2026',
        artworkId: 'coffee-date' as const,
        imageUrl: 'data:image/png;base64,ABCDEFG',
      },
    ],
  };

  const encoded = encodeSurpriseForUrl(custom);
  const decoded = decodeSurpriseFromUrl(encoded);
  assert.ok(decoded);
  assert.equal(decoded.recipientName, 'Ananya');
  assert.equal(decoded.senderName, 'Rohan');
  assert.equal(decoded.targetYear, '2028');
  assert.equal(decoded.memories[0].caption, 'Evening chai together');
  assert.equal(decoded.memories[0].imageUrl, undefined);
});

test('decodeSurpriseFromUrl returns null for malformed input', () => {
  assert.equal(decodeSurpriseFromUrl('%%%invalid%%%'), null);
});

test('isValidImageSrc blocks javascript URLs and accepts https and data:image', () => {
  assert.equal(isValidImageSrc('javascript:alert(1)'), false);
  assert.equal(isValidImageSrc('https://example.com/photo.jpg'), true);
  assert.equal(isValidImageSrc('data:image/webp;base64,123'), true);
  assert.equal(isValidImageSrc('/assets/photo.png'), true);
});

test('generateHeartTargets produces symmetric finite heart silhouette points', () => {
  const pts = generateHeartTargets(200, 300, 250, 8, 2027);
  assert.equal(pts.length, 200);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  assert.ok(xs.every((x) => Number.isFinite(x)));
  assert.ok(ys.every((y) => Number.isFinite(y)));
  assert.ok(Math.max(...xs) > 380 && Math.min(...xs) < 220);
  assert.ok(Math.max(...ys) > 320 && Math.min(...ys) < 190);
});

test('createStarfield is deterministic for the same seed', () => {
  const a = createStarfield(20, 42);
  const b = createStarfield(20, 42);
  assert.deepEqual(a, b);
});

test('clampProgress and computePillOffsets bound values between 0 and 1', () => {
  assert.equal(clampProgress(-0.5), 0);
  assert.equal(clampProgress(1.8), 1);
  const start = computePillOffsets(0);
  const end = computePillOffsets(1);
  assert.ok(start.senderOffset > start.recipientOffset);
  assert.ok(end.senderOffset - end.recipientOffset < start.senderOffset - start.recipientOffset);
});

test('splitLetterParagraphs splits blank-line separated paragraphs cleanly', () => {
  const paras = splitLetterParagraphs('First paragraph.\n\nSecond paragraph.\n\n\nThird.');
  assert.deepEqual(paras, ['First paragraph.', 'Second paragraph.', 'Third.']);
});

test('isValidAudioSrc accepts uploaded paths and https URLs and rejects javascript URLs', () => {
  assert.equal(isValidAudioSrc('/uploads/0123456789abcdef01234567.mp3'), true);
  assert.equal(isValidAudioSrc('https://cdn.example.com/song.mp3'), true);
  assert.equal(isValidAudioSrc('javascript:alert(1)'), false);
  assert.equal(isValidAudioSrc(''), true);
});

test('getInkColorHex maps pen ink colors cleanly', () => {
  assert.equal(getInkColorHex('blue'), '#1d2f5e');
  assert.equal(getInkColorHex('burgundy'), '#5f1d35');
  assert.equal(getInkColorHex(undefined), '#1d2f5e');
});

test('sanitizeMemoriesForFirestore strips inline data URIs and caps list at 12', () => {
  const many = Array.from({ length: 15 }, (_, i) => ({
    id: `m-${i}`,
    caption: `Caption ${i}`,
    dateLabel: '2026',
    artworkId: 'sunset-walk' as const,
    imageUrl: i === 0 ? 'data:image/jpeg;base64,ABC' : '/uploads/aabbccddeeff001122334455.jpg',
  }));
  const cleaned = sanitizeMemoriesForFirestore(many);
  assert.equal(cleaned.length, 12);
  assert.equal('imageUrl' in cleaned[0], false);
  assert.equal(cleaned[1].imageUrl, '/uploads/aabbccddeeff001122334455.jpg');
});
