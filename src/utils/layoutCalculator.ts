import {
  CardRotationMode,
  PAPER_DIMENSIONS,
  PaperSizeKey,
  PageOrientation,
  PrintLayoutSettings,
} from '../types/skillCard';

export const CM_TO_PT = 72 / 2.54;
const UM_PER_CM = 10000; // Integer micrometer precision to prevent floating-point flooring bugs

export function cmToPt(cm: number): number {
  return cm * CM_TO_PT;
}

function toUm(cm: number): number {
  return Math.round(cm * UM_PER_CM);
}

export interface CalculateCardLayoutInput {
  paperWidth: number;
  paperHeight: number;
  cardWidth: number;
  cardHeight: number;
  horizontalGap: number;
  verticalGap: number;
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  rotation: CardRotationMode;
  autoOptimize?: boolean;
  totalCards?: number;
}

export interface CardSlotPosition {
  index: number;
  pageIndex: number;
  row: number;
  col: number;
  xCm: number;
  yCm: number;
  /** Width occupied on the page in cm (swapped if rotated 90 deg) */
  slotWidthCm: number;
  /** Height occupied on the page in cm (swapped if rotated 90 deg) */
  slotHeightCm: number;
  /** Unrotated intrinsic card width in cm */
  cardWidthCm: number;
  /** Unrotated intrinsic card height in cm */
  cardHeightCm: number;
  rotated: boolean;
}

export interface CardLayoutResult {
  valid: boolean;
  errorMessage: string | null;
  paperWidthCm: number;
  paperHeightCm: number;
  availableWidthCm: number;
  availableHeightCm: number;
  columns: number;
  rows: number;
  cardsPerPage: number;
  totalPages: number;
  appliedRotation: 0 | 90;
  optimizedFromComparison: boolean;
  normalCapacity: number;
  rotatedCapacity: number;
  /** Footprint dimensions on the page */
  placedWidthCm: number;
  placedHeightCm: number;
  /** Original unrotated dimensions */
  finalCardWidthCm: number;
  finalCardHeightCm: number;
  positions: CardSlotPosition[];
  pageSlots: CardSlotPosition[];
}

export function getPaperSizeCm(
  paperSize: PaperSizeKey,
  orientation: PageOrientation
): { paperWidth: number; paperHeight: number } {
  const base = PAPER_DIMENSIONS[paperSize];
  if (orientation === 'landscape') {
    return { paperWidth: base.heightCm, paperHeight: base.widthCm };
  }
  return { paperWidth: base.widthCm, paperHeight: base.heightCm };
}

function evaluateOrientation(
  availableWidthUm: number,
  availableHeightUm: number,
  slotWidthUm: number,
  slotHeightUm: number,
  gapHUm: number,
  gapVUm: number
): { columns: number; rows: number; cardsPerPage: number } {
  if (
    availableWidthUm <= 0 ||
    availableHeightUm <= 0 ||
    slotWidthUm <= 0 ||
    slotHeightUm <= 0 ||
    slotWidthUm > availableWidthUm ||
    slotHeightUm > availableHeightUm
  ) {
    return { columns: 0, rows: 0, cardsPerPage: 0 };
  }

  const columns = Math.floor((availableWidthUm + gapHUm) / (slotWidthUm + gapHUm));
  const rows = Math.floor((availableHeightUm + gapVUm) / (slotHeightUm + gapVUm));
  return {
    columns: Math.max(0, columns),
    rows: Math.max(0, rows),
    cardsPerPage: Math.max(0, columns * rows),
  };
}

export function calculateCardLayout(input: CalculateCardLayoutInput): CardLayoutResult {
  const {
    paperWidth,
    paperHeight,
    cardWidth,
    cardHeight,
    horizontalGap,
    verticalGap,
    marginTop,
    marginBottom,
    marginLeft,
    marginRight,
    rotation,
    autoOptimize = true,
    totalCards = 0,
  } = input;

  const baseInvalid = (message: string): CardLayoutResult => ({
    valid: false,
    errorMessage: message,
    paperWidthCm: Number.isFinite(paperWidth) ? paperWidth : 21,
    paperHeightCm: Number.isFinite(paperHeight) ? paperHeight : 29.7,
    availableWidthCm: Math.max(0, (paperWidth || 0) - (marginLeft || 0) - (marginRight || 0)),
    availableHeightCm: Math.max(0, (paperHeight || 0) - (marginTop || 0) - (marginBottom || 0)),
    columns: 0,
    rows: 0,
    cardsPerPage: 0,
    totalPages: 0,
    appliedRotation: rotation === '90' ? 90 : 0,
    optimizedFromComparison: false,
    normalCapacity: 0,
    rotatedCapacity: 0,
    placedWidthCm: rotation === '90' ? cardHeight : cardWidth,
    placedHeightCm: rotation === '90' ? cardWidth : cardHeight,
    finalCardWidthCm: cardWidth,
    finalCardHeightCm: cardHeight,
    positions: [],
    pageSlots: [],
  });

  if (
    !Number.isFinite(cardWidth) ||
    !Number.isFinite(cardHeight) ||
    cardWidth <= 0 ||
    cardHeight <= 0
  ) {
    return baseInvalid('Card width and height must be greater than 0 cm.');
  }

  if (cardWidth > 100 || cardHeight > 100) {
    return baseInvalid('Card dimensions exceed supported maximum size (100 cm).');
  }

  if (
    !Number.isFinite(horizontalGap) ||
    !Number.isFinite(verticalGap) ||
    horizontalGap < 0 ||
    verticalGap < 0
  ) {
    return baseInvalid('Horizontal and vertical gaps cannot be negative.');
  }

  if (
    !Number.isFinite(marginTop) ||
    !Number.isFinite(marginBottom) ||
    !Number.isFinite(marginLeft) ||
    !Number.isFinite(marginRight) ||
    marginTop < 0 ||
    marginBottom < 0 ||
    marginLeft < 0 ||
    marginRight < 0
  ) {
    return baseInvalid('Page margins cannot be negative.');
  }

  const paperWUm = toUm(paperWidth);
  const paperHUm = toUm(paperHeight);
  const mLeftUm = toUm(marginLeft);
  const mRightUm = toUm(marginRight);
  const mTopUm = toUm(marginTop);
  const mBottomUm = toUm(marginBottom);
  const cardWUm = toUm(cardWidth);
  const cardHUm = toUm(cardHeight);
  const gapHUm = toUm(horizontalGap);
  const gapVUm = toUm(verticalGap);

  const availWUm = paperWUm - mLeftUm - mRightUm;
  const availHUm = paperHUm - mTopUm - mBottomUm;

  if (availWUm <= 0 || availHUm <= 0) {
    return baseInvalid(
      'Margins leave no printable area on the selected page. Reduce page margins.'
    );
  }

  const availableWidthCm = availWUm / UM_PER_CM;
  const availableHeightCm = availHUm / UM_PER_CM;

  const normalEval = evaluateOrientation(availWUm, availHUm, cardWUm, cardHUm, gapHUm, gapVUm);
  const rotatedEval = evaluateOrientation(availWUm, availHUm, cardHUm, cardWUm, gapHUm, gapVUm);

  let appliedRotation: 0 | 90 = 0;
  let chosen = normalEval;
  let optimizedFromComparison = false;

  if (rotation === '0') {
    appliedRotation = 0;
    chosen = normalEval;
  } else if (rotation === '90') {
    appliedRotation = 90;
    chosen = rotatedEval;
  } else {
    // rotation === 'auto'
    if (autoOptimize && rotatedEval.cardsPerPage > normalEval.cardsPerPage) {
      appliedRotation = 90;
      chosen = rotatedEval;
      optimizedFromComparison = true;
    } else {
      appliedRotation = 0;
      chosen = normalEval;
      optimizedFromComparison = normalEval.cardsPerPage > 0;
    }
  }

  if (chosen.cardsPerPage === 0) {
    const reqW = appliedRotation === 90 ? cardHeight : cardWidth;
    const reqH = appliedRotation === 90 ? cardWidth : cardHeight;
    const altHint =
      rotation === '0' && rotatedEval.cardsPerPage > 0
        ? ` Enable Auto Rotation or switch page orientation to fit ${rotatedEval.cardsPerPage} card(s) per page.`
        : '';
    return {
      ...baseInvalid(
        `Card (${reqW.toFixed(2)} × ${reqH.toFixed(2)} cm) does not fit inside the printable area (${availableWidthCm.toFixed(2)} × ${availableHeightCm.toFixed(2)} cm).${altHint}`
      ),
      normalCapacity: normalEval.cardsPerPage,
      rotatedCapacity: rotatedEval.cardsPerPage,
    };
  }

  const placedWidthCm = appliedRotation === 90 ? cardHeight : cardWidth;
  const placedHeightCm = appliedRotation === 90 ? cardWidth : cardHeight;
  const placedWUm = appliedRotation === 90 ? cardHUm : cardWUm;
  const placedHUm = appliedRotation === 90 ? cardWUm : cardHUm;

  const pageSlots: CardSlotPosition[] = [];
  for (let r = 0; r < chosen.rows; r++) {
    for (let c = 0; c < chosen.columns; c++) {
      const xUm = mLeftUm + c * (placedWUm + gapHUm);
      const yUm = mTopUm + r * (placedHUm + gapVUm);
      pageSlots.push({
        index: r * chosen.columns + c,
        pageIndex: 0,
        row: r,
        col: c,
        xCm: xUm / UM_PER_CM,
        yCm: yUm / UM_PER_CM,
        slotWidthCm: placedWidthCm,
        slotHeightCm: placedHeightCm,
        cardWidthCm: cardWidth,
        cardHeightCm: cardHeight,
        rotated: appliedRotation === 90,
      });
    }
  }

  const positions: CardSlotPosition[] = [];
  for (let i = 0; i < totalCards; i++) {
    const pageIndex = Math.floor(i / chosen.cardsPerPage);
    const slotIdx = i % chosen.cardsPerPage;
    const slot = pageSlots[slotIdx];
    positions.push({
      ...slot,
      index: i,
      pageIndex,
    });
  }

  const totalPages = totalCards > 0 ? Math.ceil(totalCards / chosen.cardsPerPage) : 1;

  return {
    valid: true,
    errorMessage: null,
    paperWidthCm: paperWidth,
    paperHeightCm: paperHeight,
    availableWidthCm,
    availableHeightCm,
    columns: chosen.columns,
    rows: chosen.rows,
    cardsPerPage: chosen.cardsPerPage,
    totalPages,
    appliedRotation,
    optimizedFromComparison,
    normalCapacity: normalEval.cardsPerPage,
    rotatedCapacity: rotatedEval.cardsPerPage,
    placedWidthCm,
    placedHeightCm,
    finalCardWidthCm: cardWidth,
    finalCardHeightCm: cardHeight,
    positions,
    pageSlots,
  };
}

export function calculateLayoutFromSettings(
  settings: PrintLayoutSettings,
  totalCards: number
): CardLayoutResult {
  const { paperWidth, paperHeight } = getPaperSizeCm(settings.paperSize, settings.orientation);
  return calculateCardLayout({
    paperWidth,
    paperHeight,
    cardWidth: settings.cardWidthCm,
    cardHeight: settings.cardHeightCm,
    horizontalGap: settings.horizontalGapCm,
    verticalGap: settings.verticalGapCm,
    marginTop: settings.marginTopCm,
    marginBottom: settings.marginBottomCm,
    marginLeft: settings.marginLeftCm,
    marginRight: settings.marginRightCm,
    rotation: settings.rotationMode,
    autoOptimize: settings.autoOptimize,
    totalCards,
  });
}

export function formatCm(value: number, decimals = 2): string {
  const rounded = Number(value.toFixed(decimals));
  return Number.isInteger(rounded) ? `${rounded}` : `${rounded}`;
}
