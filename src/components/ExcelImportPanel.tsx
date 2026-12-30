import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  RefreshCw,
} from 'lucide-react';
import {
  DuplicateImportMode,
  EXCEL_COLUMNS,
  EmployeeCard,
  ExcelFieldKey,
} from '../types/skillCard';
import {
  ColumnMapping,
  ParsedSheetData,
  ParsedWorkbook,
  ValidatedExcelRow,
  autoMapHeaders,
  downloadExcelTemplate,
  exportInvalidRowsCsv,
  extractSheetData,
  parseExcelFile,
  validateExcelRows,
} from '../utils/excelParser';

interface ExcelImportPanelProps {
  existingCards: EmployeeCard[];
  onConfirmImport: (
    rows: ValidatedExcelRow[],
    duplicateMode: DuplicateImportMode,
    replaceManualPhotos: boolean
  ) => void;
}

type RowFilter = 'all' | 'valid' | 'duplicate' | 'invalid';

export const ExcelImportPanel: React.FC<ExcelImportPanelProps> = ({
  existingCards,
  onConfirmImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [workbookState, setWorkbookState] = useState<ParsedWorkbook | null>(null);
  const [activeSheet, setActiveSheet] = useState<string>('');
  const [sheetData, setSheetData] = useState<ParsedSheetData | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [showMapping, setShowMapping] = useState(false);

  // Per user's confirmed choice: default duplicate handling is UPDATE existing records & keep photos
  const [duplicateMode, setDuplicateMode] = useState<DuplicateImportMode>('update');
  const [replaceManualPhotos, setReplaceManualPhotos] = useState(false);
  const [rowFilter, setRowFilter] = useState<RowFilter>('all');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSheet = (wb: ParsedWorkbook, sheetName: string) => {
    const data = extractSheetData(wb.workbook, sheetName);
    const autoMap = autoMapHeaders(data.headers);
    setActiveSheet(sheetName);
    setSheetData(data);
    setMapping(autoMap);
    const missingRequired = !autoMap.employeeNumber || !autoMap.employeeName;
    setShowMapping(missingRequired);
    setRowFilter('all');
  };

  const handleFile = async (file: File) => {
    setIsLoading(true);
    setError(null);
    try {
      const parsed = await parseExcelFile(file);
      setWorkbookState(parsed);
      loadSheet(parsed, parsed.sheetNames[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse spreadsheet file.');
      setWorkbookState(null);
      setSheetData(null);
      setMapping(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void handleFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const validatedRows = useMemo(() => {
    if (!sheetData || !mapping) return [];
    return validateExcelRows(sheetData.rows, mapping, existingCards);
  }, [sheetData, mapping, existingCards]);

  const counts = useMemo(() => {
    const total = validatedRows.length;
    const valid = validatedRows.filter((r) => r.valid).length;
    const invalid = validatedRows.filter((r) => !r.valid).length;
    const duplicates = validatedRows.filter((r) => r.isDuplicate).length;
    return { total, valid, invalid, duplicates };
  }, [validatedRows]);

  const displayedRows = useMemo(() => {
    if (rowFilter === 'valid') return validatedRows.filter((r) => r.valid);
    if (rowFilter === 'invalid') return validatedRows.filter((r) => !r.valid);
    if (rowFilter === 'duplicate') return validatedRows.filter((r) => r.isDuplicate);
    return validatedRows;
  }, [validatedRows, rowFilter]);

  const clearImport = () => {
    setWorkbookState(null);
    setActiveSheet('');
    setSheetData(null);
    setMapping(null);
    setError(null);
    setShowMapping(false);
  };

  const handleConfirm = () => {
    const validOnly = validatedRows.filter((r) => r.valid);
    if (validOnly.length === 0) return;
    onConfirmImport(validOnly, duplicateMode, replaceManualPhotos);
    clearImport();
  };

  const updateMapping = (key: ExcelFieldKey, headerName: string) => {
    if (!mapping) return;
    setMapping({ ...mapping, [key]: headerName });
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar: Download Template & Upload */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Excel Bulk Import</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload .xlsx, .xls, or .csv files. Flexible column names and Excel serial dates are detected automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadExcelTemplate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-blue-600" />
          Download Excel Template
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Upload Excel or CSV file"
      />

      {!workbookState ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-2xl px-6 py-10 text-center transition-all ${
            isDragging
              ? 'border-blue-500 bg-blue-50/70 ring-4 ring-blue-100'
              : 'border-slate-300/90 bg-gradient-to-b from-slate-50/90 to-white hover:border-blue-400'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 mx-auto mb-3.5 flex items-center justify-center">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-900">
            {isLoading ? 'Reading spreadsheet...' : 'Drop your Excel or CSV file here'}
          </p>
          <p className="text-xs text-slate-500 mt-1 mb-5 max-w-md mx-auto leading-relaxed">
            Supports <span className="font-mono text-slate-700">.xlsx</span>, <span className="font-mono text-slate-700">.xls</span>, and <span className="font-mono text-slate-700">.csv</span>. Column headers and dates are detected automatically — processed locally in your browser.
          </p>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition-all cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Choose Excel File
          </button>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 mt-5 text-[11px] text-slate-500">
            <span>1. Download template</span>
            <span aria-hidden="true" className="text-slate-300">→</span>
            <span>2. Review &amp; validate rows</span>
            <span aria-hidden="true" className="text-slate-300">→</span>
            <span>3. Confirm bulk import</span>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Loaded Workbook Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg border border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">{workbookState.fileName}</p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {counts.total} data rows detected
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {workbookState.sheetNames.length > 1 && (
                <select
                  value={activeSheet}
                  onChange={(e) => loadSheet(workbookState, e.target.value)}
                  aria-label="Select worksheet"
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-300 bg-white text-slate-800 cursor-pointer"
                >
                  {workbookState.sheetNames.map((name) => (
                    <option key={name} value={name}>
                      Sheet: {name}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setShowMapping((s) => !s)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3 h-3" />
                {showMapping ? 'Hide Column Mapping' : 'Column Mapping'}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Replace File
              </button>

              <button
                type="button"
                onClick={clearImport}
                aria-label="Cancel import"
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Automatic / Manual Column Mapping Grid */}
          {showMapping && mapping && sheetData && (
            <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-900">
                  Column Mapping (Auto-detected — adjust if needed)
                </h4>
                <button
                  type="button"
                  onClick={() => setMapping(autoMapHeaders(sheetData.headers))}
                  className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  Re-run Auto Map
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {EXCEL_COLUMNS.map((col) => {
                  const missingReq = col.required && !mapping[col.key];
                  return (
                    <div key={col.key} className="space-y-1">
                      <label className="block text-[11px] font-medium text-slate-700">
                        {col.label}{' '}
                        {col.required && <span className="text-red-500">*</span>}
                      </label>
                      <select
                        value={mapping[col.key] || ''}
                        onChange={(e) => updateMapping(col.key, e.target.value)}
                        className={`w-full px-2.5 py-1.5 text-xs rounded-md border cursor-pointer ${
                          missingReq
                            ? 'border-red-400 bg-red-50/40'
                            : mapping[col.key]
                            ? 'border-emerald-300 bg-white'
                            : 'border-slate-300 bg-slate-50 text-slate-500'
                        }`}
                      >
                        <option value="">— Not Mapped —</option>
                        {sheetData.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Validation Summary & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              {(
                [
                  { id: 'all', label: `All (${counts.total})` },
                  { id: 'valid', label: `Valid (${counts.valid})` },
                  { id: 'duplicate', label: `Duplicates (${counts.duplicates})` },
                  { id: 'invalid', label: `Invalid (${counts.invalid})` },
                ] as { id: RowFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRowFilter(tab.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    rowFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {counts.invalid > 0 && (
              <button
                type="button"
                onClick={() => exportInvalidRowsCsv(validatedRows.filter((r) => !r.valid))}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Invalid Rows CSV
              </button>
            )}
          </div>

          {/* Preview Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 z-10">
                  <tr>
                    <th className="py-2 pl-3 pr-2 w-16">Row</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 px-2">Emp_No</th>
                    <th className="py-2 px-2">Emp_Name</th>
                    <th className="py-2 px-2">Prod_Line</th>
                    <th className="py-2 px-2">Issue Date</th>
                    <th className="py-2 px-2">Skills</th>
                    <th className="py-2 pl-2 pr-3">Notes / Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {displayedRows.slice(0, 120).map((row) => {
                    const skillPairs = Object.entries(row.parsed.skills).filter(([, v]) => Boolean(v));
                    return (
                      <tr
                        key={row.excelRowNumber}
                        className={
                          !row.valid
                            ? 'bg-red-50/40'
                            : row.isDuplicate
                            ? 'bg-amber-50/40'
                            : 'hover:bg-slate-50'
                        }
                      >
                        <td className="py-2 pl-3 pr-2 font-mono text-slate-500 tabular-nums">
                          #{row.excelRowNumber}
                        </td>
                        <td className="py-2 px-2 whitespace-nowrap">
                          {!row.valid ? (
                            <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                              <AlertCircle className="w-3.5 h-3.5" />
                              Invalid
                            </span>
                          ) : row.isDuplicate ? (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Duplicate
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Valid
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 font-mono font-medium text-slate-900 whitespace-nowrap">
                          {row.parsed.employeeNumber || '—'}
                        </td>
                        <td className="py-2 px-2 text-slate-800 whitespace-nowrap">
                          {row.parsed.employeeName || '—'}
                        </td>
                        <td className="py-2 px-2 text-slate-600 whitespace-nowrap">
                          {row.parsed.productionLine || '—'}
                        </td>
                        <td className="py-2 px-2 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {row.parsed.issueDate || '—'}
                        </td>
                        <td className="py-2 px-2 font-mono text-slate-600 tabular-nums whitespace-nowrap">
                          {skillPairs.length > 0 ? `${skillPairs.length} set` : '0'}
                        </td>
                        <td className="py-2 pl-2 pr-3 text-[11px] leading-snug">
                          {row.errors.length > 0 && (
                            <span className="text-red-700 font-medium">
                              {row.errors.join('; ')}
                            </span>
                          )}
                          {row.warnings.length > 0 && (
                            <span className={`text-amber-700 ${row.errors.length ? ' ml-1' : ''}`}>
                              {row.warnings.join('; ')}
                            </span>
                          )}
                          {row.valid && row.isDuplicate && row.warnings.length === 0 && (
                            <span className="text-amber-700">
                              Matches existing card ({row.parsed.employeeNumber})
                            </span>
                          )}
                          {row.valid && !row.isDuplicate && row.warnings.length === 0 && (
                            <span className="text-slate-400">Ready</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {displayedRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-500">
                        No rows match this filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {displayedRows.length > 120 && (
              <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
                Showing first 120 of {displayedRows.length} rows in preview. All valid rows will be imported.
              </div>
            )}
          </div>

          {/* Duplicate Strategy & Confirm Action */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-lg border border-slate-200 bg-slate-50">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label htmlFor="dup-mode" className="font-semibold text-slate-700">
                  Duplicate Handling:
                </label>
                <select
                  id="dup-mode"
                  value={duplicateMode}
                  onChange={(e) => setDuplicateMode(e.target.value as DuplicateImportMode)}
                  className="px-2.5 py-1.5 text-xs rounded-md border border-slate-300 bg-white text-slate-900 cursor-pointer"
                >
                  <option value="update">Update Existing Records (Keep Photos)</option>
                  <option value="skip">Skip Existing Records</option>
                  <option value="new">Import as New Records</option>
                </select>
              </div>
              {duplicateMode === 'update' && (
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={replaceManualPhotos}
                    onChange={(e) => setReplaceManualPhotos(e.target.checked)}
                    className="w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer"
                  />
                  Allow matching ZIP photo to replace manually assigned photos when updating
                </label>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={clearImport}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={counts.valid === 0}
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Confirm Import ({counts.valid} Valid)
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          className="flex items-start gap-2 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
