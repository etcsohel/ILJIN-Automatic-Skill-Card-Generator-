import {
  DEFAULT_FOOTER_SETTINGS,
  DEFAULT_PRINT_SETTINGS,
  DocumentFooterSettings,
  EmployeeCard,
  PrintLayoutSettings,
} from '../types/skillCard';

const DB_NAME = 'iljin_skill_card_generator_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';

const LS_CARDS_KEY = 'iljin_skill_cards_v1';
const LS_SETTINGS_KEY = 'iljin_print_settings_v1';
const LS_FOOTER_KEY = 'iljin_footer_settings_v1';

const KEY_CARDS = 'cards';
const KEY_SETTINGS = 'printSettings';
const KEY_FOOTER = 'footerSettings';

/**
 * Initial sample record reflecting the user's attached completed reference card
 * so the user can immediately verify layout parity and print preview.
 */
export function createInitialSampleCard(): EmployeeCard {
  const now = Date.now();
  return {
    id: 'sample-sfl0148',
    employeeNumber: 'SFL0148',
    employeeName: 'SABIKUN NAHAR',
    productionLine: 'SMT Line -1',
    gender: 'Female',
    photoDataUrl: null,
    issueDate: '2026-06-23',
    issuedBy: 'JAYAMANI',
    skillRevisionNumber: '04',
    skillRevisionDate: '',
    skills: {
      laserBarcodePasting: '',
      printer: '',
      spi: '',
      pickPlace: 'L3',
      preAoi: 'L3',
      postAoi: 'L3',
      icProgramming: '',
      manualCompPlacement: '',
      visualInspection: '',
    },
    createdAt: now,
    updatedAt: now,
  };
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
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  if (!db) return undefined;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export interface PersistedAppData {
  cards: EmployeeCard[];
  printSettings: PrintLayoutSettings;
  footerSettings: DocumentFooterSettings;
}

export async function loadPersistedData(): Promise<PersistedAppData> {
  try {
    const [cards, printSettings, footerSettings] = await Promise.all([
      idbGet<EmployeeCard[]>(KEY_CARDS),
      idbGet<PrintLayoutSettings>(KEY_SETTINGS),
      idbGet<DocumentFooterSettings>(KEY_FOOTER),
    ]);

    if (Array.isArray(cards)) {
      return {
        cards,
        printSettings: { ...DEFAULT_PRINT_SETTINGS, ...(printSettings ?? {}) },
        footerSettings: { ...DEFAULT_FOOTER_SETTINGS, ...(footerSettings ?? {}) },
      };
    }

    // Fallback to localStorage check
    const rawCards = window.localStorage.getItem(LS_CARDS_KEY);
    const rawSettings = window.localStorage.getItem(LS_SETTINGS_KEY);
    const rawFooter = window.localStorage.getItem(LS_FOOTER_KEY);

    return {
      cards: rawCards ? (JSON.parse(rawCards) as EmployeeCard[]) : [createInitialSampleCard()],
      printSettings: rawSettings
        ? { ...DEFAULT_PRINT_SETTINGS, ...(JSON.parse(rawSettings) as Partial<PrintLayoutSettings>) }
        : DEFAULT_PRINT_SETTINGS,
      footerSettings: rawFooter
        ? { ...DEFAULT_FOOTER_SETTINGS, ...(JSON.parse(rawFooter) as Partial<DocumentFooterSettings>) }
        : DEFAULT_FOOTER_SETTINGS,
    };
  } catch {
    return {
      cards: [createInitialSampleCard()],
      printSettings: DEFAULT_PRINT_SETTINGS,
      footerSettings: DEFAULT_FOOTER_SETTINGS,
    };
  }
}

export async function saveCards(cards: EmployeeCard[]): Promise<void> {
  const ok = await idbSet(KEY_CARDS, cards);
  if (!ok) {
    try {
      window.localStorage.setItem(LS_CARDS_KEY, JSON.stringify(cards));
    } catch {
      // Quota exceeded or storage disabled — cards stay live in memory
    }
  }
}

export async function savePrintSettings(settings: PrintLayoutSettings): Promise<void> {
  const ok = await idbSet(KEY_SETTINGS, settings);
  if (!ok) {
    try {
      window.localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }
}

export async function saveFooterSettings(footer: DocumentFooterSettings): Promise<void> {
  const ok = await idbSet(KEY_FOOTER, footer);
  if (!ok) {
    try {
      window.localStorage.setItem(LS_FOOTER_KEY, JSON.stringify(footer));
    } catch {
      // Ignore storage errors
    }
  }
}
