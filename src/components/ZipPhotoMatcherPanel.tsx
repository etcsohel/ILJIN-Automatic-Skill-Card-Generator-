import React, { useMemo, useRef, useState } from 'react';
import {
  FileArchive,
  Upload,
  RefreshCw,
  Trash2,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  UserCheck,
  Search,
  Loader2,
} from 'lucide-react';
import {
  EmployeeCard,
  PhotoMatchReport,
  PhotoMatchingRule,
  PhotoVaultEntry,
} from '../types/skillCard';

interface ZipPhotoMatcherPanelProps {
  cards: EmployeeCard[];
  vaultEntries: PhotoVaultEntry[];
  matchingRule: PhotoMatchingRule;
  report: PhotoMatchReport | null;
  isProcessing: boolean;
  progress: { current: number; total: number };
  onUploadZip: (file: File) => void;
  onChangeRule: (next: PhotoMatchingRule) => void;
  onRerunMatching: () => void;
  onManualAssign: (vaultEntry: PhotoVaultEntry, cardId: string) => void;
  onRemoveVaultEntry: (vaultId: string) => void;
  onClearVault: () => void;
}

export const ZipPhotoMatcherPanel: React.FC<ZipPhotoMatcherPanelProps> = ({
  cards,
  vaultEntries,
  matchingRule,
  report,
  isProcessing,
  progress,
  onUploadZip,
  onChangeRule,
  onRerunMatching,
  onManualAssign,
  onRemoveVaultEntry,
  onClearVault,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assignTargets, setAssignTargets] = useState<Record<string, string>>({});
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [confirmClearVault, setConfirmClearVault] = useState(false);

  const handleFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.zip')) {
      setError('Please upload a .zip archive containing JPG, JPEG, PNG, or WEBP photographs.');
      return;
    }
    setError(null);
    onUploadZip(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) handleFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const unmatchedEntries = useMemo(() => {
    if (!report) return vaultEntries;
    const unmatchedSet = new Set(report.unmatchedVaultIds);
    return vaultEntries.filter((v) => unmatchedSet.has(v.id));
  }, [vaultEntries, report]);

  const missingPhotoEmployees = useMemo(() => {
    return cards.filter((c) => !c.photoDataUrl && !c.photoBlobKey);
  }, [cards]);

  const assignableEmployees = useMemo(() => {
    const q = employeeFilter.trim().toLowerCase();
    const list = [...cards].sort((a, b) => a.employeeNumber.localeCompare(b.employeeNumber));
    if (!q) return list;
    return list.filter(
      (c) =>
        c.employeeNumber.toLowerCase().includes(q) ||
        c.employeeName.toLowerCase().includes(q)
    );
  }, [cards, employeeFilter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">ZIP Automatic Photo Matching</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload a ZIP of employee photos before or after Excel import. Photos stay stored locally and auto-match by Employee Number.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {vaultEntries.length > 0 && (
            <>
              <button
                type="button"
                disabled={isProcessing}
                onClick={onRerunMatching}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Re-Run Matching
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearVault(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 bg-white text-red-600 hover:bg-red-50 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Vault
              </button>
            </>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".zip,application/zip"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Upload employee photos ZIP archive"
      />

      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-2xl px-6 py-8 text-center transition-all ${
          isDragging
            ? 'border-blue-500 bg-blue-50/70 ring-4 ring-blue-100'
            : 'border-slate-300/90 bg-gradient-to-b from-slate-50/90 to-white hover:border-blue-400'
        }`}
      >
        {isProcessing ? (
          <div className="space-y-2 py-2">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-900">
              Extracting &amp; matching photos...
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {progress.current} / {progress.total} files processed
            </p>
          </div>
        ) : (
          <>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 mx-auto mb-3.5 flex items-center justify-center">
              <FileArchive className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              Drop a ZIP file of employee photographs here
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Accepts JPG, JPEG, PNG, WEBP. Example: <span className="font-mono text-slate-700">ILFTE5022.jpg</span>, <span className="font-mono text-slate-700">SFL0149.png</span>.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white shadow-sm hover:bg-blue-700 transition-all cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {vaultEntries.length > 0 ? 'Upload Additional Photo ZIP' : 'Choose Photo ZIP'}
            </button>
          </>
        )}
      </div>

      {error && (
        <div
          className="flex items-start gap-2 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Matching Rule Configuration (Exact by default + optional Flexible prefix/suffix) */}
      <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-semibold text-slate-900">Filename Matching Rule</h4>
            <p className="text-[11px] text-slate-500">
              Always ignores file extensions, casing, and outer spaces. Choose strict exact match or strip prefixes/suffixes.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 shrink-0">
            <button
              type="button"
              onClick={() => onChangeRule({ ...matchingRule, mode: 'exact' })}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                matchingRule.mode === 'exact'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Exact Emp. No.
            </button>
            <button
              type="button"
              onClick={() => onChangeRule({ ...matchingRule, mode: 'flexible' })}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                matchingRule.mode === 'flexible'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Prefix / Suffix Rule
            </button>
          </div>
        </div>

        {matchingRule.mode === 'flexible' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div className="space-y-1">
              <label htmlFor="strip-prefix" className="block text-[11px] font-medium text-slate-700">
                Strip Prefix (e.g., EMP_)
              </label>
              <input
                id="strip-prefix"
                type="text"
                value={matchingRule.stripPrefix}
                onChange={(e) =>
                  onChangeRule({ ...matchingRule, stripPrefix: e.target.value })
                }
                placeholder="Optional prefix"
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-300 bg-white text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="strip-suffix" className="block text-[11px] font-medium text-slate-700">
                Strip Suffix (e.g., _photo)
              </label>
              <input
                id="strip-suffix"
                type="text"
                value={matchingRule.stripSuffix}
                onChange={(e) =>
                  onChangeRule({ ...matchingRule, stripSuffix: e.target.value })
                }
                placeholder="Optional suffix"
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-300 bg-white text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="split-delim" className="block text-[11px] font-medium text-slate-700">
                Take Before Delimiter (e.g., _)
              </label>
              <input
                id="split-delim"
                type="text"
                value={matchingRule.splitDelimiter}
                onChange={(e) =>
                  onChangeRule({ ...matchingRule, splitDelimiter: e.target.value })
                }
                placeholder="Optional separator"
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-300 bg-white text-slate-900"
              />
            </div>
          </div>
        )}

        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={matchingRule.allowOverwriteManual}
            onChange={(e) =>
              onChangeRule({ ...matchingRule, allowOverwriteManual: e.target.checked })
            }
            className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
          />
          Allow ZIP auto-match to overwrite manually uploaded photographs
        </label>
      </div>

      {/* Photo Matching Report */}
      {(report || vaultEntries.length > 0) && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-px bg-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-white px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">Photos Found</div>
              <div className="text-base font-mono font-semibold tabular-nums text-slate-900">
                {report?.totalFound ?? vaultEntries.length}
              </div>
            </div>
            <div className="bg-white px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">Matched</div>
              <div className="text-base font-mono font-semibold tabular-nums text-emerald-700">
                {report ? vaultEntries.length - report.unmatchedVaultIds.length : 0}
              </div>
            </div>
            <div className="bg-white px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">Unmatched Photos</div>
              <div className="text-base font-mono font-semibold tabular-nums text-amber-700">
                {unmatchedEntries.length}
              </div>
            </div>
            <div className="bg-white px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">Missing Photos</div>
              <div className="text-base font-mono font-semibold tabular-nums text-slate-900">
                {missingPhotoEmployees.length}
              </div>
            </div>
            <div className="bg-white px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">Duplicate Files</div>
              <div className="text-base font-mono font-semibold tabular-nums text-amber-700">
                {report?.duplicateFilenames.length ?? 0}
              </div>
            </div>
            <div className="bg-white px-3.5 py-2.5">
              <div className="text-[11px] text-slate-500">Invalid Files</div>
              <div className="text-base font-mono font-semibold tabular-nums text-red-700">
                {report?.invalidFiles.length ?? 0}
              </div>
            </div>
          </div>

          {/* Warnings for duplicates, invalid files, ambiguous filenames, or skipped manual photos */}
          {report &&
            (report.duplicateFilenames.length > 0 ||
              report.invalidFiles.length > 0 ||
              report.ambiguousMatches.length > 0 ||
              report.skippedManualCount > 0) && (
              <div className="space-y-2">
                {report.skippedManualCount > 0 && (
                  <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
                    <span>
                      Preserved <strong>{report.skippedManualCount}</strong> manually uploaded employee{' '}
                      {report.skippedManualCount === 1 ? 'photo' : 'photos'} (overwrite protection is enabled).
                    </span>
                  </div>
                )}
                {report.duplicateFilenames.length > 0 && (
                  <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Duplicate filename stems detected: {report.duplicateFilenames.join(', ')}. Ambiguous files are held for manual assignment.
                    </span>
                  </div>
                )}
                {report.ambiguousMatches.length > 0 && (
                  <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Ambiguous matches skipped automatically:{' '}
                      {report.ambiguousMatches.map((a) => a.filename).join(', ')}. Assign them manually below.
                    </span>
                  </div>
                )}
                {report.invalidFiles.length > 0 && (
                  <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <span className="font-medium">Skipped unsupported/invalid files:</span>
                      <ul className="list-disc list-inside">
                        {report.invalidFiles.slice(0, 8).map((inv, idx) => (
                          <li key={`${inv.filename}-${idx}`}>
                            <span className="font-mono">{inv.filename}</span> — {inv.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Unmatched Photo Manual Assignment Grid */}
          {unmatchedEntries.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-slate-900">
                    Unmatched Photographs ({unmatchedEntries.length})
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    These photos are saved in your browser vault. Import matching Excel rows anytime or assign them manually below.
                  </p>
                </div>
                {cards.length > 0 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={employeeFilter}
                      onChange={(e) => setEmployeeFilter(e.target.value)}
                      placeholder="Filter employee list..."
                      className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-slate-300 bg-white w-48"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {unmatchedEntries.slice(0, 60).map((entry) => {
                  const chosenId = assignTargets[entry.id] || '';
                  return (
                    <div
                      key={entry.id}
                      className="flex gap-3 p-3 rounded-lg border border-slate-200 bg-white items-start"
                    >
                      <div className="w-14 h-16 rounded border border-slate-200 bg-slate-100 overflow-hidden shrink-0">
                        {entry.previewUrl ? (
                          <img
                            src={entry.previewUrl}
                            alt={entry.originalFilename}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400">
                            N/A
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-start justify-between gap-1">
                          <p
                            className="text-xs font-mono font-medium text-slate-900 truncate"
                            title={entry.originalFilename}
                          >
                            {entry.originalFilename}
                          </p>
                          <button
                            type="button"
                            onClick={() => onRemoveVaultEntry(entry.id)}
                            title="Remove photo from vault"
                            aria-label={`Remove ${entry.originalFilename}`}
                            className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {cards.length > 0 ? (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={chosenId}
                              onChange={(e) =>
                                setAssignTargets((prev) => ({ ...prev, [entry.id]: e.target.value }))
                              }
                              aria-label={`Assign ${entry.originalFilename} to employee`}
                              className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded border border-slate-300 bg-white text-slate-800 cursor-pointer"
                            >
                              <option value="">Select employee...</option>
                              {assignableEmployees.map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.employeeNumber} — {emp.employeeName}
                                  {emp.photoDataUrl ? ' (has photo)' : ''}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!chosenId}
                              onClick={() => {
                                if (!chosenId) return;
                                onManualAssign(entry, chosenId);
                                setAssignTargets((prev) => {
                                  const next = { ...prev };
                                  delete next[entry.id];
                                  return next;
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer shrink-0"
                            >
                              <UserCheck className="w-3 h-3" />
                              Assign
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500">
                            Waiting for matching employee record.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {unmatchedEntries.length > 60 && (
                <p className="text-[11px] text-slate-500">
                  Showing first 60 of {unmatchedEntries.length} unmatched photos. All remain stored in your browser vault for auto-matching.
                </p>
              )}
            </div>
          )}

          {/* Employees Missing Photographs Summary */}
          {missingPhotoEmployees.length > 0 && (
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-slate-800">
                Employees without photographs ({missingPhotoEmployees.length}):
              </p>
              <p className="text-[11px] font-mono text-slate-600 leading-relaxed">
                {missingPhotoEmployees
                  .slice(0, 25)
                  .map((e) => `${e.employeeNumber} (${e.employeeName})`)
                  .join(', ')}
                {missingPhotoEmployees.length > 25
                  ? `, and ${missingPhotoEmployees.length - 25} more`
                  : ''}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Clear Vault Confirmation Dialog */}
      {confirmClearVault && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm clear photo vault"
        >
          <div className="w-full max-w-sm bg-white rounded-xl border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-red-50 text-red-600 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Clear Photo Vault?</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Removes all {vaultEntries.length} unmatched/cached ZIP images from the vault. Photos already assigned to employee cards will remain intact.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearVault(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearVault();
                  setConfirmClearVault(false);
                }}
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              >
                Clear Vault
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
