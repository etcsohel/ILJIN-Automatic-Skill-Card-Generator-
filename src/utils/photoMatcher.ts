import JSZip from 'jszip';
import {
  EmployeeCard,
  PhotoMatchReport,
  PhotoMatchingRule,
  PhotoVaultEntry,
} from '../types/skillCard';
import { validateImageBlob } from './imageUtils';
import { getPhotoObjectUrl, savePhotoBlob } from './storage';

const SUPPORTED_EXT_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function getBaseFilename(zipPath: string): string {
  const normalized = zipPath.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}

function getFileStemAndExt(filename: string): { stem: string; ext: string } {
  const trimmed = filename.trim();
  const dotIdx = trimmed.lastIndexOf('.');
  if (dotIdx <= 0) return { stem: trimmed, ext: '' };
  return {
    stem: trimmed.slice(0, dotIdx).trim(),
    ext: trimmed.slice(dotIdx + 1).toLowerCase(),
  };
}

/**
 * Normalizes a photo filename stem (without extension) or employee number
 * according to the active matching rule (exact by default, optional flexible prefix/suffix stripping).
 */
export function normalizeIdentifier(value: string, rule: PhotoMatchingRule): string {
  let out = value.trim().toLowerCase();
  if (rule.mode === 'flexible') {
    if (rule.stripPrefix.trim()) {
      const prefix = rule.stripPrefix.trim().toLowerCase();
      if (out.startsWith(prefix)) {
        out = out.slice(prefix.length).trim();
      }
    }
    if (rule.stripSuffix.trim()) {
      const suffix = rule.stripSuffix.trim().toLowerCase();
      if (out.endsWith(suffix)) {
        out = out.slice(0, out.length - suffix.length).trim();
      }
    }
    if (rule.splitDelimiter.trim()) {
      const parts = out.split(rule.splitDelimiter.trim().toLowerCase()).map((p) => p.trim()).filter(Boolean);
      if (parts.length > 0) {
        out = parts[0];
      }
    }
  }
  return out;
}

export interface ZipExtractionResult {
  addedEntries: PhotoVaultEntry[];
  duplicateFilenames: string[];
  invalidFiles: { filename: string; reason: string }[];
  totalImagesFound: number;
}

/**
 * Extracts supported image files from a ZIP archive into IndexedDB binary Blobs
 * and validates each image can be decoded cleanly.
 */
export async function extractPhotosFromZip(
  file: File,
  existingVault: PhotoVaultEntry[],
  onProgress?: (current: number, total: number) => void
): Promise<ZipExtractionResult> {
  if (!file.name.toLowerCase().endsWith('.zip')) {
    throw new Error('Please upload a valid .zip archive containing employee photographs.');
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new Error('The ZIP archive appears corrupted or could not be opened.');
  }

  const fileEntries = Object.values(zip.files).filter((entry) => {
    if (entry.dir) return false;
    const base = getBaseFilename(entry.name);
    // Skip macOS archive metadata and hidden dotfiles
    if (!base || base.startsWith('.') || entry.name.includes('__MACOSX/')) return false;
    return true;
  });

  if (fileEntries.length === 0) {
    throw new Error('The uploaded ZIP archive contains no files.');
  }

  const addedEntries: PhotoVaultEntry[] = [];
  const duplicateFilenames: string[] = [];
  const invalidFiles: { filename: string; reason: string }[] = [];
  const seenStems = new Set<string>(existingVault.map((v) => v.normalizedStem));
  let totalImagesFound = 0;

  for (let i = 0; i < fileEntries.length; i++) {
    const entry = fileEntries[i];
    const baseName = getBaseFilename(entry.name);
    const { stem, ext } = getFileStemAndExt(baseName);
    const mime = SUPPORTED_EXT_MIME[ext];

    if (!mime) {
      invalidFiles.push({
        filename: baseName,
        reason: `Unsupported file format (.${ext || 'none'}). Use JPG, JPEG, PNG, or WEBP.`,
      });
      if (onProgress) onProgress(i + 1, fileEntries.length);
      continue;
    }

    totalImagesFound++;

    const rawBytes = await entry.async('blob');
    const typedBlob = new Blob([rawBytes], { type: mime });
    const isValidImg = await validateImageBlob(typedBlob);
    if (!isValidImg) {
      invalidFiles.push({
        filename: baseName,
        reason: 'Corrupted or unreadable image file.',
      });
      if (onProgress) onProgress(i + 1, fileEntries.length);
      continue;
    }

    const normStem = stem.trim().toLowerCase();
    if (!normStem) {
      invalidFiles.push({
        filename: baseName,
        reason: 'Filename has no employee identifier before the extension.',
      });
      if (onProgress) onProgress(i + 1, fileEntries.length);
      continue;
    }

    if (seenStems.has(normStem)) {
      duplicateFilenames.push(baseName);
    }
    seenStems.add(normStem);

    const now = Date.now();
    const id = `vault-${now}-${i}-${Math.random().toString(36).slice(2, 7)}`;
    const blobKey = `vault-blob-${id}`;
    const previewUrl = await savePhotoBlob(blobKey, typedBlob);

    addedEntries.push({
      id,
      originalFilename: baseName,
      stem,
      normalizedStem: normStem,
      mimeType: mime,
      size: typedBlob.size,
      blobKey,
      uploadedAt: now,
      previewUrl,
    });

    if (onProgress) onProgress(i + 1, fileEntries.length);
    if ((i + 1) % 8 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  return {
    addedEntries,
    duplicateFilenames,
    invalidFiles,
    totalImagesFound,
  };
}

export interface MatchExecutionResult {
  updatedCards: EmployeeCard[];
  report: PhotoMatchReport;
  conflictsWithManual: {
    cardId: string;
    employeeNumber: string;
    employeeName: string;
    vaultEntry: PhotoVaultEntry;
  }[];
}

/**
 * Matches Photo Vault entries against the unified Employee Card collection
 * in either order (ZIP before Excel, Excel before ZIP, or incremental batches).
 * Ambiguous filenames (multiple photos matching one employee or multiple employees
 * matching one stem) are never auto-assigned.
 */
export async function runPhotoMatching(params: {
  cards: EmployeeCard[];
  vaultEntries: PhotoVaultEntry[];
  rule: PhotoMatchingRule;
  duplicateFilenames?: string[];
  invalidFiles?: { filename: string; reason: string }[];
  totalFoundOverride?: number;
  forceOverwriteManual?: boolean;
}): Promise<MatchExecutionResult> {
  const {
    cards,
    vaultEntries,
    rule,
    duplicateFilenames = [],
    invalidFiles = [],
    totalFoundOverride,
    forceOverwriteManual = false,
  } = params;

  // Group employees by exact trimmed lowercase Employee Number
  const cardsByEmpNo = new Map<string, EmployeeCard[]>();
  cards.forEach((c) => {
    const key = c.employeeNumber.trim().toLowerCase();
    if (!key) return;
    const list = cardsByEmpNo.get(key) || [];
    list.push(c);
    cardsByEmpNo.set(key, list);
  });

  // Group vault entries by normalized key (exact OR flexible prefix/suffix/delimiter)
  const vaultByKey = new Map<string, PhotoVaultEntry[]>();
  vaultEntries.forEach((entry) => {
    const key = normalizeIdentifier(entry.stem, rule);
    if (!key) return;
    const list = vaultByKey.get(key) || [];
    list.push(entry);
    vaultByKey.set(key, list);
  });

  const matchedVaultIds = new Set<string>();
  const ambiguousMatches: { filename: string; candidateEmployeeNumbers: string[] }[] = [];
  const conflictsWithManual: MatchExecutionResult['conflictsWithManual'] = [];
  let matchedCount = 0;
  let skippedManualCount = 0;

  const updatedCards = [...cards];
  const cardIndexById = new Map<string, number>();
  updatedCards.forEach((c, idx) => cardIndexById.set(c.id, idx));

  // Track which employees already hold a vault photo blob key
  const blobKeyToVaultId = new Map<string, string>();
  vaultEntries.forEach((v) => blobKeyToVaultId.set(v.blobKey, v.id));

  for (const [key, matchingVaults] of vaultByKey.entries()) {
    const exactEmployees = cardsByEmpNo.get(key) || [];

    // Ambiguous: multiple distinct employees share this Employee Number
    if (exactEmployees.length > 1) {
      matchingVaults.forEach((v) => {
        ambiguousMatches.push({
          filename: v.originalFilename,
          candidateEmployeeNumbers: exactEmployees.map((e) => e.employeeNumber),
        });
      });
      continue;
    }

    // No matching employee yet (keep waiting in Vault for future Excel/Manual import!)
    if (exactEmployees.length === 0) {
      continue;
    }

    // Ambiguous: multiple different photos normalize to the same employee
    if (matchingVaults.length > 1) {
      matchingVaults.forEach((v) => {
        ambiguousMatches.push({
          filename: v.originalFilename,
          candidateEmployeeNumbers: [exactEmployees[0].employeeNumber],
        });
      });
      continue;
    }

    const vaultEntry = matchingVaults[0];
    const targetCard = exactEmployees[0];
    const idx = cardIndexById.get(targetCard.id);
    if (idx === undefined) continue;

    // Respect manual photo protection unless explicitly confirmed
    const hasManualPhoto =
      targetCard.photoSource === 'manual' && Boolean(targetCard.photoDataUrl || targetCard.photoBlobKey);
    if (hasManualPhoto && !rule.allowOverwriteManual && !forceOverwriteManual) {
      skippedManualCount++;
      conflictsWithManual.push({
        cardId: targetCard.id,
        employeeNumber: targetCard.employeeNumber,
        employeeName: targetCard.employeeName,
        vaultEntry,
      });
      continue;
    }

    const objectUrl = vaultEntry.previewUrl || (await getPhotoObjectUrl(vaultEntry.blobKey));
    if (!objectUrl) continue;

    updatedCards[idx] = {
      ...targetCard,
      photoBlobKey: vaultEntry.blobKey,
      photoDataUrl: objectUrl,
      photoSource: 'zip',
      updatedAt: Date.now(),
    };
    matchedVaultIds.add(vaultEntry.id);
    matchedCount++;
  }

  // Also count already-assigned vault photos as matched so report stays accurate across re-runs
  updatedCards.forEach((c) => {
    if (c.photoBlobKey && c.photoSource === 'zip') {
      const vid = blobKeyToVaultId.get(c.photoBlobKey);
      if (vid) matchedVaultIds.add(vid);
    }
  });

  const unmatchedVaultIds = vaultEntries
    .filter((v) => !matchedVaultIds.has(v.id))
    .map((v) => v.id);

  const employeesMissingPhotoIds = updatedCards
    .filter((c) => !c.photoDataUrl && !c.photoBlobKey)
    .map((c) => c.id);

  const report: PhotoMatchReport = {
    totalFound: totalFoundOverride ?? vaultEntries.length,
    matchedCount,
    unmatchedVaultIds,
    employeesMissingPhotoIds,
    duplicateFilenames,
    invalidFiles,
    ambiguousMatches,
    skippedManualCount,
    lastRunAt: Date.now(),
  };

  return { updatedCards, report, conflictsWithManual };
}
