import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { SurpriseConfig } from './src/types/surprise.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'surprises.json');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const CONFIG_FILE = path.resolve(__dirname, 'firebase-applet-config.json');

const ADMIN_EMAILS = new Set([
  'nbgamer126@gmail.com',
  'hackifypro@gmail.com',
  'barelanilesh483@gmail.com',
]);

const ALLOWED_MEDIA_TYPES: Record<string, { ext: string; maxBytes: number; kind: 'image' | 'audio' }> = {
  'image/jpeg': { ext: '.jpg', maxBytes: 8 * 1024 * 1024, kind: 'image' },
  'image/jpg': { ext: '.jpg', maxBytes: 8 * 1024 * 1024, kind: 'image' },
  'image/png': { ext: '.png', maxBytes: 8 * 1024 * 1024, kind: 'image' },
  'image/webp': { ext: '.webp', maxBytes: 8 * 1024 * 1024, kind: 'image' },
  'image/gif': { ext: '.gif', maxBytes: 6 * 1024 * 1024, kind: 'image' },
  'audio/mpeg': { ext: '.mp3', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/mp3': { ext: '.mp3', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/wav': { ext: '.wav', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/x-wav': { ext: '.wav', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/ogg': { ext: '.ogg', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/mp4': { ext: '.m4a', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/x-m4a': { ext: '.m4a', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
  'audio/aac': { ext: '.m4a', maxBytes: 15 * 1024 * 1024, kind: 'audio' },
};

const SERVE_MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
};

function readFirebaseApiKey(): string | null {
  const fromEnv = (process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '').trim();
  if (fromEnv) return fromEnv;
  try {
    if (!fs.existsSync(CONFIG_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8')) as { apiKey?: string };
    return typeof raw.apiKey === 'string' && raw.apiKey ? raw.apiKey : null;
  } catch {
    return null;
  }
}

async function verifyAdminBearerToken(req: express.Request): Promise<{ uid: string; email: string } | null> {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const idToken = header.slice(7).trim();
  if (!idToken) return null;

  const apiKey = readFirebaseApiKey();
  if (!apiKey) return null;

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user?.localId || !user.email || user.emailVerified !== true) return null;
    if (!ADMIN_EMAILS.has(user.email.toLowerCase())) return null;
    return { uid: user.localId, email: user.email };
  } catch {
    return null;
  }
}

interface StoredEntry {
  id: string;
  config: SurpriseConfig;
  updatedAt: string;
}

function readStore(): Record<string, StoredEntry> {
  try {
    if (!fs.existsSync(DATA_FILE)) return {};
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Record<string, StoredEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(store: Record<string, StoredEntry>): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf-8');
}

function ensureUploadDir(): void {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function isValidConfig(value: unknown): value is SurpriseConfig {
  if (!value || typeof value !== 'object') return false;
  const c = value as Partial<SurpriseConfig>;
  if (typeof c.targetYear !== 'string' || !/^\d{4}$/.test(c.targetYear)) return false;
  if (typeof c.recipientName !== 'string' || c.recipientName.trim().length === 0) return false;
  if (typeof c.senderName !== 'string' || c.senderName.trim().length === 0) return false;
  if (typeof c.letterBody !== 'string' || c.letterBody.trim().length === 0) return false;
  if (!Array.isArray(c.memories) || c.memories.length === 0 || c.memories.length > 12) return false;
  return true;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '24mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, product: 'HackifyPro' });
  });

  // Safe static serving for admin-uploaded photos & songs
  app.get('/uploads/:filename', (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!/^[a-f0-9]{24}\.(jpg|png|webp|gif|mp3|wav|ogg|m4a)$/.test(rawName)) {
      res.status(400).json({ error: 'Invalid media filename.' });
      return;
    }
    ensureUploadDir();
    const resolved = path.resolve(UPLOAD_DIR, rawName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media file not found.' });
      return;
    }
    const ext = path.extname(rawName).toLowerCase();
    res.setHeader('Content-Type', SERVE_MIME_BY_EXT[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // Authenticated Admin media upload (photos & songs)
  app.post('/api/media', async (req, res) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(401).json({ error: 'Admin sign-in required to upload media.' });
      return;
    }

    const body = req.body as { mimeType?: unknown; dataBase64?: unknown };
    const mimeType = typeof body?.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : '';
    const dataBase64 = typeof body?.dataBase64 === 'string' ? body.dataBase64.trim() : '';

    const spec = ALLOWED_MEDIA_TYPES[mimeType];
    if (!spec || !dataBase64) {
      res.status(400).json({ error: 'Unsupported file type. Upload JPG, PNG, WebP, GIF, MP3, WAV, OGG, or M4A.' });
      return;
    }

    const cleanedBase64 = dataBase64.includes(',') ? dataBase64.split(',').pop() || '' : dataBase64;
    let buffer: Buffer;
    try {
      buffer = Buffer.from(cleanedBase64, 'base64');
    } catch {
      res.status(400).json({ error: 'Invalid file encoding.' });
      return;
    }

    if (buffer.length === 0 || buffer.length > spec.maxBytes) {
      const maxMb = Math.round(spec.maxBytes / (1024 * 1024));
      res.status(400).json({ error: `File must be smaller than ${maxMb} MB.` });
      return;
    }

    ensureUploadDir();
    const filename = `${crypto.randomBytes(12).toString('hex')}${spec.ext}`;
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid storage path.' });
      return;
    }

    fs.writeFileSync(resolved, buffer);
    res.status(201).json({
      url: `/uploads/${filename}`,
      kind: spec.kind,
      bytes: buffer.length,
    });
  });

  // Legacy read fallback for direct links if needed
  app.get('/api/surprises/:id', (req, res) => {
    const id = sanitizeId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid surprise id.' });
      return;
    }
    const store = readStore();
    const found = store[id];
    if (!found) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    res.json(found);
  });

  app.post('/api/surprises', async (req, res) => {
    const admin = await verifyAdminBearerToken(req);
    if (!admin) {
      res.status(401).json({ error: 'Admin sign-in required to modify surprises.' });
      return;
    }
    const body = req.body as { config?: unknown };
    if (!isValidConfig(body?.config)) {
      res.status(400).json({ error: 'Invalid surprise configuration.' });
      return;
    }
    const incoming = body.config;
    const id =
      typeof incoming.id === 'string' && sanitizeId(incoming.id)
        ? sanitizeId(incoming.id)
        : `srp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const store = readStore();
    store[id] = { id, config: { ...incoming, id }, updatedAt: new Date().toISOString() };
    writeStore(store);
    res.status(201).json({ id });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HackifyPro Surprise 2027 running on http://localhost:${PORT}`);
  });
}

void startServer();
