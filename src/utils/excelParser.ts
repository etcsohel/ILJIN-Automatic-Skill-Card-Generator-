import * as XLSX from 'xlsx';
import {
  EXCEL_COLUMNS,
  EmployeeCard,
  ExcelFieldKey,
  GenderValue,
  SkillLevelValue,
  SkillMap,
  createEmptySkills,
} from '../types/skillCard';

export type ColumnMapping = Record<ExcelFieldKey, string>;

export interface RawExcelRow {
  excelRowNumber: number;
  cells: Record<string, unknown>;
}

export interface ParsedWorkbook {
  fileName: string;
  sheetNames: string[];
  workbook: XLSX.WorkBook;
}

export interface ParsedSheetData {
  sheetName: string;
  headers: string[];
  rows: RawExcelRow[];
}

export interface ValidatedExcelRow {
  excelRowNumber: number;
  valid: boolean;
  errors: string[];
  warnings: string[];
  isDuplicate: boolean;
  existingCardId: string | null;
  parsed: {
    employeeNumber: string;
    employeeName: string;
    productionLine: string;
    gender: GenderValue;
    issueDate: string;
    issuedBy: string;
    skillRevisionNumber: string;
    skillRevisionDate: string;
    skills: SkillMap;
  };
  rawCells: Record<string, unknown>;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Generates and downloads a formatted two-worksheet Excel template
 * ("Employee Data" and "Instructions") with two clearly labeled example rows.
 */
export function downloadExcelTemplate(): void {
  const wb = XLSX.utils.book_new();

  const headers = EXCEL_COLUMNS.map((c) => c.templateHeader);

  const exampleRow1 = [
    'ILFTE5022',
    'SOHEL RANA',
    'SMT Line -1',
    'Male',
    '23/06/2026',
    'JAYAMANI',
    '04',
    '23/06/2026',
    '',
    '',
    '',
    'L3',
    'L3',
    'L3',
    '',
    '',
    '',
  ];

  const exampleRow2 = [
    'SFL0149',
    'ARJUN KUMAR',
    'SMT Line -2',
    'Male',
    '24/06/2026',
    'JAYAMANI',
    '02',
    '24/06/2026',
    'L2',
    'L3',
    'L2',
    'L4',
    'L3',
    'L3',
    'L1',
    'L2',
    'L4',
  ];

  const wsData = XLSX.utils.aoa_to_sheet([headers, exampleRow1, exampleRow2]);
  wsData['!cols'] = [
    { wch: 14 }, // Emp_No
    { wch: 24 }, // Emp_Name
    { wch: 16 }, // Prod_Line
    { wch: 10 }, // Gender
    { wch: 14 }, // Issue_Date
    { wch: 16 }, // Issued_By
    { wch: 13 }, // Revision_No
    { wch: 14 }, // Revision_Date
    { wch: 16 }, // LASER_BARCODE
    { wch: 11 }, // PRINTER
    { wch: 9 },  // SPI
    { wch: 13 }, // PICK_PLACE
    { wch: 11 }, // PRE_AOI
    { wch: 11 }, // POST_AOI
    { wch: 16 }, // IC_PROGRAMMING
    { wch: 19 }, // MANUAL_PLACEMENT
    { wch: 19 }, // VISUAL_INSPECTION
  ];
  wsData['!freeze'] = { xSplit: 0, ySplit: 1 };

  const instructionsRows = [
    ['ILJIN Skill Card Generator — Excel Import Instructions'],
    [''],
    ['Column Name', 'Required', 'Allowed Values / Format', 'Description'],
    ['Emp_No', 'Yes', 'Text (e.g., ILFTE5022)', 'Unique employee number. Also used to match ZIP photos (e.g., ILFTE5022.jpg).'],
    ['Emp_Name', 'Yes', 'Text', 'Employee full name printed on the card.'],
    ['Prod_Line', 'No', 'Text (e.g., SMT Line -1)', 'Assigned production line name.'],
    ['Gender', 'No', 'Male / Female / Other', 'Optional employee gender.'],
    ['Issue_Date', 'No', 'YYYY-MM-DD or DD/MM/YYYY or Excel date', 'ID Card Issue Date.'],
    ['Issued_By', 'No', 'Text', 'Name of issuing supervisor/authority.'],
    ['Revision_No', 'No', 'Text / Number (e.g., 04)', 'Skill revision number.'],
    ['Revision_Date', 'No', 'YYYY-MM-DD or DD/MM/YYYY or Excel date', 'Skill revision date.'],
    ['LASER_BARCODE', 'No', 'L1, L2, L3, L4, or blank', 'LASER & BARCODE PASTING skill level.'],
    ['PRINTER', 'No', 'L1, L2, L3, L4, or blank', 'PRINTER skill level.'],
    ['SPI', 'No', 'L1, L2, L3, L4, or blank', 'SPI skill level.'],
    ['PICK_PLACE', 'No', 'L1, L2, L3, L4, or blank', 'PICK & PLACE skill level.'],
    ['PRE_AOI', 'No', 'L1, L2, L3, L4, or blank', 'PRE - AOI skill level.'],
    ['POST_AOI', 'No', 'L1, L2, L3, L4, or blank', 'POST - AOI skill level.'],
    ['IC_PROGRAMMING', 'No', 'L1, L2, L3, L4, or blank', 'IC PROGRAMMING skill level.'],
    ['MANUAL_PLACEMENT', 'No', 'L1, L2, L3, L4, or blank', 'MANUAL COMP. PLACEMENT skill level.'],
    ['VISUAL_INSPECTION', 'No', 'L1, L2, L3, L4, or blank', 'VISUAL INSPECTION skill level.'],
    [''],
    ['Skill Level Legend'],
    ['L1', 'Beginner'],
    ['L2', 'Intermediate'],
    ['L3', 'Skilled'],
    ['L4', 'Expert'],
    [''],
    ['Photo Matching Tip'],
    ['Name each image file inside your ZIP archive after the employee number (for example: ILFTE5022.jpg, SFL0149.png). Case and file extension are ignored automatically.'],
  ];

  const wsInstructions = XLSX.utils.aoa_to_sheet(instructionsRows);
  wsInstructions['!cols'] = [{ wch: 24 }, { wch: 12 }, { wch: 36 }, { wch: 58 }];

  XLSX.utils.book_append_sheet(wb, wsData, 'Employee Data');
  XLSX.utils.book_append_sheet(wb, wsInstructions, 'Instructions');

  XLSX.writeFile(wb, 'ILJIN_Skill_Card_Import_Template.xlsx');
}

export async function parseExcelFile(file: File): Promise<ParsedWorkbook> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.xlsx') && !lower.endsWith('.xls') && !lower.endsWith('.csv')) {
    throw new Error('Unsupported file type. Please upload an .xlsx, .xls, or .csv file.');
  }

  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch {
    throw new Error('Could not read the uploaded spreadsheet file.');
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: false });
  } catch {
    throw new Error('The uploaded file appears corrupted or is not a valid spreadsheet.');
  }

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error('The uploaded spreadsheet contains no worksheets.');
  }

  return {
    fileName: file.name,
    sheetNames: workbook.SheetNames,
    workbook,
  };
}

export function extractSheetData(workbook: XLSX.WorkBook, sheetName: string): ParsedSheetData {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Worksheet "${sheetName}" could not be found.`);
  }

  // Matrix representation preserves exact Excel row numbers and empty rows
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
    blankrows: false,
  });

  if (matrix.length === 0) {
    return { sheetName, headers: [], rows: [] };
  }

  // Also get the actual sheet range start row (usually 0)
  const range = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']) : { s: { r: 0 } };
  const rawHeaderRow = matrix[0] || [];
  const headers: string[] = [];
  const headerCounts = new Map<string, number>();

  rawHeaderRow.forEach((cell, colIdx) => {
    const rawStr = String(cell ?? '').trim();
    const baseName = rawStr || `Column_${colIdx + 1}`;
    const count = headerCounts.get(baseName) || 0;
    headerCounts.set(baseName, count + 1);
    headers.push(count === 0 ? baseName : `${baseName} (${count + 1})`);
  });

  // Walk actual row indices using sheet['!ref'] so excelRowNumber matches Excel exactly
  const rows: RawExcelRow[] = [];
  const decodedRef = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']) : null;
  if (decodedRef) {
    for (let r = decodedRef.s.r + 1; r <= decodedRef.e.r; r++) {
      const cells: Record<string, unknown> = {};
      let hasAnyValue = false;
      for (let c = 0; c < headers.length; c++) {
        const addr = XLSX.utils.encode_cell({ r, c: decodedRef.s.c + c });
        const cellObj = sheet[addr];
        const value = cellObj ? cellObj.v : '';
        if (value !== '' && value !== null && value !== undefined) {
          hasAnyValue = true;
        }
        cells[headers[c]] = value ?? '';
      }
      if (hasAnyValue) {
        rows.push({
          excelRowNumber: r + 1, // 1-indexed matching Excel sidebar row numbers
          cells,
        });
      }
    }
  } else {
    matrix.slice(1).forEach((rowArr, idx) => {
      const cells: Record<string, unknown> = {};
      let hasAny = false;
      headers.forEach((h, c) => {
        const val = rowArr[c] ?? '';
        if (String(val).trim() !== '') hasAny = true;
        cells[h] = val;
      });
      if (hasAny) {
        rows.push({ excelRowNumber: range.s.r + idx + 2, cells });
      }
    });
  }

  return { sheetName, headers, rows };
}

/**
 * Automatically maps arbitrary spreadsheet header names (handling spaces,
 * underscores, hyphens, and capitalization differences) to our card fields.
 */
export function autoMapHeaders(headers: string[]): ColumnMapping {
  const mapping = {} as ColumnMapping;
  const usedHeaders = new Set<string>();

  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    norm: normalizeToken(h),
  }));

  // First pass: exact template header / alias match
  for (const col of EXCEL_COLUMNS) {
    const exactMatch = normalizedHeaders.find(
      (nh) =>
        !usedHeaders.has(nh.raw) &&
        (nh.norm === normalizeToken(col.templateHeader) || col.aliases.includes(nh.norm))
    );
    if (exactMatch) {
      mapping[col.key] = exactMatch.raw;
      usedHeaders.add(exactMatch.raw);
    } else {
      mapping[col.key] = '';
    }
  }

  return mapping;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2150 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

/**
 * Parses Excel serial numbers, Date instances, ISO strings, and DD/MM/YYYY
 * text into normalized YYYY-MM-DD strings (matching HTML date inputs).
 */
export function parseExcelDateValue(raw: unknown): { value: string; valid: boolean; error?: string } {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return { value: '', valid: true };
  }

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return {
      value: `${raw.getFullYear()}-${pad2(raw.getMonth() + 1)}-${pad2(raw.getDate())}`,
      valid: true,
    };
  }

  // Excel serial date number
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && isValidCalendarDate(parsed.y, parsed.m, parsed.d)) {
      return {
        value: `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`,
        valid: true,
      };
    }
    return { value: String(raw), valid: false, error: `Invalid Excel serial date "${raw}"` };
  }

  const text = String(raw).trim();

  // Check if numeric string represents an Excel serial date
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const num = Number(text);
    const parsed = XLSX.SSF.parse_date_code(num);
    if (parsed && isValidCalendarDate(parsed.y, parsed.m, parsed.d)) {
      return {
        value: `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)}`,
        valid: true,
      };
    }
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return { value: `${y}-${pad2(m)}-${pad2(d)}`, valid: true };
    }
    return { value: text, valid: false, error: `Invalid calendar date "${text}"` };
  }

  // DD/MM/YYYY, DD-MM-YYYY, or DD-MM-YY
  const dmyMatch = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(text);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    let y = Number(dmyMatch[3]);
    if (y < 100) y = y >= 70 ? 1900 + y : 2000 + y;
    if (isValidCalendarDate(y, m, d)) {
      return { value: `${y}-${pad2(m)}-${pad2(d)}`, valid: true };
    }
    return { value: text, valid: false, error: `Invalid date "${text}" (expected DD/MM/YYYY)` };
  }

  // Fallback native Date parse for strings like "23 Jun 2026"
  const fallback = new Date(text);
  if (!Number.isNaN(fallback.getTime())) {
    const y = fallback.getFullYear();
    const m = fallback.getMonth() + 1;
    const d = fallback.getDate();
    if (isValidCalendarDate(y, m, d)) {
      return { value: `${y}-${pad2(m)}-${pad2(d)}`, valid: true };
    }
  }

  return { value: text, valid: false, error: `Unrecognized date format "${text}"` };
}

export function parseSkillValue(raw: unknown): { value: SkillLevelValue; valid: boolean; error?: string } {
  if (raw === null || raw === undefined) return { value: '', valid: true };
  const text = String(raw).trim();
  if (!text || text === '-' || text.toLowerCase() === 'n/a' || text.toLowerCase() === 'none' || text.toLowerCase() === 'blank') {
    return { value: '', valid: true };
  }
  const upper = text.toUpperCase();
  if (upper === 'L1' || upper.startsWith('L1 ') || upper.startsWith('L1-') || upper === '1') {
    return { value: 'L1', valid: true };
  }
  if (upper === 'L2' || upper.startsWith('L2 ') || upper.startsWith('L2-') || upper === '2') {
    return { value: 'L2', valid: true };
  }
  if (upper === 'L3' || upper.startsWith('L3 ') || upper.startsWith('L3-') || upper === '3') {
    return { value: 'L3', valid: true };
  }
  if (upper === 'L4' || upper.startsWith('L4 ') || upper.startsWith('L4-') || upper === '4') {
    return { value: 'L4', valid: true };
  }
  return {
    value: '',
    valid: false,
    error: `Invalid skill "${text}" (use L1, L2, L3, L4, or blank)`,
  };
}

function parseGenderValue(raw: unknown): { value: GenderValue; warning?: string } {
  const text = String(raw ?? '').trim().toLowerCase();
  if (!text) return { value: '' };
  if (text === 'm' || text === 'male') return { value: 'Male' };
  if (text === 'f' || text === 'female') return { value: 'Female' };
  if (text === 'other' || text === 'o') return { value: 'Other' };
  return { value: 'Other', warning: `Gender "${String(raw).trim()}" normalized to "Other"` };
}

export function validateExcelRows(
  rows: RawExcelRow[],
  mapping: ColumnMapping,
  existingCards: EmployeeCard[]
): ValidatedExcelRow[] {
  const existingByEmpNo = new Map<string, EmployeeCard>();
  existingCards.forEach((c) => {
    const key = c.employeeNumber.trim().toLowerCase();
    if (key && !existingByEmpNo.has(key)) {
      existingByEmpNo.set(key, c);
    }
  });

  const seenInSheet = new Map<string, number>();

  const getCell = (cells: Record<string, unknown>, key: ExcelFieldKey): unknown => {
    const colName = mapping[key];
    if (!colName) return '';
    return cells[colName];
  };

  return rows.map((row) => {
    const errors: string[] = [];
    const warnings: string[] = [];

    const employeeNumber = String(getCell(row.cells, 'employeeNumber') ?? '').trim();
    const employeeName = String(getCell(row.cells, 'employeeName') ?? '').trim();
    const productionLine = String(getCell(row.cells, 'productionLine') ?? '').trim();
    const issuedBy = String(getCell(row.cells, 'issuedBy') ?? '').trim();
    const skillRevisionNumber = String(getCell(row.cells, 'skillRevisionNumber') ?? '').trim();

    if (!employeeNumber) {
      errors.push('Missing Employee Number');
    }
    if (!employeeName) {
      errors.push('Missing Employee Name');
    }

    const genderRes = parseGenderValue(getCell(row.cells, 'gender'));
    if (genderRes.warning) warnings.push(genderRes.warning);

    const issueDateRes = parseExcelDateValue(getCell(row.cells, 'issueDate'));
    if (!issueDateRes.valid && issueDateRes.error) errors.push(`Issue Date: ${issueDateRes.error}`);

    const revDateRes = parseExcelDateValue(getCell(row.cells, 'skillRevisionDate'));
    if (!revDateRes.valid && revDateRes.error) errors.push(`Revision Date: ${revDateRes.error}`);

    const skills: SkillMap = createEmptySkills();
    const skillKeys: (keyof SkillMap)[] = [
      'laserBarcodePasting',
      'printer',
      'spi',
      'pickPlace',
      'preAoi',
      'postAoi',
      'icProgramming',
      'manualCompPlacement',
      'visualInspection',
    ];

    skillKeys.forEach((sk) => {
      const res = parseSkillValue(getCell(row.cells, sk));
      if (!res.valid && res.error) {
        const label = EXCEL_COLUMNS.find((c) => c.key === sk)?.templateHeader || sk;
        errors.push(`${label}: ${res.error}`);
      } else {
        skills[sk] = res.value;
      }
    });

    const empKey = employeeNumber.toLowerCase();
    let isDuplicate = false;
    let existingCardId: string | null = null;

    if (empKey) {
      const existing = existingByEmpNo.get(empKey);
      if (existing) {
        isDuplicate = true;
        existingCardId = existing.id;
      }
      const prevRow = seenInSheet.get(empKey);
      if (prevRow !== undefined) {
        isDuplicate = true;
        warnings.push(`Duplicate Employee Number also appears on Excel row ${prevRow}`);
      } else {
        seenInSheet.set(empKey, row.excelRowNumber);
      }
    }

    return {
      excelRowNumber: row.excelRowNumber,
      valid: errors.length === 0,
      errors,
      warnings,
      isDuplicate,
      existingCardId,
      parsed: {
        employeeNumber,
        employeeName,
        productionLine,
        gender: genderRes.value,
        issueDate: issueDateRes.value,
        issuedBy,
        skillRevisionNumber,
        skillRevisionDate: revDateRes.value,
        skills,
      },
      rawCells: row.cells,
    };
  });
}

/**
 * Exports invalid rows as a downloadable CSV including exact Excel row number
 * and error explanations so users can fix and re-import them easily.
 */
export function exportInvalidRowsCsv(invalidRows: ValidatedExcelRow[]): void {
  const header = ['Excel_Row', 'Emp_No', 'Emp_Name', 'Prod_Line', 'Validation_Errors'];
  const data = invalidRows.map((r) => [
    r.excelRowNumber,
    r.parsed.employeeNumber,
    r.parsed.employeeName,
    r.parsed.productionLine,
    r.errors.join(' | '),
  ]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Invalid Rows');
  XLSX.writeFile(wb, 'ILJIN_Invalid_Import_Rows.csv');
}
