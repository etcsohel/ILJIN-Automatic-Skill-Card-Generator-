import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  Printer,
  AlertCircle,
  Loader2,
  Eye,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import {
  DocumentFooterSettings,
  EmployeeCard,
  PrintLayoutSettings,
} from '../types/skillCard';
import { CardLayoutResult, formatCm } from '../utils/layoutCalculator';
import { SkillCard } from './SkillCard';

interface PrintPreviewProps {
  cards: EmployeeCard[];
  selectedCount: number;
  settings: PrintLayoutSettings;
  footer: DocumentFooterSettings;
  layoutResult: CardLayoutResult;
  exportState: {
    active: boolean;
    mode: 'combined' | 'zip' | 'single' | null;
    progress: number;
    total: number;
  };
  onDownloadCombined: () => void;
  onDownloadSelectedCombined: () => void;
  onDownloadZip: () => void;
}

export const PrintPreview: React.FC<PrintPreviewProps> = ({
  cards,
  selectedCount,
  settings,
  footer,
  layoutResult,
  exportState,
  onDownloadCombined,
  onDownloadSelectedCombined,
  onDownloadZip,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [showMarginOverlay, setShowMarginOverlay] = useState(true);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');

  const totalPages = Math.max(1, layoutResult.totalPages);

  useEffect(() => {
    setCurrentPage((prev) => Math.min(Math.max(1, prev), totalPages));
  }, [totalPages]);

  const pageIndex = currentPage - 1;
  const pageCards =
    layoutResult.valid && layoutResult.cardsPerPage > 0
      ? cards
          .map((card, globalIdx) => ({ card, slot: layoutResult.positions[globalIdx] }))
          .filter((item) => item.slot && item.slot.pageIndex === pageIndex)
      : [];

  const isExportDisabled = cards.length === 0 || !layoutResult.valid || exportState.active;

  const paperAspect = `${layoutResult.paperWidthCm} / ${layoutResult.paperHeightCm}`;
  const isLandscape = layoutResult.paperWidthCm > layoutResult.paperHeightCm;

  const baseMaxPx = isLandscape ? 820 : 590;
  const resolvedWidthStyle =
    zoomMode === 'fit'
      ? { width: '100%', maxWidth: `${baseMaxPx}px` }
      : { width: `${Math.round(baseMaxPx * (zoomMode / 100))}px`, maxWidth: 'none' };

  const marginLeftPct = (settings.marginLeftCm / layoutResult.paperWidthCm) * 100;
  const marginTopPct = (settings.marginTopCm / layoutResult.paperHeightCm) * 100;
  const availWPct = (layoutResult.availableWidthCm / layoutResult.paperWidthCm) * 100;
  const availHPct = (layoutResult.availableHeightCm / layoutResult.paperHeightCm) * 100;

  const handleZoomIn = () => {
    setZoomMode((prev) => {
      const current = prev === 'fit' ? 100 : prev;
      return Math.min(200, current + 25);
    });
  };

  const handleZoomOut = () => {
    setZoomMode((prev) => {
      const current = prev === 'fit' ? 100 : prev;
      return Math.max(50, current - 25);
    });
  };

  return (
    <section id="preview" className="scroll-mt-20">
      <div className="studio-card rounded-2xl overflow-hidden">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-6 py-4 border-b border-slate-200/80 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-blue-600 tabular-nums">04</span>
            <div>
              <h2 className="text-base font-semibold text-slate-900 leading-tight">
                Print Layout Preview &amp; Export
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Live {settings.paperSize} {settings.orientation} sheet preview using exact calculated physical positions.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onDownloadCombined}
              disabled={isExportDisabled}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {exportState.active && exportState.mode === 'combined' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {exportState.active && exportState.mode === 'combined'
                ? `Exporting ${exportState.progress}/${exportState.total}...`
                : 'Download All PDF'}
            </button>

            {selectedCount > 0 && (
              <button
                type="button"
                onClick={onDownloadSelectedCombined}
                disabled={isExportDisabled}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Selected PDF ({selectedCount})
              </button>
            )}

            <button
              type="button"
              onClick={onDownloadZip}
              disabled={isExportDisabled}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {exportState.active && exportState.mode === 'zip' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileArchive className="w-3.5 h-3.5" />
              )}
              {exportState.active && exportState.mode === 'zip'
                ? `Zipping ${exportState.progress}/${exportState.total}...`
                : selectedCount > 0
                ? `Individual ZIP (${selectedCount})`
                : 'Individual PDFs (ZIP)'}
            </button>
          </div>
        </div>

        {/* Summary Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/70">
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Total Cards</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {cards.length}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Cards Per Row</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {layoutResult.valid ? layoutResult.columns : 0}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Rows Per Page</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {layoutResult.valid ? layoutResult.rows : 0}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Cards Per Page</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-blue-700 mt-0.5">
              {layoutResult.valid ? layoutResult.cardsPerPage : 0}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Total PDF Pages</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
              {cards.length > 0 && layoutResult.valid ? layoutResult.totalPages : 0}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] font-medium text-slate-500">Card Dimensions</div>
            <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-1.5 whitespace-nowrap">
              {formatCm(settings.cardWidthCm)} × {formatCm(settings.cardHeightCm)} cm
              {layoutResult.appliedRotation === 90 && (
                <span className="ml-1 text-[11px] font-sans font-medium text-blue-600">
                  (90°)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Print Instruction + Zoom Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 border-b border-slate-200 bg-blue-50/50 text-xs text-slate-700">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <Printer className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>PRINT AT ACTUAL SIZE / 100% SCALE. DISABLE FIT TO PAGE.</span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md p-0.5">
              <button
                type="button"
                onClick={handleZoomOut}
                title="Zoom out"
                aria-label="Zoom out preview"
                className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] tabular-nums text-slate-700 px-1.5 min-w-[44px] text-center">
                {zoomMode === 'fit' ? 'Fit' : `${zoomMode}%`}
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                title="Zoom in"
                aria-label="Zoom in preview"
                className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomMode('fit')}
                title="Fit to preview"
                aria-label="Fit preview to screen"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                  zoomMode === 'fit'
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Maximize2 className="w-3 h-3" />
                Fit
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showMarginOverlay}
                onChange={(e) => setShowMarginOverlay(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
              />
              <Eye className="w-3 h-3 text-slate-500" />
              Margin Guide
            </label>
          </div>
        </div>

        {/* Live Paper Sheet Canvas */}
        <div className="drafting-surface p-6 sm:p-10 flex flex-col items-center gap-6 min-h-[440px] overflow-x-auto">
          {!layoutResult.valid ? (
            <div className="my-auto max-w-md bg-white border border-red-200 rounded-xl p-6 text-center space-y-2 shadow-sm">
              <AlertCircle className="w-6 h-6 text-red-500 mx-auto" />
              <p className="text-sm font-semibold text-slate-900">Cannot generate print preview</p>
              <p className="text-xs text-slate-600 leading-relaxed">{layoutResult.errorMessage}</p>
            </div>
          ) : (
            <>
              <div className="w-full flex justify-center overflow-x-auto pb-2">
                <div
                  className="relative bg-white paper-shadow ring-1 ring-slate-900/5 overflow-hidden shrink-0"
                  style={{ ...resolvedWidthStyle, aspectRatio: paperAspect }}
                  aria-label={`${settings.paperSize} ${settings.orientation} preview page ${currentPage} of ${totalPages}`}
                >
                  {showMarginOverlay && (
                    <div
                      className="pointer-events-none absolute border border-dashed border-blue-300/80"
                      style={{
                        left: `${marginLeftPct}%`,
                        top: `${marginTopPct}%`,
                        width: `${availWPct}%`,
                        height: `${availHPct}%`,
                      }}
                    />
                  )}

                  {layoutResult.pageSlots.map((emptySlot) => (
                    <div
                      key={`slot-bg-${emptySlot.index}`}
                      className="pointer-events-none absolute border border-dashed border-slate-200/90"
                      style={{
                        left: `${(emptySlot.xCm / layoutResult.paperWidthCm) * 100}%`,
                        top: `${(emptySlot.yCm / layoutResult.paperHeightCm) * 100}%`,
                        width: `${(emptySlot.slotWidthCm / layoutResult.paperWidthCm) * 100}%`,
                        height: `${(emptySlot.slotHeightCm / layoutResult.paperHeightCm) * 100}%`,
                      }}
                    />
                  ))}

                  {pageCards.map(({ card, slot }) => {
                    const leftPct = (slot.xCm / layoutResult.paperWidthCm) * 100;
                    const topPct = (slot.yCm / layoutResult.paperHeightCm) * 100;
                    const wPct = (slot.slotWidthCm / layoutResult.paperWidthCm) * 100;
                    const hPct = (slot.slotHeightCm / layoutResult.paperHeightCm) * 100;

                    return (
                      <div
                        key={card.id}
                        className="absolute overflow-hidden bg-white"
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          width: `${wPct}%`,
                          height: `${hPct}%`,
                        }}
                      >
                        {slot.rotated ? (
                          <div className="relative w-full h-full flex items-center justify-center">
                            <div
                              style={{
                                width: `${(slot.cardWidthCm / slot.slotWidthCm) * 100}%`,
                                height: `${(slot.cardHeightCm / slot.slotHeightCm) * 100}%`,
                                transform: 'rotate(90deg)',
                                flexShrink: 0,
                              }}
                            >
                              <SkillCard
                                card={card}
                                footer={footer}
                                cardWidthCm={slot.cardWidthCm}
                                cardHeightCm={slot.cardHeightCm}
                              />
                            </div>
                          </div>
                        ) : (
                          <SkillCard
                            card={card}
                            footer={footer}
                            cardWidthCm={slot.cardWidthCm}
                            cardHeightCm={slot.cardHeightCm}
                          />
                        )}

                        {settings.showCutGuides && (
                          <div className="pointer-events-none absolute inset-0 border border-slate-400/60" />
                        )}
                      </div>
                    );
                  })}

                  {cards.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                      <div className="bg-white/95 border border-slate-200 rounded-lg px-4 py-3 shadow-sm">
                        <p className="text-xs font-medium text-slate-700">
                          {layoutResult.cardsPerPage} card slots ready on this {settings.paperSize} page
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Add employees manually or import an Excel file above to populate the sheet.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Pagination Controls */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Previous Page
                </button>

                <span className="text-xs font-medium text-slate-700 tabular-nums px-2 whitespace-nowrap">
                  Page <span className="font-mono font-semibold">{currentPage}</span> of{' '}
                  <span className="font-mono font-semibold">{totalPages}</span>
                  {cards.length > 0 && (
                    <span className="text-slate-500 font-normal ml-2">
                      ({pageCards.length} {pageCards.length === 1 ? 'card' : 'cards'} shown)
                    </span>
                  )}
                </span>

                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
                >
                  Next Page
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
