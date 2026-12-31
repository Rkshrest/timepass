import { createInitialRooms } from '../data/floorPlan';
import { AppBackupData, Guest, RoomConfig, RoughEntry } from '../types';

export const STORAGE_KEY = 'sonar_bangla_wedding_allocation_v1';
const IDB_NAME = 'sonar_bangla_wedding_db';
const IDB_STORE = 'app_state';
const IDB_KEY = 'current';

export interface PersistedState {
  rooms: Record<string, RoomConfig>;
  guests: Guest[];
  customCategories: string[];
  deletedRooms: string[];
  roughEntries: RoughEntry[];
  updatedAt?: string;
}

export function mergeWithBaseRooms(
  savedRooms: Record<string, RoomConfig> | undefined,
  deletedRooms: string[]
): Record<string, RoomConfig> {
  const base = createInitialRooms();
  for (const del of deletedRooms) {
    delete base[del];
  }
  const merged: Record<string, RoomConfig> = { ...base };
  if (savedRooms) {
    for (const [rn, cfg] of Object.entries(savedRooms)) {
      if (!deletedRooms.includes(rn) && cfg && typeof cfg === 'object') {
        merged[rn] = cfg;
      }
    }
  }
  return merged;
}

export function loadFromLocalStorage(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const deletedRooms = Array.isArray(parsed.deletedRooms)
      ? parsed.deletedRooms
      : [];
    return {
      rooms: mergeWithBaseRooms(parsed.rooms, deletedRooms),
      guests: Array.isArray(parsed.guests) ? parsed.guests : [],
      customCategories: Array.isArray(parsed.customCategories)
        ? parsed.customCategories
        : [],
      deletedRooms,
      roughEntries: Array.isArray(parsed.roughEntries) ? parsed.roughEntries : [],
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

export function saveToLocalStorage(
  state: PersistedState
): { ok: true } | { ok: false; error: string } {
  try {
    const payload: PersistedState = {
      ...state,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Browser storage quota exceeded or unavailable.';
    return { ok: false, error: message };
  }
}

export function isIndexedDBSupported(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window;
}

function openIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveToIndexedDB(state: PersistedState): Promise<boolean> {
  if (!isIndexedDBSupported()) return false;
  try {
    const db = await openIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put({ ...state, updatedAt: new Date().toISOString() }, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadFromIndexedDB(): Promise<PersistedState | null> {
  if (!isIndexedDBSupported()) return null;
  try {
    const db = await openIDB();
    const result = await new Promise<Partial<PersistedState> | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(IDB_KEY);
        req.onsuccess = () => resolve(req.result as Partial<PersistedState>);
        req.onerror = () => reject(req.error);
      }
    );
    db.close();
    if (!result || typeof result !== 'object') return null;
    const deletedRooms = Array.isArray(result.deletedRooms)
      ? result.deletedRooms
      : [];
    return {
      rooms: mergeWithBaseRooms(result.rooms, deletedRooms),
      guests: Array.isArray(result.guests) ? result.guests : [],
      customCategories: Array.isArray(result.customCategories)
        ? result.customCategories
        : [],
      deletedRooms,
      roughEntries: Array.isArray(result.roughEntries) ? result.roughEntries : [],
      updatedAt: result.updatedAt,
    };
  } catch {
    return null;
  }
}

export function validateBackupData(
  rawText: string
):
  | {
      valid: true;
      data: AppBackupData;
      summary: {
        roomCount: number;
        guestCount: number;
        roughCount: number;
        exportedAt: string;
      };
    }
  | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(rawText) as Partial<AppBackupData>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'File does not contain a valid JSON object.' };
    }
    if (!parsed.rooms || typeof parsed.rooms !== 'object' || Array.isArray(parsed.rooms)) {
      return { valid: false, error: 'Missing or invalid "rooms" data in backup.' };
    }
    if (!Array.isArray(parsed.guests)) {
      return { valid: false, error: 'Missing or invalid "guests" list in backup.' };
    }
    // Validate guest entries minimally
    for (const g of parsed.guests) {
      if (!g || typeof g !== 'object' || typeof g.fullName !== 'string') {
        return {
          valid: false,
          error: 'Backup contains malformed guest records.',
        };
      }
    }

    const deletedRooms = Array.isArray(parsed.deletedRooms)
      ? parsed.deletedRooms
      : [];
    const mergedRooms = mergeWithBaseRooms(parsed.rooms, deletedRooms);

    const validated: AppBackupData = {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      exportedAt:
        typeof parsed.exportedAt === 'string'
          ? parsed.exportedAt
          : new Date().toISOString(),
      hotelName:
        typeof parsed.hotelName === 'string'
          ? parsed.hotelName
          : 'Hotel Sonar Bangla',
      rooms: mergedRooms,
      guests: parsed.guests,
      customCategories: Array.isArray(parsed.customCategories)
        ? parsed.customCategories
        : [],
      deletedRooms,
      roughEntries: Array.isArray(parsed.roughEntries) ? parsed.roughEntries : [],
    };

    return {
      valid: true,
      data: validated,
      summary: {
        roomCount: Object.keys(mergedRooms).length,
        guestCount: parsed.guests.length,
        roughCount: validated.roughEntries?.length ?? 0,
        exportedAt: validated.exportedAt,
      },
    };
  } catch {
    return {
      valid: false,
      error: 'Could not parse JSON file. Please select a valid backup file.',
    };
  }
}
