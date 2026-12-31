import { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  CopyPlus,
  Download,
  ExternalLink,
  Feather,
  Heart,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Music,
  Pause,
  Play,
  Plus,
  QrCode,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import QRCode from 'qrcode';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  BOOTSTRAP_ADMIN_EMAILS,
  auth,
  googleProvider,
  storage,
} from '../lib/firebase';
import {
  deleteSurpriseFromFirestore,
  ensureAdminRecord,
  listAdminSurprises,
  loadActiveSurpriseId,
  saveSurpriseToFirestore,
  setActiveSurpriseInFirestore,
} from '../lib/firestoreSurprises';
import type {
  LetterInkColor,
  MemoryItem,
  SavedSurpriseRecord,
  SceneArtworkId,
  SurpriseConfig,
} from '../types/surprise';
import { renderQrCardDataUrl } from '../utils/qrCardCanvas';
import {
  ARTWORK_OPTIONS,
  DEFAULT_SURPRISE,
  INK_COLOR_OPTIONS,
  createSurpriseId,
  formatShortDate,
  getInkColorHex,
  splitLetterParagraphs,
  validateSurpriseConfig,
} from '../utils/surpriseLogic';
import { MemoryArtwork } from './MemoryArtwork';

interface AdminPanelProps {
  onBackToUser: (surpriseId?: string) => void;
}

type AdminTab = 'surprises' | 'story' | 'photos' | 'letter' | 'song' | 'qr';

async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

async function uploadToCloudinary(file: File, cloudName: string, uploadPreset: string): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  form.append('upload_preset', uploadPreset);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`, {
    method: 'POST',
    body: form,
  });
  const payload = (await response.json().catch(() => ({}))) as {
    secure_url?: string;
    error?: { message?: string };
  };
  if (!response.ok || !payload.secure_url) {
    throw new Error(payload.error?.message || 'Cloudinary upload failed. Check cloud name & unsigned preset.');
  }
  return payload.secure_url;
}

function getSafeExtension(file: File, expectedKind: 'image' | 'audio'): string {
  const fromName = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (fromName && fromName.length <= 5) return `.${fromName}`;
  if (expectedKind === 'audio') return '.mp3';
  if (file.type === 'image/png') return '.png';
  if (file.type === 'image/webp') return '.webp';
  if (file.type === 'image/gif') return '.gif';
  return '.jpg';
}

async function uploadMediaFile(
  file: File,
  expectedKind: 'image' | 'audio',
  surpriseId: string
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in as Admin before uploading.');

  const maxBytes = expectedKind === 'audio' ? 15 * 1024 * 1024 : 8 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`File must be smaller than ${expectedKind === 'audio' ? '15 MB' : '8 MB'}.`);
  }

  // 1) Optional free Cloudinary unsigned upload (works on Vercel with Firebase Spark $0 plan)
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME?.trim();
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET?.trim();
  if (cloudName && uploadPreset) {
    return await uploadToCloudinary(file, cloudName, uploadPreset);
  }

  // 2) Try Express backend /api/media (active in AI Studio dev/server runtime)
  try {
    const token = await user.getIdToken();
    const dataBase64 = await fileToBase64(file);
    const response = await fetch('/api/media', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mimeType: file.type || (expectedKind === 'audio' ? 'audio/mpeg' : 'image/jpeg'),
        dataBase64,
      }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (response.ok && contentType.includes('application/json')) {
      const payload = (await response.json()) as { url?: string };
      if (payload.url) return payload.url;
    } else if (response.status === 400 || response.status === 401) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error || 'Upload rejected by server.');
    }
    // 404 / 405 / HTML fallback means static hosting (e.g. Vercel) — fall through to Firebase Storage
  } catch (err) {
    if (err instanceof Error && (err.message.includes('rejected') || err.message.includes('Sign-in') || err.message.includes('smaller than') || err.message.includes('Unsupported'))) {
      throw err;
    }
  }

  // 3) Fallback to Firebase Storage (for Vercel / static hosting when Storage is enabled)
  try {
    const safeId = sanitizeSlugInput(surpriseId || 'surprise') || 'surprise';
    const ext = getSafeExtension(file, expectedKind);
    const path = `surprises/${safeId}/${expectedKind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${ext}`;
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, file, {
      contentType: file.type || (expectedKind === 'audio' ? 'audio/mpeg' : 'image/jpeg'),
    });
    return await getDownloadURL(storageRef);
  } catch (storageErr) {
    const code = (storageErr as { code?: string })?.code || '';
    if (code === 'storage/unauthorized') {
      throw new Error(
        'Firebase Storage permission denied. Update Storage Rules in Firebase Console, or add free Cloudinary env vars in Vercel, or paste a direct https:// URL.'
      );
    }
    throw new Error(
      'File upload backend is not active on Vercel yet. Enable Firebase Storage, OR add free VITE_CLOUDINARY_CLOUD_NAME + VITE_CLOUDINARY_UPLOAD_PRESET in Vercel, OR paste a direct https:// URL above.'
    );
  }
}

function sanitizeSlugInput(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+/, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 64);
}

function buildUniqueSlug(name: string, year: string, takenIds: string[]): string {
  const taken = new Set(takenIds.map((id) => id.toLowerCase()));
  const namePart = sanitizeSlugInput(name || 'surprise').replace(/-+$/, '').slice(0, 40) || 'surprise';
  const yearPart = /^\d{4}$/.test(year) ? year : '2027';
  const base = `${namePart}-${yearPart}`.slice(0, 58);
  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`.slice(0, 64);
}

export function AdminPanel({ onBackToUser }: AdminPanelProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);

  // Login form state (no hardcoded passwords!)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Admin workspace state
  const [tab, setTab] = useState<AdminTab>('surprises');
  const [records, setRecords] = useState<SavedSurpriseRecord[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editingOriginId, setEditingOriginId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SurpriseConfig>({
    ...DEFAULT_SURPRISE,
    id: DEFAULT_SURPRISE.id,
  });
  const [loadingList, setLoadingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhotoId, setUploadingPhotoId] = useState<string | null>(null);
  const [uploadingSong, setUploadingSong] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Audio preview player inside Admin
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [songPlaying, setSongPlaying] = useState(false);

  // QR card preview state
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedRecordId, setCopiedRecordId] = useState<string | null>(null);
  const [exportingQr, setExportingQr] = useState(false);
  const [exportingRecordId, setExportingRecordId] = useState<string | null>(null);

  const shareUrl = `${window.location.origin}/?s=${encodeURIComponent(draft.id)}`;
  const isDraftSaved = useMemo(() => records.some((r) => r.id === draft.id), [records, draft.id]);
  const slugConflict = useMemo(
    () => Boolean(draft.id) && draft.id !== editingOriginId && records.some((r) => r.id === draft.id),
    [draft.id, editingOriginId, records]
  );
  const validation = useMemo(() => validateSurpriseConfig(draft), [draft]);

  const showToast = (kind: 'ok' | 'err', text: string) => {
    setBanner({ kind, text });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, kind === 'err' ? 8500 : 3600);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setIsAdmin(false);
        setCheckingAdmin(false);
        return;
      }

      setCheckingAdmin(true);
      setAuthError('');
      const emailLower = (nextUser.email || '').toLowerCase();
      const isBootstrapEmail = BOOTSTRAP_ADMIN_EMAILS.includes(
        emailLower as (typeof BOOTSTRAP_ADMIN_EMAILS)[number]
      );
      try {
        const ok = await ensureAdminRecord();
        setIsAdmin(ok);
        if (ok) {
          await refreshAdminData(nextUser.uid);
        } else if (isBootstrapEmail && !nextUser.emailVerified) {
          setAuthError(
            'Your email is not verified yet (emailVerified = false). Sign in with "Continue with Google" or verify your email first.'
          );
        }
      } catch (err) {
        console.error(err);
        setIsAdmin(false);
        let detail = err instanceof Error ? err.message : String(err);
        try {
          const parsed = JSON.parse(detail) as { error?: string; path?: string };
          if (parsed?.error) detail = parsed.error;
        } catch {
          // Use raw message
        }
        const projectId = auth.app.options.projectId || 'your Firebase project';
        if (detail.toLowerCase().includes('permission')) {
          setAuthError(
            `Firestore permission denied in project "${projectId}". Publish firestore.rules in Firebase Console → Firestore Database → Rules (and ensure your email is verified), then try again.`
          );
        } else if (detail.toLowerCase().includes('offline') || detail.toLowerCase().includes('not found')) {
          setAuthError(
            `Could not reach Firestore database in project "${projectId}". Make sure Firestore Database is created (Native/Standard mode).`
          );
        } else {
          setAuthError(`Admin check failed: ${detail}`);
        }
      } finally {
        setCheckingAdmin(false);
      }
    });
    return unsub;
  }, []);

  const refreshAdminData = async (_uid?: string) => {
    setLoadingList(true);
    try {
      const [list, currentActive] = await Promise.all([
        listAdminSurprises(),
        loadActiveSurpriseId(),
      ]);
      setRecords(list);
      setActiveId(currentActive);
      if (list.length > 0) {
        const target = list.find((r) => r.id === currentActive) || list[0];
        setDraft(target.config);
        setEditingOriginId(target.id);
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to load surprises from Firestore.');
    } finally {
      setLoadingList(false);
    }
  };

  // Generate burgundy QR preview whenever draft id/captions change
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 520,
      margin: 1,
      errorCorrectionLevel: 'H',
      color: { dark: '#75192f', light: '#fdf8f5' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAdmin, shareUrl]);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
    };
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Email/Password sign-in is not enabled in the connected Firebase project yet. Use Continue with Google above, or enable Email/Password under Authentication → Sign-in method.'
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') {
        setAuthError('Invalid email or password. Make sure the admin account exists in the connected Firebase project.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(`Add "${window.location.hostname}" to Firebase Authentication → Settings → Authorized domains.`);
      } else {
        setAuthError(`Sign-in failed (${code || 'unknown'}). Please check your credentials and try again.`);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Domain "${window.location.hostname}" is not authorized in Firebase project "${auth.app.options.projectId}". Add it under Authentication → Settings → Authorized domains, or connect your own Firebase project.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Sign-in popup was blocked by your browser. Allow popups for this site and click Continue with Google again.');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Google sign-in popup was closed before completing login. Please try again.');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('Google Sign-In is not enabled in the connected Firebase project.');
      } else {
        setAuthError(`Google sign-in failed (${code || 'unknown'}). Please try again.`);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setRecords([]);
    setIsAdmin(false);
    setAuthError('');
  };

  const updateField = <K extends keyof SurpriseConfig>(key: K, value: SurpriseConfig[K]) => {
    setDraft((prev) => ({
      ...prev,
      [key]: value,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSave = async (makeActive = false) => {
    const cleanId = sanitizeSlugInput(draft.id).replace(/-+$/, '');
    if (!cleanId) {
      showToast('err', 'Enter a valid unique QR link ID (letters, numbers, hyphens).');
      return;
    }
    if (!validation.valid) {
      showToast('err', 'Please fix validation errors before saving.');
      return;
    }
    const payload = cleanId === draft.id ? draft : { ...draft, id: cleanId };
    setSaving(true);
    try {
      await saveSurpriseToFirestore(payload);
      if (makeActive || !activeId) {
        await setActiveSurpriseInFirestore(payload.id);
        setActiveId(payload.id);
      }
      const list = await listAdminSurprises();
      setRecords(list);
      setDraft(payload);
      setEditingOriginId(payload.id);
      showToast(
        'ok',
        makeActive
          ? `Saved "${payload.title}" & set as live homepage!`
          : `Saved! Unique QR link ready: /?s=${payload.id}`
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishDefault = async (id: string) => {
    setSaving(true);
    try {
      await setActiveSurpriseInFirestore(id);
      setActiveId(id);
      showToast('ok', 'Set as the live default surprise for users.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Could not set active surprise.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNew = () => {
    const freshId = buildUniqueSlug(`person-${records.length + 1}`, DEFAULT_SURPRISE.targetYear, records.map((r) => r.id));
    const fresh: SurpriseConfig = {
      ...DEFAULT_SURPRISE,
      id: freshId,
      title: `Surprise for Person ${records.length + 1}`,
      recipientName: '',
      updatedAt: new Date().toISOString(),
    };
    setDraft(fresh);
    setEditingOriginId(null);
    setTab('story');
    showToast('ok', 'New person draft started! Enter name, customize QR slug, then click Save.');
  };

  const handleDuplicate = (record: SavedSurpriseRecord) => {
    const copyId = buildUniqueSlug(
      `${record.config.recipientName}-copy`,
      record.config.targetYear,
      records.map((r) => r.id)
    );
    const copy: SurpriseConfig = {
      ...record.config,
      id: copyId,
      title: `${record.title} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    setDraft(copy);
    setEditingOriginId(null);
    setTab('story');
    showToast('ok', 'Duplicated with a new unique QR link — edit details & click Save.');
  };

  const handleAutoSlug = () => {
    const taken = records.filter((r) => r.id !== editingOriginId).map((r) => r.id);
    const nextId = buildUniqueSlug(draft.recipientName || draft.title, draft.targetYear, taken);
    updateField('id', nextId);
    showToast('ok', `Unique QR link ID updated to "${nextId}".`);
  };

  const handleDelete = async (id: string) => {
    if (activeId === id) {
      showToast('err', 'Publish another surprise as active before deleting this one.');
      return;
    }
    try {
      await deleteSurpriseFromFirestore(id);
      setRecords((prev) => prev.filter((r) => r.id !== id));
      if (draft.id === id) {
        const next = records.find((r) => r.id !== id);
        if (next) setDraft(next.config);
      }
      showToast('ok', 'Deleted from Firebase.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handlePhotoUpload = async (memoryId: string, file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('err', 'Please select a JPG, PNG, WebP, or GIF image.');
      return;
    }
    setUploadingPhotoId(memoryId);
    try {
      const url = await uploadMediaFile(file, 'image', draft.id);
      updateField(
        'memories',
        draft.memories.map((m) => (m.id === memoryId ? { ...m, imageUrl: url } : m))
      );
      showToast('ok', 'Photo uploaded! Remember to click Save.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhotoId(null);
    }
  };

  const handleSongUpload = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      showToast('err', 'Please select an MP3, WAV, M4A, or OGG audio file.');
      return;
    }
    setUploadingSong(true);
    try {
      const url = await uploadMediaFile(file, 'audio', draft.id);
      setDraft((prev) => ({
        ...prev,
        songUrl: url,
        songTitle: file.name.replace(/\.[^/.]+$/, '').slice(0, 100),
        updatedAt: new Date().toISOString(),
      }));
      showToast('ok', 'Song uploaded! Click Save to activate it for users.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Song upload failed.');
    } finally {
      setUploadingSong(false);
    }
  };

  const handleAddMemory = () => {
    if (draft.memories.length >= 12) {
      showToast('err', 'Maximum 12 Polaroid memories per surprise.');
      return;
    }
    const nextArt: SceneArtworkId =
      ARTWORK_OPTIONS[draft.memories.length % ARTWORK_OPTIONS.length].id;
    const item: MemoryItem = {
      id: createSurpriseId('mem'),
      caption: 'A favorite memory together',
      dateLabel: draft.targetYear,
      artworkId: nextArt,
    };
    updateField('memories', [...draft.memories, item]);
  };

  const handleMoveMemory = (index: number, delta: -1 | 1) => {
    const next = index + delta;
    if (next < 0 || next >= draft.memories.length) return;
    const copy = [...draft.memories];
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    updateField('memories', copy);
  };

  const handleDownloadQr = async () => {
    setExportingQr(true);
    try {
      const dataUrl = await renderQrCardDataUrl({
        url: shareUrl,
        topText: draft.qrCardTopText || 'a little surprise',
        bottomText: draft.qrCardBottomText || 'scan to open it',
        brandText: 'A product of HackifyPro',
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      const slug = draft.recipientName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'surprise';
      a.download = `hackifypro-qr-${slug}-${draft.targetYear}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      showToast('err', 'Could not export QR card PNG.');
    } finally {
      setExportingQr(false);
    }
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast('err', 'Copy failed — copy the link manually.');
    }
  };

  const copyRecordLink = async (id: string) => {
    const url = `${window.location.origin}/?s=${encodeURIComponent(id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRecordId(id);
      window.setTimeout(() => setCopiedRecordId((prev) => (prev === id ? null : prev)), 2000);
      showToast('ok', `Copied unique link for ${id}`);
    } catch {
      showToast('err', 'Copy failed — open QR Code tab to copy manually.');
    }
  };

  const downloadRecordQr = async (rec: SavedSurpriseRecord) => {
    setExportingRecordId(rec.id);
    try {
      const url = `${window.location.origin}/?s=${encodeURIComponent(rec.id)}`;
      const dataUrl = await renderQrCardDataUrl({
        url,
        topText: rec.config.qrCardTopText || 'a little surprise',
        bottomText: rec.config.qrCardBottomText || 'scan to open it',
        brandText: 'A product of HackifyPro',
      });
      const a = document.createElement('a');
      a.href = dataUrl;
      const slug = sanitizeSlugInput(rec.id) || 'surprise';
      a.download = `hackifypro-qr-${slug}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      showToast('err', 'Could not export QR card PNG.');
    } finally {
      setExportingRecordId(null);
    }
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.config.recipientName.toLowerCase().includes(q) ||
        r.config.targetYear.includes(q)
    );
  }, [records, searchQuery]);

  // Loading auth state
  if (!authReady || checkingAdmin) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#140923] text-[#f8d77a]">
        <Loader2 className="h-7 w-7 animate-spin" />
        <p className="mt-3 text-sm text-[#cbbde0]">Checking HackifyPro admin access...</p>
      </div>
    );
  }

  // Protected Admin Login Screen
  if (!user || !isAdmin) {
    return (
      <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-x-hidden bg-[#140923] px-3.5 py-8 text-[#f5ecd9] sm:px-4 sm:py-10">
        <div className="w-full max-w-[440px] rounded-3xl border border-[#422768] bg-[#1e0f34] p-5 shadow-2xl shadow-black/60 sm:p-9">
          <button
            type="button"
            onClick={() => onBackToUser()}
            className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#bdaad6] transition hover:text-[#f8d77a]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to surprise view</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7a1c31] text-[#fce0e6]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-script text-2xl leading-none text-[#f8d77a]">
                HackifyPro Admin
              </h1>
              <p className="mt-1 text-xs text-[#b5a4cf]">Sign in to manage surprises, songs, photos & QR cards</p>
            </div>
          </div>

          {user && !isAdmin && (
            <div className="mt-5 rounded-xl border border-[#8e3b56] bg-[#3b152a] p-3.5 text-xs text-[#f8d2d9]">
              {BOOTSTRAP_ADMIN_EMAILS.includes(
                (user.email || '').toLowerCase() as (typeof BOOTSTRAP_ADMIN_EMAILS)[number]
              ) ? (
                <>
                  Signed in as <strong>{user.email}</strong>
                  {user.emailVerified ? '' : ' (email not verified)'}. Could not complete Firestore admin verification.
                </>
              ) : (
                <>
                  Signed in as <strong>{user.email}</strong>, which is not authorized as a HackifyPro Admin.
                </>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 block font-semibold text-[#f8d77a] underline"
              >
                Sign out and switch account
              </button>
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={authBusy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#f8d77a] px-6 text-sm font-semibold text-[#1a0d2d] transition hover:bg-[#fce6a6] disabled:opacity-60"
            >
              {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>Continue with Google</span>
            </button>

            {authError && (
              <p
                role="alert"
                className="rounded-xl border border-[#8e3b56] bg-[#3b152a]/80 px-3.5 py-2.5 text-xs leading-relaxed text-[#f8c6d4]"
              >
                {authError}
              </p>
            )}
          </div>

          <div className="my-5 flex items-center gap-3 text-[11px] text-[#8d79aa]">
            <span className="h-px flex-1 bg-[#382159]" />
            <span>or sign in with email</span>
            <span className="h-px flex-1 bg-[#382159]" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Admin Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your admin email"
                className="w-full rounded-xl border border-[#452a6b] bg-[#140923] px-3.5 py-2.5 text-sm text-[#faf2e2] placeholder:text-[#7a6496] focus:border-[#f8d77a] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Password</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your Firebase password"
                className="w-full rounded-xl border border-[#452a6b] bg-[#140923] px-3.5 py-2.5 text-sm text-[#faf2e2] placeholder:text-[#7a6496] focus:border-[#f8d77a] focus:outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={authBusy}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full border border-[#54377c] bg-[#24133d] px-6 text-sm font-medium text-[#faf2e2] transition hover:border-[#f8d77a] hover:text-[#f8d77a] disabled:opacity-60"
            >
              {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>Sign in with Email</span>
            </button>
          </form>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-[#9582b2]">
            Authorized admin emails: {BOOTSTRAP_ADMIN_EMAILS.join(', ')}
            <br />
            A product of HackifyPro
          </p>
        </div>
      </div>
    );
  }

  const inkHex = getInkColorHex(draft.letterInkColor);
  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutGrid }> = [
    { id: 'surprises', label: 'Surprises', icon: LayoutGrid },
    { id: 'story', label: 'Story & Names', icon: Heart },
    { id: 'photos', label: 'Photos', icon: ImagePlus },
    { id: 'letter', label: 'Pen Letter', icon: Feather },
    { id: 'song', label: 'Song Upload', icon: Music },
    { id: 'qr', label: 'QR Card', icon: QrCode },
  ];

  return (
    <div className="min-h-[100dvh] w-full overflow-x-hidden bg-[#130820] text-[#f5ecd9]">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#341f54] bg-[#190c2b]/95 px-3.5 py-3 backdrop-blur-md sm:gap-4 sm:px-5 sm:py-3.5">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => onBackToUser(draft.id)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#4a2e72] px-2.5 text-xs font-medium text-[#e7daf5] transition hover:border-[#f8d77a] hover:text-[#f8d77a] sm:px-3"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>View<span className="hidden sm:inline"> as User</span></span>
          </button>
          <span className="truncate font-script text-lg text-[#f8d77a] sm:text-xl">HackifyPro Admin</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <span className="hidden text-xs text-[#b5a4cf] md:inline">{user.email}</span>
          <button
            type="button"
            onClick={() => void handleSave(false)}
            disabled={saving}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#f8d77a] px-3 text-xs font-semibold text-[#1a0d2d] transition hover:bg-[#fce6a6] disabled:opacity-60 sm:px-4"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>Save<span className="hidden sm:inline"> to Firebase</span></span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave(true)}
            disabled={saving}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#7a1c31] px-3 text-xs font-semibold text-[#fce0e6] transition hover:bg-[#91243c] disabled:opacity-60 sm:px-4"
          >
            <span>Publish<span className="hidden sm:inline"> Live</span></span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#4a2e72] text-[#d8cae8] transition hover:border-[#f38ba8] hover:text-[#f38ba8]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Status Banner */}
      {banner && (
        <div
          role="status"
          className={`border-b px-6 py-2.5 text-center text-xs font-medium ${
            banner.kind === 'ok'
              ? 'border-[#5c4382] bg-[#2a1746] text-[#fce8a8]'
              : 'border-[#8f3853] bg-[#3d1428] text-[#f9c2d1]'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Main Responsive Admin Shell */}
      <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[230px_1fr] lg:px-6">
        {/* Sidebar Navigation */}
        <nav aria-label="Admin sections" className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-4 text-sm font-medium transition ${
                  active
                    ? 'bg-[#2b1749] text-[#f8d77a] ring-1 ring-[#f8d77a]/35'
                    : 'text-[#cbbde0] hover:bg-[#1f0f36] hover:text-[#faf2e2]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <div className="mt-auto hidden pt-6 text-[11px] text-[#8d79aa] lg:block">
            Editing: <strong className="text-[#e7daf5]">{draft.title}</strong>
            <br />
            <span className="mt-1 inline-block">A product of HackifyPro</span>
          </div>
        </nav>

        {/* Active Panel Content */}
        <main className="min-w-0 rounded-3xl border border-[#3a225c] bg-[#1a0d2d] p-5 sm:p-7">
          {tab === 'surprises' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-script text-2xl text-[#f8d77a]">
                    Separate Surprises & QR Links ({records.length})
                  </h2>
                  <p className="mt-1 text-xs text-[#b5a4cf]">
                    Har ek insaan ke liye alag surprise banayein — har card ka apna unique QR code aur URL link hota hai.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCreateNew}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#f8d77a] px-5 text-xs font-semibold text-[#1a0d2d] transition hover:bg-[#fce6a6]"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Person</span>
                </button>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5">
                <Search className="h-4 w-4 text-[#9d8ab8]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by title, name, slug, or year..."
                  className="w-full bg-transparent text-sm text-[#faf2e2] placeholder:text-[#7e6a9b] focus:outline-none"
                />
              </div>

              {loadingList ? (
                <div className="flex items-center justify-center py-12 text-[#f8d77a]">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : filteredRecords.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#4d3273] py-12 text-center">
                  <p className="text-sm font-medium text-[#e7daf5]">No surprises saved in Firebase yet</p>
                  <p className="mt-1 text-xs text-[#a594bf]">
                    Click &ldquo;New Person&rdquo; or &ldquo;Publish Live&rdquo; to create your first personalized surprise and QR link.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  {filteredRecords.map((rec) => {
                    const isLive = rec.id === activeId;
                    const isSelected = rec.id === draft.id;
                    const recUrl = `${window.location.origin}/?s=${encodeURIComponent(rec.id)}`;
                    return (
                      <div
                        key={rec.id}
                        className={`rounded-2xl border p-4 transition ${
                          isSelected
                            ? 'border-[#f8d77a]/70 bg-[#261442]'
                            : 'border-[#3d2461] bg-[#201038]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-semibold text-[#faf2e2]">
                              {rec.title}
                            </h3>
                            <p className="mt-1 text-xs text-[#a998c2]">
                              For {rec.config.recipientName} · {rec.config.targetYear} ·{' '}
                              {rec.config.memories.length} photos ·{' '}
                              {rec.config.songUrl ? 'Custom song' : 'Music box'} ·{' '}
                              {formatShortDate(rec.updatedAt)}
                            </p>
                          </div>
                          {isLive && (
                            <span className="shrink-0 text-[11px] font-semibold text-[#f8d77a]">
                              Default Live
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-[#3a225c] bg-[#130820] px-2.5 py-1.5">
                          <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-[#e7daf5]">
                            {recUrl}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyRecordLink(rec.id)}
                            title="Copy unique link"
                            aria-label={`Copy link for ${rec.title}`}
                            className="inline-flex h-6 shrink-0 items-center gap-1 rounded px-1.5 text-[11px] font-medium text-[#f8d77a] hover:bg-[#2a1746]"
                          >
                            {copiedRecordId === rec.id ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDraft(rec.config);
                              setEditingOriginId(rec.id);
                              setTab('story');
                            }}
                            className="min-h-[34px] rounded-lg bg-[#f8d77a] px-3.5 text-xs font-semibold text-[#1a0d2d]"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDraft(rec.config);
                              setEditingOriginId(rec.id);
                              setTab('qr');
                            }}
                            className="min-h-[34px] rounded-lg border border-[#5a3b82] px-3 text-xs text-[#faf2e2] hover:border-[#f8d77a]"
                          >
                            QR Card
                          </button>
                          <button
                            type="button"
                            onClick={() => void downloadRecordQr(rec)}
                            disabled={exportingRecordId === rec.id}
                            aria-label={`Download QR for ${rec.title}`}
                            title="Download PNG QR card"
                            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#4a2e72] text-[#fce8a8] hover:border-[#f8d77a] disabled:opacity-50"
                          >
                            {exportingRecordId === rec.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onBackToUser(rec.id)}
                            aria-label={`Open ${rec.title}`}
                            title="Open this person's surprise link"
                            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#4a2e72] text-[#d8cae8] hover:border-[#f8d77a]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </button>
                          {!isLive && (
                            <button
                              type="button"
                              onClick={() => void handlePublishDefault(rec.id)}
                              className="min-h-[34px] rounded-lg border border-[#5a3b82] px-2.5 text-xs text-[#fce8a8] hover:border-[#f8d77a]"
                            >
                              Set Live
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDuplicate(rec)}
                            aria-label={`Duplicate ${rec.title}`}
                            title="Duplicate for another person"
                            className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#4a2e72] text-[#d8cae8] hover:border-[#f8d77a]"
                          >
                            <CopyPlus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(rec.id)}
                            aria-label={`Delete ${rec.title}`}
                            className="ml-auto flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#4a2e72] text-[#f38ba8] hover:border-[#f38ba8]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'story' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-script text-2xl text-[#f8d77a]">Story & Names</h2>
                <p className="mt-1 text-xs text-[#b5a4cf]">
                  Customize what appears on the road journey, 2027 archway, fireworks, and finale.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Admin title</span>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    placeholder="e.g. Surprise for Priya"
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#d8cae8]">
                      Unique QR Link ID (har ek ke liye alag)
                    </span>
                    <button
                      type="button"
                      onClick={handleAutoSlug}
                      className="text-[11px] font-semibold text-[#f8d77a] hover:underline"
                    >
                      Auto from Name
                    </button>
                  </div>
                  <div className="flex items-center overflow-hidden rounded-xl border border-[#452a6b] bg-[#130820] focus-within:border-[#f8d77a]">
                    <span className="shrink-0 border-r border-[#341f54] bg-[#1c0e31] px-3 py-2.5 font-mono text-xs text-[#a998c2]">
                      /?s=
                    </span>
                    <input
                      type="text"
                      value={draft.id}
                      onChange={(e) => updateField('id', sanitizeSlugInput(e.target.value))}
                      placeholder="e.g. priya-2027"
                      className="w-full bg-transparent px-3 py-2.5 font-mono text-sm text-[#faf2e2] focus:outline-none"
                    />
                  </div>
                  {slugConflict ? (
                    <p className="mt-1 text-xs text-[#f59cb4]">
                      Warning: &ldquo;{draft.id}&rdquo; already exists. Saving will overwrite that person&rsquo;s surprise — click &ldquo;Auto from Name&rdquo; for a new unique link.
                    </p>
                  ) : (
                    <p className="mt-1 truncate font-mono text-[11px] text-[#9e8db8]">
                      Link: {shareUrl}
                    </p>
                  )}
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Target Year</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={draft.targetYear}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                      updateField('targetYear', val);
                      if (val.length === 4) updateField('welcomeBadge', `WELCOME ${val}`);
                    }}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] tabular-nums focus:border-[#f8d77a] focus:outline-none"
                  />
                  {validation.errors.targetYear && (
                    <span className="mt-1 block text-xs text-[#f59cb4]">{validation.errors.targetYear}</span>
                  )}
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Welcome badge</span>
                  <input
                    type="text"
                    value={draft.welcomeBadge}
                    onChange={(e) => updateField('welcomeBadge', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Your road label</span>
                  <input
                    type="text"
                    maxLength={12}
                    value={draft.senderPill}
                    onChange={(e) => updateField('senderPill', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Partner road label</span>
                  <input
                    type="text"
                    maxLength={12}
                    value={draft.recipientPill}
                    onChange={(e) => updateField('recipientPill', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Recipient name</span>
                  <input
                    type="text"
                    value={draft.recipientName}
                    onChange={(e) => updateField('recipientName', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Your name (letter sign-off)</span>
                  <input
                    type="text"
                    value={draft.senderName}
                    onChange={(e) => updateField('senderName', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Road headline</span>
                  <input
                    type="text"
                    value={draft.roadHeadline}
                    onChange={(e) => updateField('roadHeadline', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Fireworks headline</span>
                  <input
                    type="text"
                    value={draft.welcomeHeadline}
                    onChange={(e) => updateField('welcomeHeadline', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === 'photos' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-script text-2xl text-[#f8d77a]">Upload Photos (Polaroids)</h2>
                  <p className="mt-1 text-xs text-[#b5a4cf]">
                    Upload any JPG, PNG, WebP, or GIF image (up to 8 MB each) for the swipeable memory cards.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddMemory}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#f8d77a] px-4 text-xs font-semibold text-[#1a0d2d]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Photo Card</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Gallery heading</span>
                  <input
                    type="text"
                    value={draft.memoriesHeadline}
                    onChange={(e) => updateField('memoriesHeadline', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Gallery subtitle</span>
                  <input
                    type="text"
                    value={draft.memoriesSubtitle}
                    onChange={(e) => updateField('memoriesSubtitle', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {draft.memories.map((mem, idx) => (
                  <div
                    key={mem.id}
                    className="rounded-2xl border border-[#3e2561] bg-[#211138] p-4"
                  >
                    <div className="flex gap-3.5">
                      <div className="h-28 w-24 shrink-0 overflow-hidden rounded-lg bg-[#faf2e2] p-1">
                        <div className="h-full w-full overflow-hidden rounded-sm">
                          <MemoryArtwork
                            artworkId={mem.artworkId}
                            imageUrl={mem.imageUrl}
                            alt={mem.caption}
                          />
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <input
                          type="text"
                          value={mem.caption}
                          onChange={(e) =>
                            updateField(
                              'memories',
                              draft.memories.map((m) =>
                                m.id === mem.id ? { ...m, caption: e.target.value } : m
                              )
                            )
                          }
                          placeholder="Caption"
                          className="w-full rounded-lg border border-[#452a6b] bg-[#130820] px-2.5 py-1.5 text-xs text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={mem.dateLabel}
                          onChange={(e) =>
                            updateField(
                              'memories',
                              draft.memories.map((m) =>
                                m.id === mem.id ? { ...m, dateLabel: e.target.value } : m
                              )
                            )
                          }
                          placeholder="Date (e.g. June 2026)"
                          className="w-full rounded-lg border border-[#452a6b] bg-[#130820] px-2.5 py-1.5 text-xs text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                        />
                        <select
                          value={mem.artworkId}
                          onChange={(e) =>
                            updateField(
                              'memories',
                              draft.memories.map((m) =>
                                m.id === mem.id
                                  ? { ...m, artworkId: e.target.value as SceneArtworkId }
                                  : m
                              )
                            )
                          }
                          className="w-full rounded-lg border border-[#452a6b] bg-[#130820] px-2 py-1.5 text-xs text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                        >
                          {ARTWORK_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={mem.imageUrl || ''}
                          onChange={(e) =>
                            updateField(
                              'memories',
                              draft.memories.map((m) =>
                                m.id === mem.id
                                  ? { ...m, imageUrl: e.target.value.trim() || undefined }
                                  : m
                              )
                            )
                          }
                          placeholder="Or paste direct photo URL (https://...)"
                          className="w-full rounded-lg border border-[#452a6b] bg-[#130820] px-2.5 py-1.5 text-[11px] text-[#faf2e2] placeholder:text-[#7a6496] focus:border-[#f8d77a] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#341f54] pt-3">
                      <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg bg-[#7a1c31] px-3 text-xs font-medium text-[#fce0e6] transition hover:bg-[#91243c]">
                        {uploadingPhotoId === mem.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>{mem.imageUrl ? 'Replace photo' : 'Upload photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            void handlePhotoUpload(mem.id, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>

                      <div className="flex items-center gap-1">
                        {mem.imageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'memories',
                                draft.memories.map((m) =>
                                  m.id === mem.id ? { ...m, imageUrl: undefined } : m
                                )
                              )
                            }
                            className="mr-1 text-xs text-[#cbbde0] hover:text-[#f59cb4]"
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveMemory(idx, -1)}
                          aria-label={`Move photo ${idx + 1} up`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#452a6b] text-[#d8cae8] disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.memories.length - 1}
                          onClick={() => handleMoveMemory(idx, 1)}
                          aria-label={`Move photo ${idx + 1} down`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#452a6b] text-[#d8cae8] disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={draft.memories.length <= 1}
                          onClick={() =>
                            updateField(
                              'memories',
                              draft.memories.filter((m) => m.id !== mem.id)
                            )
                          }
                          aria-label={`Delete photo ${idx + 1}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#452a6b] text-[#f38ba8] disabled:opacity-35"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'letter' && (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <h2 className="font-script text-2xl text-[#f8d77a]">Pen-Written Letter</h2>
                  <p className="mt-1 text-xs text-[#b5a4cf]">
                    Emerges directly out of the envelope pocket and writes itself on lined stationery paper.
                  </p>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Envelope headline</span>
                  <input
                    type="text"
                    value={draft.letterHeadline}
                    onChange={(e) => updateField('letterHeadline', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Envelope tap hint</span>
                  <input
                    type="text"
                    value={draft.letterHint}
                    onChange={(e) => updateField('letterHint', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Pen Ink Color</span>
                  <div className="grid grid-cols-2 gap-2">
                    {INK_COLOR_OPTIONS.map((ink) => (
                      <button
                        key={ink.id}
                        type="button"
                        onClick={() => updateField('letterInkColor', ink.id as LetterInkColor)}
                        className={`flex min-h-[40px] items-center gap-2 rounded-xl border px-3 text-xs font-medium transition ${
                          draft.letterInkColor === ink.id
                            ? 'border-[#f8d77a] bg-[#2a1746] text-[#faf2e2]'
                            : 'border-[#452a6b] bg-[#130820] text-[#cbbde0]'
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full ring-1 ring-white/30"
                          style={{ backgroundColor: ink.hex }}
                        />
                        <span>{ink.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Letter message (blank line = new paragraph)
                  </span>
                  <textarea
                    rows={10}
                    value={draft.letterBody}
                    onChange={(e) => updateField('letterBody', e.target.value)}
                    className="w-full resize-y rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-3 text-sm leading-relaxed text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Button after letter</span>
                  <input
                    type="text"
                    value={draft.letterButtonLabel}
                    onChange={(e) => updateField('letterButtonLabel', e.target.value)}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>
              </div>

              {/* Live Lined-Paper Handwriting Preview */}
              <div className="flex flex-col justify-center">
                <p className="mb-2 text-xs font-medium text-[#b5a4cf]">Live handwriting preview</p>
                <div className="lined-paper rounded-2xl px-7 py-8 pl-12 shadow-xl">
                  <p
                    className="font-handwriting mb-3 text-2xl font-bold"
                    style={{ color: inkHex }}
                  >
                    Dear {draft.recipientName},
                  </p>
                  <div
                    className="font-handwriting space-y-4 text-[18px] leading-[33px]"
                    style={{ color: inkHex }}
                  >
                    {splitLetterParagraphs(draft.letterBody).map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                    <p className="pt-2 text-right text-2xl font-bold">— {draft.senderName}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'song' && (
            <div className="max-w-xl space-y-5">
              <div>
                <h2 className="font-script text-2xl text-[#f8d77a]">Background Song Upload</h2>
                <p className="mt-1 text-xs text-[#b5a4cf]">
                  Upload any MP3, WAV, M4A, or OGG song (up to 15 MB) or paste a direct audio URL. If left empty, the soft built-in music box melody plays.
                </p>
              </div>

              <div className="rounded-2xl border border-dashed border-[#63438f] bg-[#211138]/70 p-6 text-center">
                <Music className="mx-auto h-9 w-9 text-[#f8d77a]" />
                <p className="mt-3 text-sm font-medium text-[#faf2e2]">
                  {draft.songTitle || (draft.songUrl ? 'Custom song attached' : 'No custom song uploaded yet')}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#f8d77a] px-6 text-xs font-semibold text-[#1a0d2d] transition hover:bg-[#fce6a6]">
                    {uploadingSong ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    <span>{uploadingSong ? 'Uploading song...' : 'Upload any song'}</span>
                    <input
                      type="file"
                      accept="audio/*"
                      className="sr-only"
                      onChange={(e) => {
                        void handleSongUpload(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {draft.songUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        audioRef.current?.pause();
                        setSongPlaying(false);
                        setDraft((prev) => ({
                          ...prev,
                          songUrl: '',
                          songTitle: '',
                          updatedAt: new Date().toISOString(),
                        }));
                      }}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#5c3d82] px-5 text-xs text-[#f38ba8] hover:border-[#f38ba8]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove song</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Song name</span>
                  <input
                    type="text"
                    value={draft.songTitle}
                    onChange={(e) => updateField('songTitle', e.target.value)}
                    placeholder="e.g. Our Song"
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">
                    Or paste direct audio URL (.mp3 / .m4a / .ogg)
                  </span>
                  <input
                    type="text"
                    value={draft.songUrl}
                    onChange={(e) => updateField('songUrl', e.target.value)}
                    placeholder="https://... or uploaded /uploads/..."
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                  />
                  {validation.errors.songUrl && (
                    <span className="mt-1 block text-xs text-[#f59cb4]">{validation.errors.songUrl}</span>
                  )}
                </label>
              </div>

              {draft.songUrl && (
                <div className="flex items-center gap-3 rounded-2xl border border-[#452a6b] bg-[#211138] p-4">
                  <button
                    type="button"
                    onClick={() => {
                      const el = audioRef.current;
                      if (!el) return;
                      if (songPlaying) {
                        el.pause();
                        setSongPlaying(false);
                      } else {
                        void el.play().then(() => setSongPlaying(true)).catch(() => {});
                      }
                    }}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f8d77a] text-[#1a0d2d]"
                    aria-label={songPlaying ? 'Pause song preview' : 'Play song preview'}
                  >
                    {songPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#faf2e2]">
                      {draft.songTitle || 'Preview song'}
                    </p>
                    <p className="truncate text-xs text-[#a998c2]">{draft.songUrl}</p>
                  </div>
                  <audio
                    ref={audioRef}
                    src={draft.songUrl}
                    onEnded={() => setSongPlaying(false)}
                    preload="metadata"
                  />
                </div>
              )}
            </div>
          )}

          {tab === 'qr' && (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-[320px_1fr] md:items-center">
              {/* Exact Maroon QR Card matching video frame 00:01 */}
              <div className="mx-auto flex w-full max-w-[300px] flex-col items-center rounded-[28px] bg-gradient-to-b from-[#811e35] via-[#731a2f] to-[#5f1325] px-6 py-7 shadow-2xl shadow-black/55 ring-1 ring-[#f8d2d9]/15">
                <p className="font-script mb-4 text-center text-[26px] leading-none text-[#f8d2d9]">
                  {draft.qrCardTopText || 'a little surprise'}
                </p>

                <div className="relative aspect-square w-full rounded-[20px] bg-[#fdf8f5] p-3.5 shadow-lg">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Scannable QR code"
                      className="h-full w-full rounded-lg object-contain"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#75192f]">
                      <Loader2 className="h-7 w-7 animate-spin" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#fdf8f5]">
                    <Heart className="h-7 w-7 fill-[#75192f] text-[#75192f]" aria-hidden="true" />
                  </div>
                </div>

                <p className="font-script mt-4 text-center text-[21px] leading-none text-[#f8d2d9]">
                  {draft.qrCardBottomText || 'scan to open it'}
                </p>
                <span className="mt-3 text-[11px] font-medium tracking-wide text-[#f8d2d9]/65">
                  A product of HackifyPro
                </span>
              </div>

              <div className="space-y-5">
                <div>
                  <h2 className="font-script text-2xl text-[#f8d77a]">Admin QR Code Studio</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#b5a4cf]">
                    Generated only in the Admin Panel. Anyone who scans this QR card goes straight to the clean user-only surprise page with your photos, handwritten letter, and song.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Top card text</span>
                    <input
                      type="text"
                      value={draft.qrCardTopText}
                      onChange={(e) => updateField('qrCardTopText', e.target.value)}
                      className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-medium text-[#d8cae8]">Bottom card text</span>
                    <input
                      type="text"
                      value={draft.qrCardBottomText}
                      onChange={(e) => updateField('qrCardBottomText', e.target.value)}
                      className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 text-sm text-[#faf2e2] focus:border-[#f8d77a] focus:outline-none"
                    />
                  </label>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#d8cae8]">
                      Unique QR Link ID (slug)
                    </span>
                    <button
                      type="button"
                      onClick={handleAutoSlug}
                      className="text-[11px] font-semibold text-[#f8d77a] hover:underline"
                    >
                      Auto from Name
                    </button>
                  </div>
                  <div className="flex items-center overflow-hidden rounded-xl border border-[#452a6b] bg-[#130820] focus-within:border-[#f8d77a]">
                    <span className="shrink-0 border-r border-[#341f54] bg-[#1c0e31] px-3 py-2 font-mono text-xs text-[#a998c2]">
                      /?s=
                    </span>
                    <input
                      type="text"
                      value={draft.id}
                      onChange={(e) => updateField('id', sanitizeSlugInput(e.target.value))}
                      placeholder="e.g. priya-2027"
                      className="w-full bg-transparent px-3 py-2 font-mono text-xs text-[#faf2e2] focus:outline-none"
                    />
                  </div>
                </div>

                {!isDraftSaved && (
                  <div className="rounded-xl border border-[#8e3b56] bg-[#3b152a]/70 p-3 text-xs text-[#f8c6d4]">
                    Ye naya surprise abhi Firebase mein save nahi hua hai. QR share karne se pehle{' '}
                    <strong>Save to Firebase</strong> click karein.
                  </div>
                )}

                <label className="block">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#d8cae8]">User link inside QR code</span>
                    <span
                      className={`text-[11px] font-semibold ${
                        isDraftSaved ? 'text-[#f8d77a]' : 'text-[#f59cb4]'
                      }`}
                    >
                      {isDraftSaved ? 'Saved in Firebase' : 'Unsaved draft'}
                    </span>
                  </div>
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="w-full rounded-xl border border-[#452a6b] bg-[#130820] px-3.5 py-2.5 font-mono text-xs text-[#e7daf5]"
                  />
                </label>

                <div className="flex flex-wrap gap-2.5">
                  {!isDraftSaved && (
                    <button
                      type="button"
                      onClick={() => void handleSave(false)}
                      disabled={saving}
                      className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#7a1c31] px-5 text-sm font-semibold text-[#fce0e6] transition hover:bg-[#91243c] disabled:opacity-60"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      <span>Save to Firebase</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDownloadQr()}
                    disabled={exportingQr}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#f8d77a] px-6 text-sm font-semibold text-[#1a0d2d] transition hover:bg-[#fce6a6]"
                  >
                    {exportingQr ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    <span>Download PNG Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink()}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#5a3b82] bg-[#24133d] px-5 text-sm font-medium text-[#faf2e2] hover:border-[#f8d77a]"
                  >
                    {copiedLink ? <Check className="h-4 w-4 text-[#f8d77a]" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedLink ? 'Copied!' : 'Copy link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onBackToUser(draft.id)}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#5a3b82] bg-[#24133d] px-5 text-sm font-medium text-[#faf2e2] hover:border-[#f8d77a]"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Preview User Side</span>
                  </button>
                </div>

                <p className="text-[11px] text-[#9e8db8]">
                  Tip: Click <strong>Save to Firebase</strong> before sharing so recipients see their own photos, letter, and song.
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
