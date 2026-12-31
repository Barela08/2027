import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import type { SavedSurpriseRecord, SurpriseConfig } from '../types/surprise';
import { DEFAULT_SURPRISE, sanitizeMemoriesForFirestore } from '../utils/surpriseLogic';
import { BOOTSTRAP_ADMIN_EMAILS, OperationType, auth, db, handleFirestoreError } from './firebase';

export async function ensureAdminRecord(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.email) return false;

  const isBootstrap = BOOTSTRAP_ADMIN_EMAILS.includes(
    user.email.toLowerCase() as (typeof BOOTSTRAP_ADMIN_EMAILS)[number]
  );

  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (snap.exists()) return true;

    if (isBootstrap && user.emailVerified) {
      await setDoc(doc(db, 'admins', user.uid), {
        uid: user.uid,
        email: user.email,
        role: 'admin',
        createdAt: serverTimestamp(),
      });
      return true;
    }

    return isBootstrap && user.emailVerified;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, adminPath);
  }
}

export async function loadActiveSurpriseId(): Promise<string | null> {
  const path = 'settings/active';
  try {
    const snap = await getDoc(doc(db, 'settings', 'active'));
    if (!snap.exists()) return null;
    const data = snap.data() as { activeSurpriseId?: string };
    return typeof data.activeSurpriseId === 'string' && data.activeSurpriseId
      ? data.activeSurpriseId
      : null;
  } catch (error) {
    console.warn('Could not read active surprise setting:', error);
    return null;
  }
}

export async function loadSurpriseById(id: string): Promise<SurpriseConfig | null> {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!safeId) return null;
  try {
    const snap = await getDoc(doc(db, 'surprises', safeId));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<SurpriseConfig>;
    return {
      ...DEFAULT_SURPRISE,
      ...data,
      id: safeId,
      memories:
        Array.isArray(data.memories) && data.memories.length > 0
          ? data.memories
          : DEFAULT_SURPRISE.memories,
      updatedAt:
        typeof (data.updatedAt as unknown as { toDate?: () => Date })?.toDate === 'function'
          ? (data.updatedAt as unknown as { toDate: () => Date }).toDate().toISOString()
          : typeof data.updatedAt === 'string'
            ? data.updatedAt
            : new Date().toISOString(),
    };
  } catch (error) {
    console.warn('Could not read surprise document:', error);
    return null;
  }
}

export async function listAdminSurprises(): Promise<SavedSurpriseRecord[]> {
  const path = 'surprises';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Partial<SurpriseConfig>;
        const updatedIso =
          typeof (data.updatedAt as unknown as { toDate?: () => Date })?.toDate === 'function'
            ? (data.updatedAt as unknown as { toDate: () => Date }).toDate().toISOString()
            : new Date().toISOString();
        const cfg: SurpriseConfig = {
          ...DEFAULT_SURPRISE,
          ...data,
          id: d.id,
          updatedAt: updatedIso,
        };
        return {
          id: d.id,
          title: cfg.title || `For ${cfg.recipientName}`,
          config: cfg,
          updatedAt: updatedIso,
        };
      })
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSurpriseToFirestore(config: SurpriseConfig): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in as Admin first.');

  const safeId = config.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!safeId) throw new Error('Invalid surprise ID.');
  const path = `surprises/${safeId}`;

  const docRef = doc(db, 'surprises', safeId);
  const cleanedMemories = sanitizeMemoriesForFirestore(config.memories);

  const sharedFields = {
    id: safeId,
    title: (config.title.trim() || `For ${config.recipientName.trim()}`).slice(0, 80),
    targetYear: config.targetYear.trim().slice(0, 4),
    roadHeadline: config.roadHeadline.slice(0, 100),
    senderPill: config.senderPill.trim().slice(0, 12),
    recipientPill: config.recipientPill.trim().slice(0, 12),
    recipientName: config.recipientName.trim().slice(0, 50),
    senderName: config.senderName.trim().slice(0, 50),
    welcomeBadge: config.welcomeBadge.slice(0, 50),
    welcomeHeadline: config.welcomeHeadline.slice(0, 80),
    memoriesHeadline: config.memoriesHeadline.slice(0, 80),
    memoriesSubtitle: config.memoriesSubtitle.slice(0, 140),
    memories: cleanedMemories,
    letterHeadline: config.letterHeadline.slice(0, 80),
    letterHint: config.letterHint.slice(0, 100),
    letterBody: config.letterBody.slice(0, 4000),
    letterInkColor: config.letterInkColor || 'blue',
    letterButtonLabel: config.letterButtonLabel.slice(0, 40),
    songUrl: (config.songUrl || '').slice(0, 600),
    songTitle: (config.songTitle || '').slice(0, 120),
    qrCardTopText: config.qrCardTopText.slice(0, 50),
    qrCardBottomText: config.qrCardBottomText.slice(0, 50),
  };

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      await setDoc(docRef, {
        ...sharedFields,
        ownerId: existingData.ownerId || user.uid,
        createdAt: existingData.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...sharedFields,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setActiveSurpriseInFirestore(surpriseId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in as Admin first.');

  const safeId = surpriseId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const docRef = doc(db, 'settings', 'active');
  const path = 'settings/active';
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      await setDoc(docRef, {
        activeSurpriseId: safeId,
        ownerId: snap.data().ownerId || user.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        activeSurpriseId: safeId,
        ownerId: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSurpriseFromFirestore(surpriseId: string): Promise<void> {
  const safeId = surpriseId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const path = `surprises/${safeId}`;
  try {
    await deleteDoc(doc(db, 'surprises', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
