export type SkillLevelValue = '' | 'L1' | 'L2' | 'L3' | 'L4';

export type GenderValue = 'Male' | 'Female' | 'Other' | '';

export type PaperSizeKey = 'A4' | 'A3' | 'Letter';

export type PageOrientation = 'portrait' | 'landscape';

export type CardRotationMode = '0' | '90' | 'auto';

export type CardSource = 'manual' | 'excel';

export type PhotoSource = 'none' | 'manual' | 'zip';

export type DuplicateImportMode = 'update' | 'skip' | 'new';

export type InputMethodTab = 'manual' | 'excel' | 'zip';

export interface ProductionOperation {
  key:
    | 'laserBarcodePasting'
    | 'printer'
    | 'spi'
    | 'pickPlace'
    | 'preAoi'
    | 'postAoi'
    | 'icProgramming'
    | 'manualCompPlacement'
    | 'visualInspection';
  label: string;
}

export const PRODUCTION_OPERATIONS: readonly ProductionOperation[] = [
  { key: 'laserBarcodePasting', label: 'LASER & BARCODE PASTING' },
  { key: 'printer', label: 'PRINTER' },
  { key: 'spi', label: 'SPI' },
  { key: 'pickPlace', label: 'PICK & PLACE' },
  { key: 'preAoi', label: 'PRE - AOI' },
  { key: 'postAoi', label: 'POST - AOI' },
  { key: 'icProgramming', label: 'IC PROGRAMMING' },
  { key: 'manualCompPlacement', label: 'MANUAL COMP. PLACEMENT' },
  { key: 'visualInspection', label: 'VISUAL INSPECTION' },
] as const;

export type SkillMap = Record<ProductionOperation['key'], SkillLevelValue>;

export const SKILL_LEVEL_OPTIONS: readonly {
  value: SkillLevelValue;
  label: string;
  description: string;
}[] = [
  { value: '', label: 'Blank / Not Assigned', description: 'No level assigned' },
  { value: 'L1', label: 'L1', description: 'L1 - Beginner' },
  { value: 'L2', label: 'L2', description: 'L2 - Intermediate' },
  { value: 'L3', label: 'L3', description: 'L3 - Skilled' },
  { value: 'L4', label: 'L4', description: 'L4 - Expert' },
] as const;

export const SKILL_LEGEND_ROWS: readonly {
  label: string;
  rowSpan: number;
  startIndex: number;
}[] = [
  { label: 'L1 - Beginner', rowSpan: 2, startIndex: 0 },
  { label: 'L2 - Intermediate', rowSpan: 2, startIndex: 2 },
  { label: 'L3 - Skilled', rowSpan: 2, startIndex: 4 },
  { label: 'L4 - Expert', rowSpan: 2, startIndex: 6 },
  { label: '', rowSpan: 1, startIndex: 8 },
] as const;

export interface EmployeeCard {
  id: string;
  employeeNumber: string;
  employeeName: string;
  productionLine: string;
  gender: GenderValue;
  /** Runtime object URL or data URL for rendering & PDF export (not stored as large base64 in localStorage) */
  photoDataUrl: string | null;
  /** Persistent key pointing to a binary Blob in IndexedDB `photo_blobs` store */
  photoBlobKey?: string | null;
  photoSource?: PhotoSource;
  source?: CardSource;
  issueDate: string;
  issuedBy: string;
  skillRevisionNumber: string;
  skillRevisionDate: string;
  skills: SkillMap;
  createdAt: number;
  updatedAt: number;
}

export interface PhotoVaultEntry {
  id: string;
  originalFilename: string;
  stem: string;
  normalizedStem: string;
  mimeType: string;
  size: number;
  blobKey: string;
  uploadedAt: number;
  /** Runtime object URL populated when hydrated in React state */
  previewUrl?: string;
}

export interface PhotoMatchingRule {
  mode: 'exact' | 'flexible';
  stripPrefix: string;
  stripSuffix: string;
  splitDelimiter: string;
  allowOverwriteManual: boolean;
}

export const DEFAULT_MATCHING_RULE: PhotoMatchingRule = {
  mode: 'exact',
  stripPrefix: '',
  stripSuffix: '',
  splitDelimiter: '',
  allowOverwriteManual: false,
};

export interface PhotoMatchReport {
  totalFound: number;
  matchedCount: number;
  unmatchedVaultIds: string[];
  employeesMissingPhotoIds: string[];
  duplicateFilenames: string[];
  invalidFiles: { filename: string; reason: string }[];
  ambiguousMatches: { filename: string; candidateEmployeeNumbers: string[] }[];
  skippedManualCount: number;
  lastRunAt: number;
}

export type ExcelFieldKey =
  | 'employeeNumber'
  | 'employeeName'
  | 'productionLine'
  | 'gender'
  | 'issueDate'
  | 'issuedBy'
  | 'skillRevisionNumber'
  | 'skillRevisionDate'
  | 'laserBarcodePasting'
  | 'printer'
  | 'spi'
  | 'pickPlace'
  | 'preAoi'
  | 'postAoi'
  | 'icProgramming'
  | 'manualCompPlacement'
  | 'visualInspection';

export interface ExcelColumnSpec {
  key: ExcelFieldKey;
  templateHeader: string;
  label: string;
  required?: boolean;
  aliases: string[];
}

export const EXCEL_COLUMNS: readonly ExcelColumnSpec[] = [
  {
    key: 'employeeNumber',
    templateHeader: 'Emp_No',
    label: 'Employee Number',
    required: true,
    aliases: ['empno', 'employeenumber', 'employeeno', 'empid', 'employeeid', 'id', 'idno', 'badge'],
  },
  {
    key: 'employeeName',
    templateHeader: 'Emp_Name',
    label: 'Employee Name',
    required: true,
    aliases: ['empname', 'employeename', 'name', 'fullname', 'operatorname'],
  },
  {
    key: 'productionLine',
    templateHeader: 'Prod_Line',
    label: 'Production Line',
    aliases: ['prodline', 'productionline', 'line', 'department', 'dept', 'smtline'],
  },
  {
    key: 'gender',
    templateHeader: 'Gender',
    label: 'Gender',
    aliases: ['gender', 'sex'],
  },
  {
    key: 'issueDate',
    templateHeader: 'Issue_Date',
    label: 'ID Card Issue Date',
    aliases: ['issuedate', 'idcardissuedate', 'cardissuedate', 'dateofissue'],
  },
  {
    key: 'issuedBy',
    templateHeader: 'Issued_By',
    label: 'Issued By',
    aliases: ['issuedby', 'issuer', 'approvedby', 'authorizedby'],
  },
  {
    key: 'skillRevisionNumber',
    templateHeader: 'Revision_No',
    label: 'Skill Revision No.',
    aliases: ['revisionno', 'revno', 'skillrevisionno', 'skillrevisionnumber', 'revnumber', 'revision'],
  },
  {
    key: 'skillRevisionDate',
    templateHeader: 'Revision_Date',
    label: 'Skill Revision Date',
    aliases: ['revisiondate', 'revdate', 'skillrevisiondate'],
  },
  {
    key: 'laserBarcodePasting',
    templateHeader: 'LASER_BARCODE',
    label: 'LASER & BARCODE PASTING',
    aliases: ['laserbarcode', 'laserbarcodepasting', 'laserandbarcodepasting', 'laser', 'barcodepasting'],
  },
  {
    key: 'printer',
    templateHeader: 'PRINTER',
    label: 'PRINTER',
    aliases: ['printer', 'solderprinter', 'screenprinter', 'printing'],
  },
  {
    key: 'spi',
    templateHeader: 'SPI',
    label: 'SPI',
    aliases: ['spi', 'solderpasteinspection'],
  },
  {
    key: 'pickPlace',
    templateHeader: 'PICK_PLACE',
    label: 'PICK & PLACE',
    aliases: ['pickplace', 'pickandplace', 'pnp', 'smtplacement', 'mounter'],
  },
  {
    key: 'preAoi',
    templateHeader: 'PRE_AOI',
    label: 'PRE - AOI',
    aliases: ['preaoi', 'preaoimachine', 'preoptical'],
  },
  {
    key: 'postAoi',
    templateHeader: 'POST_AOI',
    label: 'POST - AOI',
    aliases: ['postaoi', 'postaoimachine', 'postoptical'],
  },
  {
    key: 'icProgramming',
    templateHeader: 'IC_PROGRAMMING',
    label: 'IC PROGRAMMING',
    aliases: ['icprogramming', 'icprog', 'programming', 'firmware'],
  },
  {
    key: 'manualCompPlacement',
    templateHeader: 'MANUAL_PLACEMENT',
    label: 'MANUAL COMP. PLACEMENT',
    aliases: ['manualplacement', 'manualcompplacement', 'manualcomponentplacement', 'manualinsertion', 'mi'],
  },
  {
    key: 'visualInspection',
    templateHeader: 'VISUAL_INSPECTION',
    label: 'VISUAL INSPECTION',
    aliases: ['visualinspection', 'visual', 'vi', 'finalinspection', 'qc'],
  },
] as const;

export interface DocumentFooterSettings {
  docNo: string;
  issueDate: string;
  revNoDate: string;
  companyName: string;
  logoDataUrl: string | null;
}

export interface PrintLayoutSettings {
  paperSize: PaperSizeKey;
  orientation: PageOrientation;
  cardWidthCm: number;
  cardHeightCm: number;
  horizontalGapCm: number;
  verticalGapCm: number;
  marginTopCm: number;
  marginBottomCm: number;
  marginLeftCm: number;
  marginRightCm: number;
  rotationMode: CardRotationMode;
  autoOptimize: boolean;
  showCutGuides: boolean;
}

export interface PaperDimension {
  label: string;
  widthCm: number;
  heightCm: number;
}

export const PAPER_DIMENSIONS: Record<PaperSizeKey, PaperDimension> = {
  A4: { label: 'A4 (21.0 × 29.7 cm)', widthCm: 21.0, heightCm: 29.7 },
  A3: { label: 'A3 (29.7 × 42.0 cm)', widthCm: 29.7, heightCm: 42.0 },
  Letter: { label: 'Letter (21.59 × 27.94 cm)', widthCm: 21.59, heightCm: 27.94 },
};

export const DEFAULT_LOGO_PATH = '/assets/aistudio/IMG_6af590e2-d0c1-40b2-ade6-fb9a23edd6d3_6b698f99.png';

export const DEFAULT_FOOTER_SETTINGS: DocumentFooterSettings = {
  docNo: 'IL/F/PRD-169',
  issueDate: '06-08-24',
  revNoDate: '0/06-08-2024',
  companyName: 'ILJIN Electronics (I) Pvt. Ltd.',
  logoDataUrl: null,
};

export const DEFAULT_PRINT_SETTINGS: PrintLayoutSettings = {
  paperSize: 'A4',
  orientation: 'portrait',
  cardWidthCm: 9.0,
  cardHeightCm: 5.0,
  horizontalGapCm: 0.3,
  verticalGapCm: 0.3,
  marginTopCm: 0.5,
  marginBottomCm: 0.5,
  marginLeftCm: 0.5,
  marginRightCm: 0.5,
  rotationMode: '0',
  autoOptimize: true,
  showCutGuides: false,
};

export function createEmptySkills(): SkillMap {
  return {
    laserBarcodePasting: '',
    printer: '',
    spi: '',
    pickPlace: '',
    preAoi: '',
    postAoi: '',
    icProgramming: '',
    manualCompPlacement: '',
    visualInspection: '',
  };
}

export function createBlankCardDraft(): Omit<EmployeeCard, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    employeeNumber: '',
    employeeName: '',
    productionLine: '',
    gender: '',
    photoDataUrl: null,
    photoBlobKey: null,
    photoSource: 'none',
    source: 'manual',
    issueDate: '',
    issuedBy: '',
    skillRevisionNumber: '',
    skillRevisionDate: '',
    skills: createEmptySkills(),
  };
}

/**
 * Shared fractional geometry derived directly from the original
 * ILJIN Skill Identification Card template (IL/F/PRD-169).
 * Both the React SkillCard component and the jsPDF generator
 * read these exact fractions to guarantee visual and physical parity.
 */
export const CARD_GEOMETRY = {
  colLeft: 0.255,
  colOp: 0.308,
  colCurrent: 0.212,
  colLevel: 0.225,

  rowTitle: 0.062,
  rowMeta: 0.06,
  rowTableHeader: 0.066,
  rowOp: 0.06,
  rowFooter: 0.092,

  get topSectionHeight() {
    return this.rowTitle + this.rowMeta * 4;
  },
  get bodySectionHeight() {
    return this.rowTableHeader + this.rowOp * 9;
  },
  get rightStart() {
    return this.colLeft;
  },
  get opEnd() {
    return this.colLeft + this.colOp;
  },
  get currentEnd() {
    return this.colLeft + this.colOp + this.colCurrent;
  },
} as const;

export function getPhotoBoxAspectRatio(cardWidthCm: number, cardHeightCm: number): number {
  const safeW = cardWidthCm > 0 ? cardWidthCm : 9;
  const safeH = cardHeightCm > 0 ? cardHeightCm : 5;
  const boxW = safeW * CARD_GEOMETRY.colLeft * 0.84;
  const boxH = safeH * CARD_GEOMETRY.bodySectionHeight * 0.9;
  return boxW / boxH;
}

export function formatDisplayDate(isoOrRaw: string): string {
  if (!isoOrRaw) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoOrRaw.trim());
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return isoOrRaw.trim();
}
