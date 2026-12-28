export type SkillLevelValue = '' | 'L1' | 'L2' | 'L3' | 'L4';

export type GenderValue = 'Male' | 'Female' | 'Other' | '';

export type PaperSizeKey = 'A4' | 'A3' | 'Letter';

export type PageOrientation = 'portrait' | 'landscape';

export type CardRotationMode = '0' | '90' | 'auto';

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
  photoDataUrl: string | null;
  issueDate: string;
  issuedBy: string;
  skillRevisionNumber: string;
  skillRevisionDate: string;
  skills: SkillMap;
  createdAt: number;
  updatedAt: number;
}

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
  // Horizontal column fractions (sum = 1.0)
  colLeft: 0.255, // Logo & Photo column
  colOp: 0.308, // Process / Operation
  colCurrent: 0.212, // Current/Multi Skill
  colLevel: 0.225, // Skill Level / Prod.Line / Gender / Issued By

  // Vertical row fractions (sum = 1.0)
  rowTitle: 0.062, // "Skill Identification Card"
  rowMeta: 0.06, // Each of the 4 metadata rows (Emp.No, Emp.Name, Issue Date, Rev No)
  rowTableHeader: 0.066, // "Process / Operation" header
  rowOp: 0.06, // Each of the 9 operation rows (9 * 0.06 = 0.54)
  rowFooter: 0.092, // Footer row (Doc No / Issue Date / Rev.No./Date / Value)

  // Derived aggregates
  get topSectionHeight() {
    return this.rowTitle + this.rowMeta * 4; // 0.302
  },
  get bodySectionHeight() {
    return this.rowTableHeader + this.rowOp * 9; // 0.606
  },
  get rightStart() {
    return this.colLeft; // 0.255
  },
  get opEnd() {
    return this.colLeft + this.colOp; // 0.563
  },
  get currentEnd() {
    return this.colLeft + this.colOp + this.colCurrent; // 0.775
  },
} as const;

export function getPhotoBoxAspectRatio(cardWidthCm: number, cardHeightCm: number): number {
  const safeW = cardWidthCm > 0 ? cardWidthCm : 9;
  const safeH = cardHeightCm > 0 ? cardHeightCm : 5;
  const boxW = safeW * CARD_GEOMETRY.colLeft * 0.84;
  const boxH = safeH * CARD_GEOMETRY.bodySectionHeight * 0.90;
  return boxW / boxH;
}

export function formatDisplayDate(isoOrRaw: string): string {
  if (!isoOrRaw) return '';
  // Convert yyyy-mm-dd from HTML date input to dd/mm/yyyy to match original ILJIN card format
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoOrRaw.trim());
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  return isoOrRaw.trim();
}
