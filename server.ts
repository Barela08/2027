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
const MAX_STORED_ITEMS = 200;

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
  if (!Array.isArray(c.memories) || c.memories.length === 0 || c.memories.length > 15) return false;
  return true;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, product: 'HackifyPro' });
  });

  app.get('/api/surprises', (_req, res) => {
    const store = readStore();
    const list = Object.values(store)
      .map((entry) => ({
        id: entry.id,
        title: entry.config.title,
        recipientName: entry.config.recipientName,
        targetYear: entry.config.targetYear,
        memoryCount: entry.config.memories.length,
        updatedAt: entry.updatedAt,
      }))
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    res.json({ surprises: list });
  });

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

  app.post('/api/surprises', (req, res) => {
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
    const entry: StoredEntry = {
      id,
      config: { ...incoming, id },
      updatedAt: new Date().toISOString(),
    };
    store[id] = entry;

    // Prune oldest records if store exceeds cap
    const keys = Object.keys(store);
    if (keys.length > MAX_STORED_ITEMS) {
      keys
        .sort((a, b) => Date.parse(store[a].updatedAt) - Date.parse(store[b].updatedAt))
        .slice(0, keys.length - MAX_STORED_ITEMS)
        .forEach((oldKey) => {
          delete store[oldKey];
        });
    }

    writeStore(store);
    res.status(201).json({ id, updatedAt: entry.updatedAt });
  });

  app.delete('/api/surprises/:id', (req, res) => {
    const id = sanitizeId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'Invalid surprise id.' });
      return;
    }
    const store = readStore();
    if (!store[id]) {
      res.status(404).json({ error: 'Surprise not found.' });
      return;
    }
    delete store[id];
    writeStore(store);
    res.json({ deleted: true, id });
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
