import {
  DEFAULT_FOOTER_SETTINGS,
  DEFAULT_MATCHING_RULE,
  DEFAULT_PRINT_SETTINGS,
  DocumentFooterSettings,
  EmployeeCard,
  PhotoMatchingRule,
  PhotoVaultEntry,
  PrintLayoutSettings,
} from '../types/skillCard';
import { dataUrlToBlob } from './imageUtils';

const DB_NAME = 'iljin_skill_card_generator_db';
const DB_VERSION = 2;

const STORE_STATE = 'app_state';
const STORE_BLOBS = 'photo_blobs';
const STORE_VAULT = 'photo_vault';

const KEY_CARDS = 'cards';
const KEY_SETTINGS = 'printSettings';
const KEY_FOOTER = 'footerSettings';
const KEY_MATCH_RULE = 'photoMatchingRule';

const LS_CARDS_KEY = 'iljin_skill_cards_v2';
const LS_SETTINGS_KEY = 'iljin_print_settings_v1';
const LS_FOOTER_KEY = 'iljin_footer_settings_v1';

// Active object URL registry so temporary URLs can be cleaned up without memory leaks
const activeObjectUrls = new Map<string, string>();

export function getOrCreateObjectUrl(blobKey: string, blob: Blob): string {
  const existing = activeObjectUrls.get(blobKey);
  if (existing) return existing;
  const url = URL.createObjectURL(blob);
  activeObjectUrls.set(blobKey, url);
  return url;
}

export function revokeObjectUrlByKey(blobKey: string): void {
  const url = activeObjectUrls.get(blobKey);
  if (url) {
    URL.revokeObjectURL(url);
    activeObjectUrls.delete(blobKey);
  }
}

export function revokeAllManagedObjectUrls(): void {
  activeObjectUrls.forEach((url) => URL.revokeObjectURL(url));
  activeObjectUrls.clear();
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_STATE)) {
          db.createObjectStore(STORE_STATE);
        }
        if (!db.objectStoreNames.contains(STORE_BLOBS)) {
          db.createObjectStore(STORE_BLOBS);
        }
        if (!db.objectStoreNames.contains(STORE_VAULT)) {
          db.createObjectStore(STORE_VAULT, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  const db = await openDatabase();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function idbSet<T>(storeName: string, key: string, value: T): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDelete(storeName: string, key: string): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function savePhotoBlob(blobKey: string, blob: Blob): Promise<string> {
  await idbSet(STORE_BLOBS, blobKey, blob);
  return getOrCreateObjectUrl(blobKey, blob);
}

export async function getPhotoBlob(blobKey: string): Promise<Blob | undefined> {
  return idbGet<Blob>(STORE_BLOBS, blobKey);
}

export async function getPhotoObjectUrl(blobKey: string): Promise<string | null> {
  const existing = activeObjectUrls.get(blobKey);
  if (existing) return existing;
  const blob = await getPhotoBlob(blobKey);
  if (!blob) return null;
  return getOrCreateObjectUrl(blobKey, blob);
}

export async function deletePhotoBlob(blobKey: string): Promise<void> {
  revokeObjectUrlByKey(blobKey);
  await idbDelete(STORE_BLOBS, blobKey);
}

export async function saveVaultEntries(entries: PhotoVaultEntry[]): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_VAULT, 'readwrite');
      const store = tx.objectStore(STORE_VAULT);
      store.clear();
      entries.forEach((entry) => {
        const clean: PhotoVaultEntry = {
          id: entry.id,
          originalFilename: entry.originalFilename,
          stem: entry.stem,
          normalizedStem: entry.normalizedStem,
          mimeType: entry.mimeType,
          size: entry.size,
          blobKey: entry.blobKey,
          uploadedAt: entry.uploadedAt,
        };
        store.put(clean);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearPhotoVaultStorage(): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  const entries = await idbGetAll<PhotoVaultEntry>(STORE_VAULT);
  await Promise.all(entries.map((e) => deletePhotoBlob(e.blobKey)));
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_VAULT, 'readwrite');
      tx.objectStore(STORE_VAULT).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface PersistedAppData {
  cards: EmployeeCard[];
  vaultEntries: PhotoVaultEntry[];
  printSettings: PrintLayoutSettings;
  footerSettings: DocumentFooterSettings;
  matchingRule: PhotoMatchingRule;
}

/**
 * Loads all persisted records from IndexedDB, migrating legacy inline Base64 photos
 * into binary Blobs and hydrating object URLs cleanly. Starts with an EMPTY collection
 * when no cards have been saved yet.
 */
export async function loadPersistedData(): Promise<PersistedAppData> {
  try {
    const [rawCards, rawVault, printSettings, footerSettings, matchingRule] = await Promise.all([
      idbGet<EmployeeCard[]>(STORE_STATE, KEY_CARDS),
      idbGetAll<PhotoVaultEntry>(STORE_VAULT),
      idbGet<PrintLayoutSettings>(STORE_STATE, KEY_SETTINGS),
      idbGet<DocumentFooterSettings>(STORE_STATE, KEY_FOOTER),
      idbGet<PhotoMatchingRule>(STORE_STATE, KEY_MATCH_RULE),
    ]);

    const cardsList: EmployeeCard[] = Array.isArray(rawCards) ? rawCards : [];

    // Hydrate photo blobs for employees
    const hydratedCards = await Promise.all(
      cardsList.map(async (card) => {
        let photoBlobKey = card.photoBlobKey ?? null;
        let photoDataUrl: string | null = card.photoDataUrl ?? null;

        if (photoBlobKey) {
          const url = await getPhotoObjectUrl(photoBlobKey);
          photoDataUrl = url;
        } else if (photoDataUrl && photoDataUrl.startsWith('data:image/')) {
          // Migrate legacy Base64 photo into IndexedDB Blob store
          try {
            const blob = dataUrlToBlob(photoDataUrl);
            photoBlobKey = `emp-photo-${card.id}-${card.updatedAt || Date.now()}`;
            photoDataUrl = await savePhotoBlob(photoBlobKey, blob);
          } catch {
            // Keep inline dataUrl if migration fails
          }
        }

        return {
          ...card,
          source: card.source ?? 'manual',
          photoSource: card.photoSource ?? (photoDataUrl ? 'manual' : 'none'),
          photoBlobKey,
          photoDataUrl,
        };
      })
    );

    // Hydrate Photo Vault entries with object URLs
    const hydratedVault = (
      await Promise.all(
        rawVault.map(async (entry) => {
          const previewUrl = await getPhotoObjectUrl(entry.blobKey);
          if (!previewUrl) return null;
          return { ...entry, previewUrl } as PhotoVaultEntry;
        })
      )
    ).filter((e): e is PhotoVaultEntry => e !== null);

    // If no IDB data existed, fall back to lightweight settings in localStorage and empty cards
    if (!Array.isArray(rawCards)) {
      const lsSettings = window.localStorage.getItem(LS_SETTINGS_KEY);
      const lsFooter = window.localStorage.getItem(LS_FOOTER_KEY);
      return {
        cards: [],
        vaultEntries: hydratedVault,
        printSettings: lsSettings
          ? { ...DEFAULT_PRINT_SETTINGS, ...(JSON.parse(lsSettings) as Partial<PrintLayoutSettings>) }
          : { ...DEFAULT_PRINT_SETTINGS, ...(printSettings ?? {}) },
        footerSettings: lsFooter
          ? { ...DEFAULT_FOOTER_SETTINGS, ...(JSON.parse(lsFooter) as Partial<DocumentFooterSettings>) }
          : { ...DEFAULT_FOOTER_SETTINGS, ...(footerSettings ?? {}) },
        matchingRule: { ...DEFAULT_MATCHING_RULE, ...(matchingRule ?? {}) },
      };
    }

    return {
      cards: hydratedCards,
      vaultEntries: hydratedVault,
      printSettings: { ...DEFAULT_PRINT_SETTINGS, ...(printSettings ?? {}) },
      footerSettings: { ...DEFAULT_FOOTER_SETTINGS, ...(footerSettings ?? {}) },
      matchingRule: { ...DEFAULT_MATCHING_RULE, ...(matchingRule ?? {}) },
    };
  } catch {
    return {
      cards: [],
      vaultEntries: [],
      printSettings: DEFAULT_PRINT_SETTINGS,
      footerSettings: DEFAULT_FOOTER_SETTINGS,
      matchingRule: DEFAULT_MATCHING_RULE,
    };
  }
}

export async function saveCards(cards: EmployeeCard[]): Promise<void> {
  // Strip transient object URLs before saving; IndexedDB keeps binary blobs via photoBlobKey
  const serializable: EmployeeCard[] = cards.map((card) => ({
    ...card,
    photoDataUrl:
      card.photoBlobKey || (card.photoDataUrl && card.photoDataUrl.startsWith('blob:'))
        ? null
        : card.photoDataUrl,
  }));

  const ok = await idbSet(STORE_STATE, KEY_CARDS, serializable);
  if (!ok) {
    try {
      // Fallback: only store metadata without large base64 blobs
      window.localStorage.setItem(LS_CARDS_KEY, JSON.stringify(serializable));
    } catch {
      // Quota reached; records stay alive in memory for the current session
    }
  }
}

export async function savePrintSettings(settings: PrintLayoutSettings): Promise<void> {
  const ok = await idbSet(STORE_STATE, KEY_SETTINGS, settings);
  if (!ok) {
    try {
      window.localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }
}

export async function saveFooterSettings(footer: DocumentFooterSettings): Promise<void> {
  const ok = await idbSet(STORE_STATE, KEY_FOOTER, footer);
  if (!ok) {
    try {
      window.localStorage.setItem(LS_FOOTER_KEY, JSON.stringify(footer));
    } catch {
      // Ignore storage errors
    }
  }
}

export async function saveMatchingRule(rule: PhotoMatchingRule): Promise<void> {
  await idbSet(STORE_STATE, KEY_MATCH_RULE, rule);
}

/**
 * Removes any orphaned photo blobs from IndexedDB that are no longer referenced
 * by either an employee card or a Photo Vault entry.
 */
export async function garbageCollectOrphanBlobs(
  cards: EmployeeCard[],
  vaultEntries: PhotoVaultEntry[]
): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  const keepKeys = new Set<string>();
  cards.forEach((c) => {
    if (c.photoBlobKey) keepKeys.add(c.photoBlobKey);
  });
  vaultEntries.forEach((v) => {
    if (v.blobKey) keepKeys.add(v.blobKey);
  });

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      const store = tx.objectStore(STORE_BLOBS);
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = req.result as string[];
        keys.forEach((k) => {
          if (!keepKeys.has(k)) {
            revokeObjectUrlByKey(k);
            store.delete(k);
          }
        });
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
