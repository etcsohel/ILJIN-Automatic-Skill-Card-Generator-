import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Download,
  Plus,
  LayoutGrid,
  X,
  Loader2,
  UserPlus,
  FileSpreadsheet,
  FileArchive,
} from 'lucide-react';
import {
  DEFAULT_FOOTER_SETTINGS,
  DEFAULT_LOGO_PATH,
  DEFAULT_MATCHING_RULE,
  DEFAULT_PRINT_SETTINGS,
  DocumentFooterSettings,
  DuplicateImportMode,
  EmployeeCard,
  InputMethodTab,
  PhotoMatchReport,
  PhotoMatchingRule,
  PhotoVaultEntry,
  PrintLayoutSettings,
  createBlankCardDraft,
} from './types/skillCard';
import { calculateLayoutFromSettings, formatCm } from './utils/layoutCalculator';
import {
  clearPhotoVaultStorage,
  garbageCollectOrphanBlobs,
  loadPersistedData,
  revokeAllManagedObjectUrls,
  saveCards,
  saveFooterSettings,
  saveMatchingRule,
  savePhotoBlob,
  savePrintSettings,
  saveVaultEntries,
} from './utils/storage';
import { dataUrlToBlob } from './utils/imageUtils';
import { ValidatedExcelRow } from './utils/excelParser';
import { extractPhotosFromZip, runPhotoMatching } from './utils/photoMatcher';
import {
  downloadIndividualPdfsZip,
  downloadSingleCardPdf,
  generateCombinedPdf,
} from './utils/pdfGenerator';
import { CardDraft, EmployeeCardForm } from './components/EmployeeCardForm';
import { ExcelImportPanel } from './components/ExcelImportPanel';
import { ZipPhotoMatcherPanel } from './components/ZipPhotoMatcherPanel';
import { CardCollection } from './components/CardCollection';
import { LayoutSettings } from './components/LayoutSettings';
import { PrintPreview } from './components/PrintPreview';

interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

interface ManualOverwriteDialogState {
  conflicts: {
    cardId: string;
    employeeNumber: string;
    employeeName: string;
    vaultEntry: PhotoVaultEntry;
  }[];
  pendingDuplicateFilenames: string[];
  pendingInvalidFiles: { filename: string; reason: string }[];
  pendingTotalFound?: number;
}

function makeId(prefix = 'card'): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<InputMethodTab>('manual');

  const [cards, setCards] = useState<EmployeeCard[]>([]);
  const [vaultEntries, setVaultEntries] = useState<PhotoVaultEntry[]>([]);
  const [matchingRule, setMatchingRule] = useState<PhotoMatchingRule>(DEFAULT_MATCHING_RULE);
  const [photoReport, setPhotoReport] = useState<PhotoMatchReport | null>(null);

  const [printSettings, setPrintSettings] = useState<PrintLayoutSettings>(DEFAULT_PRINT_SETTINGS);
  const [footerSettings, setFooterSettings] = useState<DocumentFooterSettings>(
    DEFAULT_FOOTER_SETTINGS
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [draft, setDraft] = useState<CardDraft>(createBlankCardDraft);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<{
    employeeNumber?: string;
    employeeName?: string;
  }>({});

  const [zipProcessing, setZipProcessing] = useState(false);
  const [zipProgress, setZipProgress] = useState({ current: 0, total: 0 });
  const [overwriteDialog, setOverwriteDialog] = useState<ManualOverwriteDialogState | null>(null);

  const [exportState, setExportState] = useState<{
    active: boolean;
    mode: 'combined' | 'zip' | 'single' | null;
    progress: number;
    total: number;
  }>({ active: false, mode: null, progress: 0, total: 0 });

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Hydrate persisted browser-side records (empty initial collection if first visit)
  useEffect(() => {
    let active = true;
    loadPersistedData().then((data) => {
      if (!active) return;
      setCards(data.cards);
      setVaultEntries(data.vaultEntries);
      setPrintSettings(data.printSettings);
      setFooterSettings(data.footerSettings);
      setMatchingRule(data.matchingRule);
      setHydrated(true);
    });
    return () => {
      active = false;
      revokeAllManagedObjectUrls();
    };
  }, []);

  // Persist unified state into IndexedDB
  useEffect(() => {
    if (!hydrated) return;
    void saveCards(cards);
  }, [cards, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void saveVaultEntries(vaultEntries);
  }, [vaultEntries, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void savePrintSettings(printSettings);
  }, [printSettings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void saveFooterSettings(footerSettings);
  }, [footerSettings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void saveMatchingRule(matchingRule);
  }, [matchingRule, hydrated]);

  // Keep selectedIds clean when cards are deleted/cleared
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const validIds = new Set(cards.map((c) => c.id));
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [cards]);

  // Real-time automatic layout calculation
  const layoutResult = useMemo(
    () => calculateLayoutFromSettings(printSettings, cards.length),
    [printSettings, cards.length]
  );

  const selectedCards = useMemo(
    () => cards.filter((c) => selectedIds.has(c.id)),
    [cards, selectedIds]
  );

  const unmatchedVaultCount = useMemo(() => {
    if (photoReport) return photoReport.unmatchedVaultIds.length;
    const usedKeys = new Set(cards.map((c) => c.photoBlobKey).filter(Boolean));
    return vaultEntries.filter((v) => !usedKeys.has(v.blobKey)).length;
  }, [photoReport, cards, vaultEntries]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ================= METHOD 1: MANUAL ENTRY =================
  const validateDraft = (): boolean => {
    const nextErrors: { employeeNumber?: string; employeeName?: string } = {};
    if (!draft.employeeNumber.trim()) {
      nextErrors.employeeNumber = 'Employee number is required.';
    }
    if (!draft.employeeName.trim()) {
      nextErrors.employeeName = 'Employee name is required.';
    }
    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSaveCard = async (prepareNewAfter: boolean) => {
    if (!validateDraft()) {
      scrollToSection('editor');
      showToast('error', 'Please fill in both Employee Number and Employee Name.');
      return;
    }

    const now = Date.now();
    let finalPhotoBlobKey = draft.photoBlobKey ?? null;
    let finalPhotoUrl = draft.photoDataUrl ?? null;
    let finalPhotoSource = draft.photoSource ?? (finalPhotoUrl ? 'manual' : 'none');

    // Store newly uploaded/cropped base64 photo as binary Blob in IndexedDB
    if (finalPhotoUrl && finalPhotoUrl.startsWith('data:image/')) {
      try {
        const blob = dataUrlToBlob(finalPhotoUrl);
        finalPhotoBlobKey = `manual-${makeId('photo')}`;
        finalPhotoUrl = await savePhotoBlob(finalPhotoBlobKey, blob);
        finalPhotoSource = 'manual';
      } catch {
        // Fallback keeps dataUrl in memory if blob conversion fails
      }
    } else if (!finalPhotoUrl) {
      finalPhotoBlobKey = null;
      finalPhotoSource = 'none';
    }

    let updatedList: EmployeeCard[];
    let savedEmpName = draft.employeeName.trim();

    if (editingCardId) {
      updatedList = cards.map((c) =>
        c.id === editingCardId
          ? {
              ...draft,
              id: editingCardId,
              photoBlobKey: finalPhotoBlobKey,
              photoDataUrl: finalPhotoUrl,
              photoSource: finalPhotoSource,
              source: c.source ?? 'manual',
              createdAt: c.createdAt,
              updatedAt: now,
            }
          : c
      );
      showToast('success', `Updated card for ${savedEmpName}.`);
    } else {
      const newCard: EmployeeCard = {
        ...draft,
        id: makeId('card'),
        photoBlobKey: finalPhotoBlobKey,
        photoDataUrl: finalPhotoUrl,
        photoSource: finalPhotoSource,
        source: 'manual',
        createdAt: now,
        updatedAt: now,
      };
      updatedList = [...cards, newCard];
      showToast('success', `Added card for ${savedEmpName}.`);
    }

    // Check Photo Vault automatically if this card has no photo yet (supports Scenario B!)
    if (!finalPhotoUrl && vaultEntries.length > 0) {
      const matchRes = await runPhotoMatching({
        cards: updatedList,
        vaultEntries,
        rule: matchingRule,
      });
      updatedList = matchRes.updatedCards;
      setPhotoReport(matchRes.report);
      if (matchRes.report.matchedCount > 0) {
        showToast(
          'success',
          `Saved ${savedEmpName} and auto-matched waiting ZIP photo(s).`
        );
      }
    }

    setCards(updatedList);
    setEditingCardId(null);
    setDraft(createBlankCardDraft());
    setFormErrors({});
    if (prepareNewAfter) {
      setTimeout(() => document.getElementById('emp-number')?.focus(), 50);
    }
  };

  // ================= METHOD 2: EXCEL BULK IMPORT =================
  const handleConfirmExcelImport = async (
    validRows: ValidatedExcelRow[],
    duplicateMode: DuplicateImportMode,
    replaceManualPhotos: boolean
  ) => {
    const now = Date.now();
    let nextCards = [...cards];
    const indexByEmpNo = new Map<string, number>();
    nextCards.forEach((c, idx) => {
      const key = c.employeeNumber.trim().toLowerCase();
      if (key && !indexByEmpNo.has(key)) indexByEmpNo.set(key, idx);
    });

    let addedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    validRows.forEach((row) => {
      const empKey = row.parsed.employeeNumber.trim().toLowerCase();
      const existingIdx = empKey ? indexByEmpNo.get(empKey) : undefined;

      if (existingIdx !== undefined) {
        if (duplicateMode === 'skip') {
          skippedCount++;
          return;
        }
        if (duplicateMode === 'update') {
          const existing = nextCards[existingIdx];
          nextCards[existingIdx] = {
            ...existing,
            employeeNumber: row.parsed.employeeNumber,
            employeeName: row.parsed.employeeName,
            productionLine: row.parsed.productionLine,
            gender: row.parsed.gender,
            issueDate: row.parsed.issueDate,
            issuedBy: row.parsed.issuedBy,
            skillRevisionNumber: row.parsed.skillRevisionNumber,
            skillRevisionDate: row.parsed.skillRevisionDate,
            skills: { ...row.parsed.skills },
            // Keep existing photo & source marker intact!
            source: 'excel',
            updatedAt: now,
          };
          updatedCount++;
          return;
        }
      }

      const newCard: EmployeeCard = {
        id: makeId('card'),
        employeeNumber: row.parsed.employeeNumber,
        employeeName: row.parsed.employeeName,
        productionLine: row.parsed.productionLine,
        gender: row.parsed.gender,
        photoDataUrl: null,
        photoBlobKey: null,
        photoSource: 'none',
        source: 'excel',
        issueDate: row.parsed.issueDate,
        issuedBy: row.parsed.issuedBy,
        skillRevisionNumber: row.parsed.skillRevisionNumber,
        skillRevisionDate: row.parsed.skillRevisionDate,
        skills: { ...row.parsed.skills },
        createdAt: now,
        updatedAt: now,
      };
      const newIdx = nextCards.length;
      nextCards.push(newCard);
      if (empKey && !indexByEmpNo.has(empKey)) {
        indexByEmpNo.set(empKey, newIdx);
      }
      addedCount++;
    });

    // Automatically match against previously uploaded ZIP Photo Vault (Scenarios B & C!)
    let autoMatched = 0;
    if (vaultEntries.length > 0) {
      const effectiveRule: PhotoMatchingRule = replaceManualPhotos
        ? { ...matchingRule, allowOverwriteManual: true }
        : matchingRule;
      const matchRes = await runPhotoMatching({
        cards: nextCards,
        vaultEntries,
        rule: effectiveRule,
      });
      nextCards = matchRes.updatedCards;
      setPhotoReport(matchRes.report);
      autoMatched = matchRes.report.matchedCount;
    }

    setCards(nextCards);
    const parts: string[] = [];
    if (addedCount) parts.push(`${addedCount} added`);
    if (updatedCount) parts.push(`${updatedCount} updated`);
    if (skippedCount) parts.push(`${skippedCount} skipped`);
    if (autoMatched) parts.push(`${autoMatched} photos auto-matched`);
    showToast('success', `Excel import complete: ${parts.join(', ') || 'no changes'}.`);
  };

  // ================= METHOD 3: ZIP PHOTO MATCHING =================
  const handleUploadZip = async (file: File) => {
    setZipProcessing(true);
    setZipProgress({ current: 0, total: 1 });
    try {
      const extraction = await extractPhotosFromZip(file, vaultEntries, (current, total) => {
        setZipProgress({ current, total });
      });
      const combinedVault = [...vaultEntries, ...extraction.addedEntries];
      setVaultEntries(combinedVault);

      const matchRes = await runPhotoMatching({
        cards,
        vaultEntries: combinedVault,
        rule: matchingRule,
        duplicateFilenames: extraction.duplicateFilenames,
        invalidFiles: extraction.invalidFiles,
        totalFoundOverride: extraction.totalImagesFound,
      });

      setCards(matchRes.updatedCards);
      setPhotoReport(matchRes.report);

      if (matchRes.conflictsWithManual.length > 0) {
        setOverwriteDialog({
          conflicts: matchRes.conflictsWithManual,
          pendingDuplicateFilenames: extraction.duplicateFilenames,
          pendingInvalidFiles: extraction.invalidFiles,
          pendingTotalFound: extraction.totalImagesFound,
        });
      }

      showToast(
        'success',
        `ZIP processed: ${extraction.totalImagesFound} photos found, ${matchRes.report.matchedCount} newly matched, ${matchRes.report.unmatchedVaultIds.length} unmatched.`
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to extract photos from ZIP archive.'
      );
    } finally {
      setZipProcessing(false);
    }
  };

  const handleRerunMatching = async () => {
    const matchRes = await runPhotoMatching({
      cards,
      vaultEntries,
      rule: matchingRule,
      duplicateFilenames: photoReport?.duplicateFilenames ?? [],
      invalidFiles: photoReport?.invalidFiles ?? [],
    });
    setCards(matchRes.updatedCards);
    setPhotoReport(matchRes.report);
    if (matchRes.conflictsWithManual.length > 0) {
      setOverwriteDialog({
        conflicts: matchRes.conflictsWithManual,
        pendingDuplicateFilenames: photoReport?.duplicateFilenames ?? [],
        pendingInvalidFiles: photoReport?.invalidFiles ?? [],
      });
    }
    showToast(
      'success',
      `Photo matching updated: ${matchRes.report.matchedCount} matched, ${matchRes.report.unmatchedVaultIds.length} unmatched.`
    );
  };

  const handleConfirmOverwriteManualPhotos = async () => {
    if (!overwriteDialog) return;
    const matchRes = await runPhotoMatching({
      cards,
      vaultEntries,
      rule: matchingRule,
      duplicateFilenames: overwriteDialog.pendingDuplicateFilenames,
      invalidFiles: overwriteDialog.pendingInvalidFiles,
      totalFoundOverride: overwriteDialog.pendingTotalFound,
      forceOverwriteManual: true,
    });
    setCards(matchRes.updatedCards);
    setPhotoReport(matchRes.report);
    setOverwriteDialog(null);
    showToast('success', 'Replaced selected manual photos with ZIP archive photos.');
  };

  const handleManualAssignPhoto = (vaultEntry: PhotoVaultEntry, cardId: string) => {
    const targetCard = cards.find((c) => c.id === cardId);
    if (!targetCard) return;

    const updatedCards = cards.map((c) =>
      c.id === cardId
        ? {
            ...c,
            photoBlobKey: vaultEntry.blobKey,
            photoDataUrl: vaultEntry.previewUrl || c.photoDataUrl,
            photoSource: 'zip' as const,
            updatedAt: Date.now(),
          }
        : c
    );
    setCards(updatedCards);

    if (photoReport) {
      setPhotoReport({
        ...photoReport,
        unmatchedVaultIds: photoReport.unmatchedVaultIds.filter((id) => id !== vaultEntry.id),
        employeesMissingPhotoIds: updatedCards
          .filter((c) => !c.photoDataUrl && !c.photoBlobKey)
          .map((c) => c.id),
      });
    }

    showToast(
      'success',
      `Assigned ${vaultEntry.originalFilename} to ${targetCard.employeeName} (${targetCard.employeeNumber}).`
    );
  };

  const handleRemoveVaultEntry = async (vaultId: string) => {
    const nextVault = vaultEntries.filter((v) => v.id !== vaultId);
    setVaultEntries(nextVault);
    if (photoReport) {
      setPhotoReport({
        ...photoReport,
        unmatchedVaultIds: photoReport.unmatchedVaultIds.filter((id) => id !== vaultId),
      });
    }
    await garbageCollectOrphanBlobs(cards, nextVault);
    showToast('success', 'Removed photo from vault.');
  };

  const handleClearVault = async () => {
    await clearPhotoVaultStorage();
    setVaultEntries([]);
    setPhotoReport(null);
    showToast('success', 'Photo vault cleared. Photos already on employee cards are preserved.');
  };

  // ================= UNIFIED COLLECTION ACTIONS =================
  const handleEditCard = (card: EmployeeCard) => {
    setEditingCardId(card.id);
    setDraft({
      employeeNumber: card.employeeNumber,
      employeeName: card.employeeName,
      productionLine: card.productionLine,
      gender: card.gender,
      photoDataUrl: card.photoDataUrl,
      photoBlobKey: card.photoBlobKey ?? null,
      photoSource: card.photoSource ?? (card.photoDataUrl ? 'manual' : 'none'),
      source: card.source ?? 'manual',
      issueDate: card.issueDate,
      issuedBy: card.issuedBy,
      skillRevisionNumber: card.skillRevisionNumber,
      skillRevisionDate: card.skillRevisionDate,
      skills: { ...card.skills },
    });
    setFormErrors({});
    setActiveTab('manual');
    scrollToSection('editor');
  };

  const handleDuplicateCard = (card: EmployeeCard) => {
    const now = Date.now();
    const copy: EmployeeCard = {
      ...card,
      id: makeId('card'),
      employeeName: `${card.employeeName} (Copy)`,
      skills: { ...card.skills },
      createdAt: now,
      updatedAt: now,
    };
    setCards((prev) => {
      const idx = prev.findIndex((c) => c.id === card.id);
      if (idx === -1) return [...prev, copy];
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    showToast('success', `Duplicated card ${card.employeeNumber}.`);
  };

  const handleDeleteCard = async (cardId: string) => {
    const nextCards = cards.filter((c) => c.id !== cardId);
    setCards(nextCards);
    if (editingCardId === cardId) {
      setEditingCardId(null);
      setDraft(createBlankCardDraft());
      setFormErrors({});
    }
    await garbageCollectOrphanBlobs(nextCards, vaultEntries);
    showToast('success', 'Card removed from collection.');
  };

  const handleClearAll = async () => {
    setCards([]);
    setSelectedIds(new Set());
    setEditingCardId(null);
    setDraft(createBlankCardDraft());
    setFormErrors({});
    await garbageCollectOrphanBlobs([], vaultEntries);
    showToast('success', 'All employee cards cleared.');
  };

  const handleMoveCard = (cardId: string, direction: 'up' | 'down') => {
    setCards((prev) => {
      const idx = prev.findIndex((c) => c.id === cardId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleToggleSelect = (cardId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  };

  const handleSelectAll = (ids: string[]) => {
    setSelectedIds(new Set(ids));
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  // ================= EXPORT ACTIONS =================
  const exportCombinedForList = async (targetCards: EmployeeCard[], label: string) => {
    if (targetCards.length === 0) {
      showToast('error', 'No employee cards available to export.');
      return;
    }
    if (!layoutResult.valid) {
      showToast('error', layoutResult.errorMessage || 'Fix print layout settings before exporting.');
      scrollToSection('settings');
      return;
    }

    setExportState({ active: true, mode: 'combined', progress: 0, total: targetCards.length });
    try {
      const fileName = await generateCombinedPdf(
        targetCards,
        printSettings,
        footerSettings,
        (current, total) => {
          setExportState({ active: true, mode: 'combined', progress: current, total });
        }
      );
      showToast(
        'success',
        `Downloaded ${fileName} (${label}). Print at Actual Size / 100% Scale.`
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'PDF generation failed. Please try again.'
      );
    } finally {
      setExportState({ active: false, mode: null, progress: 0, total: 0 });
    }
  };

  const exportZipForList = async (targetCards: EmployeeCard[]) => {
    if (targetCards.length === 0) {
      showToast('error', 'No employee cards available to export.');
      return;
    }

    setExportState({ active: true, mode: 'zip', progress: 0, total: targetCards.length });
    try {
      const fileName = await downloadIndividualPdfsZip(
        targetCards,
        printSettings,
        footerSettings,
        (current, total) => {
          setExportState({ active: true, mode: 'zip', progress: current, total });
        }
      );
      showToast('success', `Downloaded ${fileName} with ${targetCards.length} separate PDFs.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to create ZIP of individual PDFs.'
      );
    } finally {
      setExportState({ active: false, mode: null, progress: 0, total: 0 });
    }
  };

  const handleDownloadSingleCard = async (card: EmployeeCard) => {
    setExportState({ active: true, mode: 'single', progress: 0, total: 1 });
    try {
      const fileName = await downloadSingleCardPdf(card, printSettings, footerSettings);
      showToast('success', `Downloaded ${fileName}.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not export individual card PDF.'
      );
    } finally {
      setExportState({ active: false, mode: null, progress: 0, total: 0 });
    }
  };

  const handleDownloadDraftSingle = () => {
    const draftCard: EmployeeCard = {
      ...draft,
      id: 'draft-single',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    void handleDownloadSingleCard(draftCard);
  };

  const canExport = cards.length > 0 && layoutResult.valid && !exportState.active;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Clean 3-Zone Top Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#editor"
            className="text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ILJIN SKILL CARD GENERATOR
          </a>

          <nav
            className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-600"
            aria-label="Workspace sections"
          >
            <a
              href="#editor"
              className="hover:text-blue-600 transition-colors whitespace-nowrap shrink-0"
            >
              Add / Import
            </a>
            <a
              href="#collection"
              className="hover:text-blue-600 transition-colors whitespace-nowrap shrink-0"
            >
              Card Collection
            </a>
            <a
              href="#settings"
              className="hover:text-blue-600 transition-colors whitespace-nowrap shrink-0"
            >
              Layout Settings
            </a>
            <a
              href="#preview"
              className="hover:text-blue-600 transition-colors whitespace-nowrap shrink-0"
            >
              Print Preview
            </a>
          </nav>

          <button
            type="button"
            disabled={!canExport}
            onClick={() => void exportCombinedForList(cards, `${cards.length} cards`)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            {exportState.active && exportState.mode === 'combined' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Download PDF
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-7 sm:py-9 space-y-7">
        {/* Studio Hero & Guided Workflow Summary */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-slate-200/80">
          <div className="flex items-start sm:items-center gap-4">
            <div className="hidden sm:flex items-center justify-center h-12 px-3.5 rounded-xl bg-white border border-slate-200 shadow-xs shrink-0">
              <img
                src={footerSettings.logoDataUrl || DEFAULT_LOGO_PATH}
                alt="ILJIN logo"
                className="h-6 w-auto object-contain"
              />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 text-balance">
                Skill Identification Card Creation &amp; Bulk Printing
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1.5">
                <span>
                  Cards:{' '}
                  <strong className="font-mono text-slate-800 tabular-nums">{cards.length}</strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  Photo Vault:{' '}
                  <strong className="font-mono text-slate-800 tabular-nums">
                    {vaultEntries.length}
                  </strong>
                  {unmatchedVaultCount > 0 ? (
                    <span className="text-amber-700"> ({unmatchedVaultCount} unmatched)</span>
                  ) : null}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  Card:{' '}
                  <strong className="font-mono text-slate-800 tabular-nums">
                    {formatCm(printSettings.cardWidthCm)} × {formatCm(printSettings.cardHeightCm)} cm
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  Capacity:{' '}
                  <strong className="font-mono text-blue-700 tabular-nums">
                    {layoutResult.valid ? `${layoutResult.cardsPerPage}/page` : 'Invalid'}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>
                  Pages:{' '}
                  <strong className="font-mono text-slate-800 tabular-nums">
                    {cards.length > 0 && layoutResult.valid ? layoutResult.totalPages : 0}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 text-xs shrink-0">
            <div className="flex items-center gap-2 text-slate-600">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('excel');
                  scrollToSection('editor');
                }}
                className="font-medium hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                1. Add / Import
              </button>
              <span aria-hidden="true" className="text-slate-300">→</span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('zip');
                  scrollToSection('editor');
                }}
                className="font-medium hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                2. Match Photos
              </button>
              <span aria-hidden="true" className="text-slate-300">→</span>
              <button
                type="button"
                onClick={() => scrollToSection('preview')}
                className="font-medium hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                3. Preview &amp; Print
              </button>
            </div>
          </div>
        </div>

        {/* Section 1: Integrated 3-Method Input Workspace */}
        <section id="editor" className="scroll-mt-20">
          <div className="studio-card rounded-2xl overflow-hidden">
            {/* Compact Input Method Selector */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-6 py-4 border-b border-slate-200/80 bg-slate-50/50">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-semibold text-blue-600 tabular-nums">01</span>
                <div>
                  <h2 className="text-base font-semibold text-slate-900 leading-tight">
                    Add Employee Data &amp; Photos
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Choose manual entry, Excel bulk import, or ZIP automatic photo matching.
                  </p>
                </div>
              </div>

              <div
                className="flex items-center gap-1 p-1 bg-slate-200/75 rounded-xl overflow-x-auto shrink-0"
                role="tablist"
                aria-label="Employee input methods"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'manual'}
                  onClick={() => setActiveTab('manual')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'manual'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Manual Entry
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'excel'}
                  onClick={() => setActiveTab('excel')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'excel'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Import Excel
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'zip'}
                  onClick={() => setActiveTab('zip')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'zip'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileArchive className="w-3.5 h-3.5" />
                  Upload Photo ZIP
                  {unmatchedVaultCount > 0 && (
                    <span className="font-mono text-[11px] text-amber-700 tabular-nums">
                      ({unmatchedVaultCount})
                    </span>
                  )}
                </button>
              </div>
            </div>

            <div className="p-6">
              {activeTab === 'manual' && (
                <EmployeeCardForm
                  embedded
                  draft={draft}
                  editingCardId={editingCardId}
                  errors={formErrors}
                  footer={footerSettings}
                  cardWidthCm={printSettings.cardWidthCm}
                  cardHeightCm={printSettings.cardHeightCm}
                  onChange={(next) => {
                    setDraft(next);
                    if (formErrors.employeeNumber && next.employeeNumber.trim()) {
                      setFormErrors((prev) => ({ ...prev, employeeNumber: undefined }));
                    }
                    if (formErrors.employeeName && next.employeeName.trim()) {
                      setFormErrors((prev) => ({ ...prev, employeeName: undefined }));
                    }
                  }}
                  onSubmit={(prepNew) => void handleSaveCard(prepNew)}
                  onCancelEdit={() => {
                    setEditingCardId(null);
                    setDraft(createBlankCardDraft());
                    setFormErrors({});
                  }}
                  onResetForm={() => {
                    setDraft(createBlankCardDraft());
                    setFormErrors({});
                  }}
                  onDownloadDraftSingle={handleDownloadDraftSingle}
                />
              )}

              {activeTab === 'excel' && (
                <ExcelImportPanel
                  existingCards={cards}
                  onConfirmImport={(rows, mode, replaceManual) =>
                    void handleConfirmExcelImport(rows, mode, replaceManual)
                  }
                />
              )}

              {activeTab === 'zip' && (
                <ZipPhotoMatcherPanel
                  cards={cards}
                  vaultEntries={vaultEntries}
                  matchingRule={matchingRule}
                  report={photoReport}
                  isProcessing={zipProcessing}
                  progress={zipProgress}
                  onUploadZip={(file) => void handleUploadZip(file)}
                  onChangeRule={setMatchingRule}
                  onRerunMatching={() => void handleRerunMatching()}
                  onManualAssign={handleManualAssignPhoto}
                  onRemoveVaultEntry={(id) => void handleRemoveVaultEntry(id)}
                  onClearVault={() => void handleClearVault()}
                />
              )}
            </div>
          </div>
        </section>

        {/* Section 2: Unified Card Data */}
        <CardCollection
          cards={cards}
          editingCardId={editingCardId}
          selectedIds={selectedIds}
          onToggleSelect={handleToggleSelect}
          onSelectAll={handleSelectAll}
          onDeselectAll={handleDeselectAll}
          onEdit={handleEditCard}
          onDuplicate={handleDuplicateCard}
          onDelete={(id) => void handleDeleteCard(id)}
          onClearAll={() => void handleClearAll()}
          onMoveCard={handleMoveCard}
          onDownloadSingle={(c) => void handleDownloadSingleCard(c)}
          onDownloadSelectedCombined={() =>
            void exportCombinedForList(selectedCards, `${selectedCards.length} selected`)
          }
          onDownloadSelectedZip={() => void exportZipForList(selectedCards)}
          onAddNewFocus={() => {
            setActiveTab('manual');
            scrollToSection('editor');
            setTimeout(() => document.getElementById('emp-number')?.focus(), 200);
          }}
        />

        {/* Section 3: Print Layout Settings */}
        <LayoutSettings
          settings={printSettings}
          footer={footerSettings}
          layoutResult={layoutResult}
          onChangeSettings={setPrintSettings}
          onChangeFooter={setFooterSettings}
          onResetSettings={() => {
            setPrintSettings(DEFAULT_PRINT_SETTINGS);
            showToast('success', 'Print layout reset to 9 × 5 cm A4 Portrait defaults.');
          }}
        />

        {/* Section 4: Live Print Preview & Export */}
        <PrintPreview
          cards={cards}
          selectedCount={selectedCards.length}
          settings={printSettings}
          footer={footerSettings}
          layoutResult={layoutResult}
          exportState={exportState}
          onDownloadCombined={() => void exportCombinedForList(cards, `${cards.length} cards`)}
          onDownloadSelectedCombined={() =>
            void exportCombinedForList(selectedCards, `${selectedCards.length} selected`)
          }
          onDownloadZip={() =>
            void exportZipForList(selectedCards.length > 0 ? selectedCards : cards)
          }
        />

        {/* Bottom Quick Action Bar */}
        <div className="studio-card rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            Ready to print? Set your printer scale to{' '}
            <strong className="text-slate-900">Actual Size (100%)</strong> and disable Fit to Page.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingCardId(null);
                setDraft(createBlankCardDraft());
                setActiveTab('manual');
                scrollToSection('editor');
                setTimeout(() => document.getElementById('emp-number')?.focus(), 200);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Another Card
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('preview')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Generate Preview
            </button>
            <button
              type="button"
              disabled={!canExport}
              onClick={() => void exportCombinedForList(cards, `${cards.length} cards`)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none transition-all cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download Combined PDF
            </button>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/90 mt-4">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <span>ILJIN Skill Card Generator</span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Local browser storage only — no employee data leaves your device.</span>
          </div>
          <span>
            Developed by <strong className="font-semibold text-slate-800">Sohel Rana</strong>
          </span>
        </div>
      </footer>

      {/* Manual Photo Overwrite Confirmation Dialog */}
      {overwriteDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm replacing manual photos"
        >
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-amber-50 text-amber-600 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Replace manually assigned photos?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {overwriteDialog.conflicts.length} employee{' '}
                  {overwriteDialog.conflicts.length === 1 ? 'card already has' : 'cards already have'}{' '}
                  a manually uploaded photo that matches a file inside this ZIP archive:
                </p>
                <p className="text-[11px] font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded p-2 max-h-24 overflow-auto">
                  {overwriteDialog.conflicts
                    .map((c) => `${c.employeeNumber} (${c.vaultEntry.originalFilename})`)
                    .join(', ')}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverwriteDialog(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Keep Manual Photos
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmOverwriteManualPhotos()}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
              >
                Replace With ZIP Photos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-sm flex items-start gap-2.5 px-4 py-3 rounded-lg border shadow-lg text-xs font-medium ${
            toast.type === 'success'
              ? 'bg-white border-emerald-200 text-emerald-800'
              : 'bg-white border-red-200 text-red-700'
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <span className="flex-1 leading-relaxed">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
