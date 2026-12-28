import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Download,
  Plus,
  LayoutGrid,
  X,
  Loader2,
} from 'lucide-react';
import {
  DEFAULT_FOOTER_SETTINGS,
  DEFAULT_LOGO_PATH,
  DEFAULT_PRINT_SETTINGS,
  DocumentFooterSettings,
  EmployeeCard,
  PrintLayoutSettings,
  createBlankCardDraft,
} from './types/skillCard';
import { calculateLayoutFromSettings, formatCm } from './utils/layoutCalculator';
import {
  loadPersistedData,
  saveCards,
  saveFooterSettings,
  savePrintSettings,
} from './utils/storage';
import {
  downloadIndividualPdfsZip,
  downloadSingleCardPdf,
  generateCombinedPdf,
} from './utils/pdfGenerator';
import { CardDraft, EmployeeCardForm } from './components/EmployeeCardForm';
import { CardCollection } from './components/CardCollection';
import { LayoutSettings } from './components/LayoutSettings';
import { PrintPreview } from './components/PrintPreview';

interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [cards, setCards] = useState<EmployeeCard[]>([]);
  const [printSettings, setPrintSettings] = useState<PrintLayoutSettings>(DEFAULT_PRINT_SETTINGS);
  const [footerSettings, setFooterSettings] = useState<DocumentFooterSettings>(
    DEFAULT_FOOTER_SETTINGS
  );

  const [draft, setDraft] = useState<CardDraft>(createBlankCardDraft);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<{
    employeeNumber?: string;
    employeeName?: string;
  }>({});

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
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Hydrate persisted browser-side records on mount
  useEffect(() => {
    let active = true;
    loadPersistedData().then((data) => {
      if (!active) return;
      setCards(data.cards);
      setPrintSettings(data.printSettings);
      setFooterSettings(data.footerSettings);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist changes locally in IndexedDB/localStorage
  useEffect(() => {
    if (!hydrated) return;
    void saveCards(cards);
  }, [cards, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void savePrintSettings(printSettings);
  }, [printSettings, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    void saveFooterSettings(footerSettings);
  }, [footerSettings, hydrated]);

  // Real-time automatic layout calculation
  const layoutResult = useMemo(
    () => calculateLayoutFromSettings(printSettings, cards.length),
    [printSettings, cards.length]
  );

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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

  const handleSaveCard = (prepareNewAfter: boolean) => {
    if (!validateDraft()) {
      scrollToSection('editor');
      showToast('error', 'Please fill in both Employee Number and Employee Name.');
      return;
    }

    const now = Date.now();
    if (editingCardId) {
      setCards((prev) =>
        prev.map((c) =>
          c.id === editingCardId
            ? {
                ...draft,
                id: editingCardId,
                createdAt: c.createdAt,
                updatedAt: now,
              }
            : c
        )
      );
      showToast('success', `Updated card for ${draft.employeeName.trim()}.`);
      if (prepareNewAfter) {
        setEditingCardId(null);
        setDraft(createBlankCardDraft());
        setFormErrors({});
        document.getElementById('emp-number')?.focus();
      } else {
        setEditingCardId(null);
        setDraft(createBlankCardDraft());
        setFormErrors({});
      }
    } else {
      const id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `card-${now}-${Math.random().toString(36).slice(2, 8)}`;
      const newCard: EmployeeCard = {
        ...draft,
        id,
        createdAt: now,
        updatedAt: now,
      };
      setCards((prev) => [...prev, newCard]);
      showToast('success', `Added card for ${newCard.employeeName.trim()}.`);
      setDraft(createBlankCardDraft());
      setFormErrors({});
      if (prepareNewAfter) {
        document.getElementById('emp-number')?.focus();
      }
    }
  };

  const handleEditCard = (card: EmployeeCard) => {
    setEditingCardId(card.id);
    setDraft({
      employeeNumber: card.employeeNumber,
      employeeName: card.employeeName,
      productionLine: card.productionLine,
      gender: card.gender,
      photoDataUrl: card.photoDataUrl,
      issueDate: card.issueDate,
      issuedBy: card.issuedBy,
      skillRevisionNumber: card.skillRevisionNumber,
      skillRevisionDate: card.skillRevisionDate,
      skills: { ...card.skills },
    });
    setFormErrors({});
    scrollToSection('editor');
  };

  const handleDuplicateCard = (card: EmployeeCard) => {
    const now = Date.now();
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `card-${now}-${Math.random().toString(36).slice(2, 8)}`;
    const copy: EmployeeCard = {
      ...card,
      id,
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

  const handleDeleteCard = (cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
    if (editingCardId === cardId) {
      setEditingCardId(null);
      setDraft(createBlankCardDraft());
      setFormErrors({});
    }
    showToast('success', 'Card removed from collection.');
  };

  const handleClearAll = () => {
    setCards([]);
    setEditingCardId(null);
    setDraft(createBlankCardDraft());
    setFormErrors({});
    showToast('success', 'All cards cleared.');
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

  const handleDownloadCombinedPdf = async () => {
    if (cards.length === 0) {
      showToast('error', 'Add at least one employee card before exporting.');
      return;
    }
    if (!layoutResult.valid) {
      showToast('error', layoutResult.errorMessage || 'Fix print layout settings before exporting.');
      scrollToSection('settings');
      return;
    }

    setExportState({ active: true, mode: 'combined', progress: 0, total: cards.length });
    try {
      const fileName = await generateCombinedPdf(
        cards,
        printSettings,
        footerSettings,
        (current, total) => {
          setExportState({ active: true, mode: 'combined', progress: current, total });
        }
      );
      showToast('success', `Downloaded ${fileName}. Print at 100% / Actual Size.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'PDF generation failed. Please try again.'
      );
    } finally {
      setExportState({ active: false, mode: null, progress: 0, total: 0 });
    }
  };

  const handleDownloadIndividualZip = async () => {
    if (cards.length === 0) {
      showToast('error', 'Add at least one employee card before exporting.');
      return;
    }

    setExportState({ active: true, mode: 'zip', progress: 0, total: cards.length });
    try {
      const fileName = await downloadIndividualPdfsZip(
        cards,
        printSettings,
        footerSettings,
        (current, total) => {
          setExportState({ active: true, mode: 'zip', progress: current, total });
        }
      );
      showToast('success', `Downloaded ${fileName} with ${cards.length} separate PDFs.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to create ZIP archive of individual PDFs.'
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
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col">
      {/* Clean 3-Zone Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand mark */}
          <a
            href="#editor"
            className="text-sm sm:text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ILJIN SKILL CARD GENERATOR
          </a>

          {/* Zone 2: Clean single-line navigation anchors */}
          <nav
            className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600"
            aria-label="Workspace sections"
          >
            <a
              href="#editor"
              className="hover:text-blue-600 transition-colors whitespace-nowrap shrink-0"
            >
              Card Editor
            </a>
            <a
              href="#collection"
              className="hover:text-blue-600 transition-colors whitespace-nowrap shrink-0"
            >
              Created Cards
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

          {/* Zone 3: Single primary action button */}
          <button
            type="button"
            disabled={!canExport}
            onClick={handleDownloadCombinedPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Compact Workspace Title & Live Layout Summary Strip */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2 border-b border-slate-200">
          <div className="flex items-center gap-3.5">
            <div className="hidden sm:flex items-center justify-center h-9 px-2.5 rounded-lg bg-white border border-slate-200 shrink-0">
              <img
                src={footerSettings.logoDataUrl || DEFAULT_LOGO_PATH}
                alt="ILJIN logo"
                className="h-5 w-auto object-contain"
              />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Skill Identification Card Creation &amp; Bulk Printing
              </h1>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 mt-1">
                <span>
                  Saved: <strong className="font-mono text-slate-800 tabular-nums">{cards.length}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Card:{' '}
                  <strong className="font-mono text-slate-800 tabular-nums">
                    {formatCm(printSettings.cardWidthCm)} × {formatCm(printSettings.cardHeightCm)} cm
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Sheet:{' '}
                  <strong className="font-mono text-slate-800">
                    {printSettings.paperSize} {printSettings.orientation}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Capacity:{' '}
                  <strong className="font-mono text-blue-700 tabular-nums">
                    {layoutResult.valid ? `${layoutResult.cardsPerPage}/page` : 'Invalid'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  PDF Pages:{' '}
                  <strong className="font-mono text-slate-800 tabular-nums">
                    {cards.length > 0 && layoutResult.valid ? layoutResult.totalPages : 0}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 whitespace-nowrap shrink-0">
            Local browser storage only — no employee data leaves your device.
          </p>
        </div>

        {/* Section 1: Employee Card Editor */}
        <EmployeeCardForm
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
          onSubmit={handleSaveCard}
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

        {/* Section 2: Created Cards Collection */}
        <CardCollection
          cards={cards}
          editingCardId={editingCardId}
          onEdit={handleEditCard}
          onDuplicate={handleDuplicateCard}
          onDelete={handleDeleteCard}
          onClearAll={handleClearAll}
          onMoveCard={handleMoveCard}
          onDownloadSingle={handleDownloadSingleCard}
          onAddNewFocus={() => {
            scrollToSection('editor');
            setTimeout(() => document.getElementById('emp-number')?.focus(), 250);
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
          settings={printSettings}
          footer={footerSettings}
          layoutResult={layoutResult}
          exportState={exportState}
          onDownloadCombined={handleDownloadCombinedPdf}
          onDownloadZip={handleDownloadIndividualZip}
        />

        {/* Bottom Quick Action Bar */}
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-600">
            Ready to print? Export the combined PDF and verify printer scale is set to{' '}
            <strong className="text-slate-900">Actual Size (100%)</strong>.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingCardId(null);
                setDraft(createBlankCardDraft());
                scrollToSection('editor');
                setTimeout(() => document.getElementById('emp-number')?.focus(), 250);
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
              onClick={handleDownloadCombinedPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download Combined PDF
            </button>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>ILJIN Skill Card Generator</span>
          <span>
            Developed by <strong className="font-semibold text-slate-700">Sohel Rana</strong>
          </span>
        </div>
      </footer>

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
