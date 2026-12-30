import React, { useRef, useState } from 'react';
import { RotateCcw, AlertCircle, Upload, CheckCircle2, ChevronDown } from 'lucide-react';
import {
  CardRotationMode,
  DEFAULT_FOOTER_SETTINGS,
  DEFAULT_LOGO_PATH,
  DocumentFooterSettings,
  PAPER_DIMENSIONS,
  PageOrientation,
  PaperSizeKey,
  PrintLayoutSettings,
} from '../types/skillCard';
import { CardLayoutResult, formatCm } from '../utils/layoutCalculator';
import { readFileAsOptimizedDataUrl } from '../utils/imageUtils';

interface LayoutSettingsProps {
  settings: PrintLayoutSettings;
  footer: DocumentFooterSettings;
  layoutResult: CardLayoutResult;
  onChangeSettings: (next: PrintLayoutSettings) => void;
  onChangeFooter: (next: DocumentFooterSettings) => void;
  onResetSettings: () => void;
}

export const LayoutSettings: React.FC<LayoutSettingsProps> = ({
  settings,
  footer,
  layoutResult,
  onChangeSettings,
  onChangeFooter,
  onResetSettings,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [isFooterOpen, setIsFooterOpen] = useState(false);

  const updateNumber = (key: keyof PrintLayoutSettings, raw: string) => {
    const parsed = parseFloat(raw);
    onChangeSettings({
      ...settings,
      [key]: Number.isNaN(parsed) ? 0 : parsed,
    });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLogoError('Please choose a valid PNG, JPG, or WEBP logo image.');
      return;
    }
    try {
      const dataUrl = await readFileAsOptimizedDataUrl(file, 1000);
      onChangeFooter({ ...footer, logoDataUrl: dataUrl });
      setLogoError(null);
    } catch {
      setLogoError('Failed to load the selected logo file.');
    }
  };

  return (
    <section id="settings" className="scroll-mt-20 space-y-4">
      {/* 1. Collapsible Print Layout Settings (collapsed by default) */}
      <div className="studio-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setIsPrintOpen((prev) => !prev)}
          aria-expanded={isPrintOpen}
          aria-controls="print-layout-panel"
          className="w-full flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-50/50 hover:bg-slate-50 transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-xs font-semibold text-blue-600 tabular-nums shrink-0">03</span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 leading-tight">Print Layout Settings</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize card dimensions, spacing, margins, paper size, and rotation.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 ml-auto shrink-0">
            {!layoutResult.valid ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
                <AlertCircle className="w-3.5 h-3.5" />
                Layout error
              </span>
            ) : (
              <span className="hidden sm:inline text-xs text-slate-500 font-mono tabular-nums">
                {formatCm(settings.cardWidthCm)} × {formatCm(settings.cardHeightCm)} cm · {settings.paperSize}{' '}
                {settings.orientation} · {layoutResult.cardsPerPage}/page
              </span>
            )}
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                isPrintOpen ? 'rotate-180 text-blue-600' : ''
              }`}
            />
          </div>
        </button>

        {isPrintOpen && (
          <div id="print-layout-panel" className="p-6 space-y-6 border-t border-slate-200/80">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onResetSettings}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset to Default Settings
              </button>
            </div>
          {/* Validation / Optimization Banner */}
          {!layoutResult.valid ? (
            <div
              className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{layoutResult.errorMessage}</span>
            </div>
          ) : settings.rotationMode === 'auto' && layoutResult.optimizedFromComparison ? (
            <div className="flex items-start gap-2.5 px-4 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
              <span>
                Auto Optimize selected <strong>{layoutResult.appliedRotation}° rotation</strong> to fit{' '}
                <strong className="tabular-nums">{layoutResult.cardsPerPage}</strong> cards per page
                (0° fits <span className="tabular-nums">{layoutResult.normalCapacity}</span>, 90° fits{' '}
                <span className="tabular-nums">{layoutResult.rotatedCapacity}</span>).
              </span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Group 1: Card Dimensions & Spacing */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Card Size &amp; Gaps (cm)
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="card-width" className="block text-xs font-medium text-slate-700">
                    Card Width
                  </label>
                  <div className="relative">
                    <input
                      id="card-width"
                      type="number"
                      step="0.1"
                      min="1"
                      max="50"
                      value={settings.cardWidthCm}
                      onChange={(e) => updateNumber('cardWidthCm', e.target.value)}
                      className="w-full px-3 py-2 pr-9 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                      cm
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="card-height" className="block text-xs font-medium text-slate-700">
                    Card Height
                  </label>
                  <div className="relative">
                    <input
                      id="card-height"
                      type="number"
                      step="0.1"
                      min="1"
                      max="50"
                      value={settings.cardHeightCm}
                      onChange={(e) => updateNumber('cardHeightCm', e.target.value)}
                      className="w-full px-3 py-2 pr-9 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                      cm
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="gap-h" className="block text-xs font-medium text-slate-700">
                    Horizontal Gap
                  </label>
                  <div className="relative">
                    <input
                      id="gap-h"
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={settings.horizontalGapCm}
                      onChange={(e) => updateNumber('horizontalGapCm', e.target.value)}
                      className="w-full px-3 py-2 pr-9 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                      cm
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="gap-v" className="block text-xs font-medium text-slate-700">
                    Vertical Gap
                  </label>
                  <div className="relative">
                    <input
                      id="gap-v"
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={settings.verticalGapCm}
                      onChange={(e) => updateNumber('verticalGapCm', e.target.value)}
                      className="w-full px-3 py-2 pr-9 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                      cm
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Group 2: Page Margins */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Page Margins (cm)
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="margin-top" className="block text-xs font-medium text-slate-700">
                    Top
                  </label>
                  <div className="relative">
                    <input
                      id="margin-top"
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={settings.marginTopCm}
                      onChange={(e) => updateNumber('marginTopCm', e.target.value)}
                      className="w-full px-3 py-2 pr-9 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                      cm
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="margin-bottom" className="block text-xs font-medium text-slate-700">
                    Bottom
                  </label>
                  <div className="relative">
                    <input
                      id="margin-bottom"
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={settings.marginBottomCm}
                      onChange={(e) => updateNumber('marginBottomCm', e.target.value)}
                      className="w-full px-3 py-2 pr-9 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                      cm
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="margin-left" className="block text-xs font-medium text-slate-700">
                    Left
                  </label>
                  <div className="relative">
                    <input
                      id="margin-left"
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={settings.marginLeftCm}
                      onChange={(e) => updateNumber('marginLeftCm', e.target.value)}
                      className="w-full px-3 py-2 pr-9 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                      cm
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="margin-right" className="block text-xs font-medium text-slate-700">
                    Right
                  </label>
                  <div className="relative">
                    <input
                      id="margin-right"
                      type="number"
                      step="0.1"
                      min="0"
                      max="10"
                      value={settings.marginRightCm}
                      onChange={(e) => updateNumber('marginRightCm', e.target.value)}
                      className="w-full px-3 py-2 pr-9 text-sm font-mono tabular-nums rounded-lg border border-slate-300 bg-white text-slate-900 hover:border-slate-400"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                      cm
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Group 3: Paper & Rotation Options */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Paper &amp; Rotation
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="paper-size" className="block text-xs font-medium text-slate-700">
                    Paper Size
                  </label>
                  <select
                    id="paper-size"
                    value={settings.paperSize}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        paperSize: e.target.value as PaperSizeKey,
                      })
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 cursor-pointer"
                  >
                    {(Object.keys(PAPER_DIMENSIONS) as PaperSizeKey[]).map((key) => (
                      <option key={key} value={key}>
                        {PAPER_DIMENSIONS[key].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="paper-orientation" className="block text-xs font-medium text-slate-700">
                    Orientation
                  </label>
                  <select
                    id="paper-orientation"
                    value={settings.orientation}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        orientation: e.target.value as PageOrientation,
                      })
                    }
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white text-slate-900 cursor-pointer"
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <span className="block text-xs font-medium text-slate-700">Card Rotation</span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                  {(
                    [
                      { value: '0', label: '0° Only' },
                      { value: '90', label: '90° Only' },
                      { value: 'auto', label: 'Auto Opt.' },
                    ] as { value: CardRotationMode; label: string }[]
                  ).map((mode) => (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          rotationMode: mode.value,
                          autoOptimize: mode.value === 'auto',
                        })
                      }
                      className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        settings.rotationMode === mode.value
                          ? 'bg-white text-blue-700 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settings.showCutGuides}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, showCutGuides: e.target.checked })
                  }
                  className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                />
                <span>Include subtle corner cut marks in PDF</span>
              </label>
            </div>
          </div>
          </div>
        )}
      </div>

      {/* 2. Collapsible Card Template Footer & Logo (collapsed by default) */}
      <div className="studio-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setIsFooterOpen((prev) => !prev)}
          aria-expanded={isFooterOpen}
          aria-controls="card-footer-logo-panel"
          className="w-full flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-50/50 hover:bg-slate-50 transition-colors text-left cursor-pointer"
        >
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 leading-tight">
              Card Template Footer &amp; Logo
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Edit document number, issue date, revision date, company name, or upload a custom logo.
            </p>
          </div>

          <div className="flex items-center gap-3 ml-auto shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 font-mono">
              {footer.docNo} · {footer.issueDate}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                isFooterOpen ? 'rotate-180 text-blue-600' : ''
              }`}
            />
          </div>
        </button>

        {isFooterOpen && (
          <div id="card-footer-logo-panel" className="p-6 space-y-4 border-t border-slate-200/80">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onChangeFooter(DEFAULT_FOOTER_SETTINGS)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                Restore Original Footer &amp; Logo
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div className="space-y-1">
                <label htmlFor="footer-doc-no" className="block text-xs font-medium text-slate-700">
                  Doc No.
                </label>
                <input
                  id="footer-doc-no"
                  type="text"
                  value={footer.docNo}
                  onChange={(e) => onChangeFooter({ ...footer, docNo: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="footer-issue-date" className="block text-xs font-medium text-slate-700">
                  Issue Date
                </label>
                <input
                  id="footer-issue-date"
                  type="text"
                  value={footer.issueDate}
                  onChange={(e) => onChangeFooter({ ...footer, issueDate: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="footer-rev" className="block text-xs font-medium text-slate-700">
                  Rev.No./Date
                </label>
                <input
                  id="footer-rev"
                  type="text"
                  value={footer.revNoDate}
                  onChange={(e) => onChangeFooter({ ...footer, revNoDate: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="footer-company" className="block text-xs font-medium text-slate-700">
                  Company Line
                </label>
                <input
                  id="footer-company"
                  type="text"
                  value={footer.companyName}
                  onChange={(e) => onChangeFooter({ ...footer, companyName: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <span className="block text-xs font-medium text-slate-700">Card Logo</span>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="sr-only"
                  aria-label="Upload custom card logo"
                />
                <div className="flex items-center gap-2">
                  <div className="h-8 w-16 rounded border border-slate-200 bg-white px-1 flex items-center justify-center shrink-0">
                    <img
                      src={footer.logoDataUrl || DEFAULT_LOGO_PATH}
                      alt="Card logo"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3 h-3" />
                    Upload
                  </button>
                </div>
                {logoError && <p className="text-[11px] text-red-600">{logoError}</p>}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
