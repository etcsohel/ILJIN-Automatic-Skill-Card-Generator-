import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  CARD_GEOMETRY,
  DEFAULT_LOGO_PATH,
  DocumentFooterSettings,
  EmployeeCard,
  PRODUCTION_OPERATIONS,
  PrintLayoutSettings,
  SKILL_LEGEND_ROWS,
  formatDisplayDate,
} from '../types/skillCard';
import {
  CardLayoutResult,
  calculateLayoutFromSettings,
  cmToPt,
  getPaperSizeCm,
} from './layoutCalculator';
import { fetchImageAsDataUrl, loadImage, sanitizeFilename } from './imageUtils';

interface LoadedImageInfo {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Helper to draw single-line text in jsPDF constrained to maxWidth by gently scaling
 * font size down only when the string genuinely exceeds the cell width.
 */
function drawFittedText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  baseFontSize: number,
  options: {
    align?: 'left' | 'center' | 'right';
    fontStyle?: 'normal' | 'bold';
    color?: [number, number, number];
  } = {}
) {
  if (!text) return;
  const { align = 'left', fontStyle = 'normal', color = [0, 0, 0] } = options;
  doc.setFont('helvetica', fontStyle);
  doc.setTextColor(color[0], color[1], color[2]);

  let fs = baseFontSize;
  doc.setFontSize(fs);
  const measured = doc.getTextWidth(text);
  if (measured > maxWidth && maxWidth > 4) {
    fs = Math.max(2.6, baseFontSize * (maxWidth / measured));
    doc.setFontSize(fs);
  }

  doc.text(text, x, y, { align, baseline: 'middle' });
}

/**
 * Draw label (regular) followed immediately by value (bold) left-aligned on the same baseline.
 */
function drawLabelValue(
  doc: jsPDF,
  label: string,
  value: string,
  x: number,
  y: number,
  maxWidth: number,
  baseFontSize: number
) {
  doc.setTextColor(0, 0, 0);
  let fs = baseFontSize;
  doc.setFontSize(fs);
  doc.setFont('helvetica', 'normal');
  const lblW = doc.getTextWidth(label + (value ? ' ' : ''));
  doc.setFont('helvetica', 'bold');
  const valW = value ? doc.getTextWidth(value) : 0;

  if (lblW + valW > maxWidth && maxWidth > 6) {
    fs = Math.max(2.5, baseFontSize * (maxWidth / (lblW + valW)));
    doc.setFontSize(fs);
  }

  doc.setFont('helvetica', 'normal');
  doc.text(label, x, y, { align: 'left', baseline: 'middle' });
  if (value) {
    const actualLblW = doc.getTextWidth(label + ' ');
    doc.setFont('helvetica', 'bold');
    doc.text(value, x + actualLblW, y, { align: 'left', baseline: 'middle' });
  }
}

/**
 * Draws a single ILJIN Skill Identification Card in pure vector coordinates
 * at exact physical dimensions (xPt, yPt, wPt, hPt).
 */
function drawCardVector(
  doc: jsPDF,
  card: EmployeeCard,
  footer: DocumentFooterSettings,
  logo: LoadedImageInfo | null,
  photo: LoadedImageInfo | null,
  xPt: number,
  yPt: number,
  wPt: number,
  hPt: number
) {
  const xLeft = xPt;
  const xRight = xPt + wPt * CARD_GEOMETRY.colLeft;
  const xOpEnd = xPt + wPt * CARD_GEOMETRY.opEnd;
  const xCurrEnd = xPt + wPt * CARD_GEOMETRY.currentEnd;
  const xEnd = xPt + wPt;

  const wLeft = xRight - xLeft;
  const wOp = xOpEnd - xRight;
  const wCurr = xCurrEnd - xOpEnd;
  const wLevel = xEnd - xCurrEnd;

  const hTitle = hPt * CARD_GEOMETRY.rowTitle;
  const hMeta = hPt * CARD_GEOMETRY.rowMeta;
  const hTopTotal = hPt * CARD_GEOMETRY.topSectionHeight;
  const hTblHdr = hPt * CARD_GEOMETRY.rowTableHeader;
  const hOp = hPt * CARD_GEOMETRY.rowOp;
  const hBodyTotal = hPt * CARD_GEOMETRY.bodySectionHeight;
  const hFooter = hPt * CARD_GEOMETRY.rowFooter;

  const yTitleEnd = yPt + hTitle;
  const yMeta1End = yTitleEnd + hMeta;
  const yMeta2End = yMeta1End + hMeta;
  const yMeta3End = yMeta2End + hMeta;
  const yTopEnd = yPt + hTopTotal;
  const yTblHdrEnd = yTopEnd + hTblHdr;
  const yBodyEnd = yTopEnd + hBodyTotal;

  // Calibration unit: 1.0 when card is default 9 × 5 cm (255.12 × 141.73 pt)
  const scale = Math.min(wPt / cmToPt(9.0), hPt / cmToPt(5.0));
  const padX = Math.max(1.2, wOp * 0.028);

  const lwHeavy = Math.max(0.7, 1.35 * scale);
  const lwMid = Math.max(0.45, 0.78 * scale);
  const lwThin = Math.max(0.35, 0.55 * scale);

  // Pure white card background
  doc.setFillColor(255, 255, 255);
  doc.rect(xPt, yPt, wPt, hPt, 'F');

  // Top-left: ILJIN Logo (aspect ratio preserved)
  if (logo) {
    const maxW = wLeft * 0.88;
    const maxH = hTopTotal * 0.62;
    const imgRatio = logo.width / logo.height;
    let drawW = maxW;
    let drawH = drawW / imgRatio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * imgRatio;
    }
    const lx = xLeft + (wLeft - drawW) / 2;
    const ly = yPt + hTopTotal * 0.42 - drawH / 2;
    try {
      doc.addImage(logo.dataUrl, 'PNG', lx, ly, drawW, drawH, undefined, 'FAST');
    } catch {
      // Skip logo if corrupted
    }
  }

  // Company name under logo
  drawFittedText(
    doc,
    footer.companyName,
    xLeft + wLeft / 2,
    yTopEnd - hTopTotal * 0.14,
    wLeft * 0.92,
    4.9 * scale,
    { align: 'center', fontStyle: 'bold', color: [0, 27, 135] }
  );

  // Lower-left: Employee Photograph (aspect ratio preserved via cover/contain box)
  const photoPadX = wLeft * 0.08;
  const photoPadY = hBodyTotal * 0.05;
  const pBoxX = xLeft + photoPadX;
  const pBoxY = yTopEnd + photoPadY;
  const pBoxW = wLeft - photoPadX * 2;
  const pBoxH = hBodyTotal - photoPadY * 2;

  if (photo) {
    const imgRatio = photo.width / photo.height;
    const boxRatio = pBoxW / pBoxH;
    let drawW = pBoxW;
    let drawH = pBoxH;
    if (imgRatio > boxRatio) {
      drawH = pBoxW / imgRatio;
    } else {
      drawW = pBoxH * imgRatio;
    }
    const px = pBoxX + (pBoxW - drawW) / 2;
    const py = pBoxY + (pBoxH - drawH) / 2;
    const format = photo.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
    try {
      doc.addImage(photo.dataUrl, format, px, py, drawW, drawH, undefined, 'MEDIUM');
    } catch {
      // Skip photo if invalid
    }
  } else {
    // Clean subtle placeholder rectangle
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.45 * scale);
    doc.setLineDashPattern([2 * scale, 1.5 * scale], 0);
    doc.rect(pBoxX + 1.5 * scale, pBoxY + 1.5 * scale, pBoxW - 3 * scale, pBoxH - 3 * scale, 'S');
    doc.setLineDashPattern([], 0);
    drawFittedText(
      doc,
      'Photo',
      pBoxX + pBoxW / 2,
      pBoxY + pBoxH / 2,
      pBoxW * 0.8,
      5.0 * scale,
      { align: 'center', color: [148, 163, 184] }
    );
  }

  // Title Row
  drawFittedText(
    doc,
    'Skill Identification Card',
    xRight + (wOp + wCurr + wLevel) / 2,
    yPt + hTitle / 2,
    wOp + wCurr + wLevel - padX * 2,
    6.4 * scale,
    { align: 'center', fontStyle: 'bold' }
  );

  // Metadata Rows
  drawLabelValue(
    doc,
    'Emp.No:',
    card.employeeNumber.trim(),
    xRight + padX,
    yTitleEnd + hMeta / 2,
    wOp + wCurr - padX * 2,
    5.1 * scale
  );
  drawLabelValue(
    doc,
    'Prod.Line:',
    card.productionLine.trim(),
    xCurrEnd + padX,
    yTitleEnd + hMeta / 2,
    wLevel - padX * 2,
    4.85 * scale
  );

  drawLabelValue(
    doc,
    'Emp.Name:',
    card.employeeName.trim(),
    xRight + padX,
    yMeta1End + hMeta / 2,
    wOp + wCurr - padX * 2,
    5.1 * scale
  );
  drawLabelValue(
    doc,
    'Gender -',
    card.gender.trim(),
    xCurrEnd + padX,
    yMeta1End + hMeta / 2,
    wLevel - padX * 2,
    4.85 * scale
  );

  drawFittedText(
    doc,
    'ID Card Issue Date',
    xRight + wOp / 2,
    yMeta2End + hMeta / 2,
    wOp - padX * 1.5,
    4.8 * scale,
    { align: 'center' }
  );
  drawFittedText(
    doc,
    formatDisplayDate(card.issueDate),
    xOpEnd + wCurr / 2,
    yMeta2End + hMeta / 2,
    wCurr - padX * 1.5,
    4.9 * scale,
    { align: 'center', fontStyle: 'bold' }
  );
  drawFittedText(
    doc,
    'Issued By',
    xCurrEnd + wLevel / 2,
    yMeta2End + hMeta / 2,
    wLevel - padX * 1.5,
    4.8 * scale,
    { align: 'center' }
  );

  const revCombined = (() => {
    const num = card.skillRevisionNumber.trim();
    const dt = formatDisplayDate(card.skillRevisionDate);
    if (num && dt) return `${num} / ${dt}`;
    return num || dt || '';
  })();

  drawFittedText(
    doc,
    'Skill revision No. / Date',
    xRight + wOp / 2,
    yMeta3End + hMeta / 2,
    wOp - padX * 1.4,
    4.65 * scale,
    { align: 'center' }
  );
  drawFittedText(
    doc,
    revCombined,
    xOpEnd + wCurr / 2,
    yMeta3End + hMeta / 2,
    wCurr - padX * 1.4,
    4.9 * scale,
    { align: 'center', fontStyle: 'bold' }
  );
  drawFittedText(
    doc,
    card.issuedBy.trim(),
    xCurrEnd + wLevel / 2,
    yMeta3End + hMeta / 2,
    wLevel - padX * 1.4,
    4.9 * scale,
    { align: 'center', fontStyle: 'bold' }
  );

  // Table Headers
  drawFittedText(
    doc,
    'Process / Operation',
    xRight + padX,
    yTopEnd + hTblHdr / 2,
    wOp - padX * 1.5,
    5.15 * scale,
    { align: 'left', fontStyle: 'bold' }
  );
  drawFittedText(
    doc,
    'Current/Multi Skill',
    xOpEnd + wCurr / 2,
    yTopEnd + hTblHdr / 2,
    wCurr - padX * 1.2,
    4.95 * scale,
    { align: 'center', fontStyle: 'bold' }
  );
  drawFittedText(
    doc,
    'Skill Level',
    xCurrEnd + padX,
    yTopEnd + hTblHdr / 2,
    wLevel - padX * 1.5,
    5.15 * scale,
    { align: 'left', fontStyle: 'bold' }
  );

  // 9 Operation Rows + Assigned Skill Values
  PRODUCTION_OPERATIONS.forEach((op, idx) => {
    const cy = yTblHdrEnd + idx * hOp + hOp / 2;
    drawFittedText(
      doc,
      op.label,
      xRight + padX,
      cy,
      wOp - padX * 1.6,
      4.65 * scale,
      { align: 'left' }
    );
    const val = card.skills[op.key];
    if (val) {
      drawFittedText(
        doc,
        val,
        xOpEnd + wCurr / 2,
        cy,
        wCurr - padX * 1.2,
        5.05 * scale,
        { align: 'center', fontStyle: 'bold' }
      );
    }
  });

  // Merged Skill Level Legend
  SKILL_LEGEND_ROWS.forEach((legend) => {
    if (!legend.label) return;
    const spanTop = yTblHdrEnd + legend.startIndex * hOp;
    const cy = spanTop + (legend.rowSpan * hOp) / 2;
    drawFittedText(
      doc,
      legend.label,
      xCurrEnd + padX,
      cy,
      wLevel - padX * 1.6,
      4.95 * scale,
      { align: 'left' }
    );
  });

  // Document Footer Row
  const footerCy = yBodyEnd + hFooter / 2;
  drawFittedText(
    doc,
    `Doc No. : ${footer.docNo}`,
    xLeft + wLeft / 2,
    footerCy,
    wLeft * 0.92,
    4.9 * scale,
    { align: 'center', fontStyle: 'bold' }
  );
  drawFittedText(
    doc,
    `Issue Date:${footer.issueDate}`,
    xRight + wOp / 2,
    footerCy,
    wOp * 0.92,
    4.9 * scale,
    { align: 'center', fontStyle: 'bold' }
  );
  drawFittedText(
    doc,
    'Rev.No./Date',
    xOpEnd + wCurr / 2,
    footerCy,
    wCurr * 0.92,
    4.9 * scale,
    { align: 'center', fontStyle: 'bold' }
  );
  drawFittedText(
    doc,
    footer.revNoDate,
    xCurrEnd + wLevel / 2,
    footerCy,
    wLevel * 0.92,
    4.9 * scale,
    { align: 'center', fontStyle: 'bold' }
  );

  // ================= GRID LINES & BORDERS =================
  doc.setDrawColor(0, 0, 0);

  // Thin horizontal lines inside metadata
  doc.setLineWidth(lwThin);
  doc.line(xRight, yMeta1End, xEnd, yMeta1End);
  doc.line(xRight, yMeta2End, xEnd, yMeta2End);
  doc.line(xRight, yMeta3End, xEnd, yMeta3End);

  // Thin horizontal lines inside operations table (merged legend respected!)
  for (let i = 0; i < 8; i++) {
    const yLine = yTblHdrEnd + (i + 1) * hOp;
    const extendsToRightEdge = i === 1 || i === 3 || i === 5 || i === 7;
    doc.line(xRight, yLine, extendsToRightEdge ? xEnd : xCurrEnd, yLine);
  }

  // Medium vertical dividers
  doc.setLineWidth(lwMid);
  doc.line(xCurrEnd, yTitleEnd, xCurrEnd, yPt + hPt);
  doc.line(xOpEnd, yMeta2End, xOpEnd, yPt + hPt);

  // Heavy structural dividers
  doc.setLineWidth(lwHeavy);
  doc.line(xRight, yTitleEnd, xEnd, yTitleEnd);
  doc.line(xLeft, yTopEnd, xEnd, yTopEnd);
  doc.line(xRight, yTblHdrEnd, xEnd, yTblHdrEnd);
  doc.line(xLeft, yBodyEnd, xEnd, yBodyEnd);
  doc.line(xRight, yPt, xRight, yPt + hPt);

  // Outer rectangular border
  doc.rect(xPt, yPt, wPt, hPt, 'S');
}

/**
 * High-DPI offscreen canvas renderer used exclusively when cards are placed rotated 90°
 * so every PDF viewer renders rotated text and borders identically at 450 DPI.
 */
async function renderCardRotated90DataUrl(
  card: EmployeeCard,
  footer: DocumentFooterSettings,
  cardWidthCm: number,
  cardHeightCm: number,
  logoImg: HTMLImageElement | null,
  photoImg: HTMLImageElement | null
): Promise<string> {
  // 450 DPI equivalent for razor-sharp print lines
  const pxPerCm = 180;
  const cw = Math.max(400, Math.round(cardWidthCm * pxPerCm));
  const ch = Math.max(240, Math.round(cardHeightCm * pxPerCm));

  const cardCanvas = document.createElement('canvas');
  cardCanvas.width = cw;
  cardCanvas.height = ch;
  const ctx = cardCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable for rotated PDF rendering.');

  const xRight = cw * CARD_GEOMETRY.colLeft;
  const xOpEnd = cw * CARD_GEOMETRY.opEnd;
  const xCurrEnd = cw * CARD_GEOMETRY.currentEnd;
  const wLeft = xRight;
  const wOp = xOpEnd - xRight;
  const wCurr = xCurrEnd - xOpEnd;
  const wLevel = cw - xCurrEnd;

  const hTitle = ch * CARD_GEOMETRY.rowTitle;
  const hMeta = ch * CARD_GEOMETRY.rowMeta;
  const hTopTotal = ch * CARD_GEOMETRY.topSectionHeight;
  const hTblHdr = ch * CARD_GEOMETRY.rowTableHeader;
  const hOp = ch * CARD_GEOMETRY.rowOp;
  const hBodyTotal = ch * CARD_GEOMETRY.bodySectionHeight;
  const hFooter = ch * CARD_GEOMETRY.rowFooter;

  const yTitleEnd = hTitle;
  const yMeta1End = yTitleEnd + hMeta;
  const yMeta2End = yMeta1End + hMeta;
  const yMeta3End = yMeta2End + hMeta;
  const yTopEnd = hTopTotal;
  const yTblHdrEnd = yTopEnd + hTblHdr;
  const yBodyEnd = yTopEnd + hBodyTotal;

  const u = Math.min(cw / 900, ch / 500);
  const padX = Math.max(4, wOp * 0.028);

  const fitFont = (text: string, maxW: number, size: number, weight: string) => {
    ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
    const m = ctx.measureText(text).width;
    if (m > maxW && maxW > 10) {
      const scaled = Math.max(8, size * (maxW / m));
      ctx.font = `${weight} ${scaled}px Arial, Helvetica, sans-serif`;
    }
  };

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, cw, ch);

  if (logoImg) {
    const maxW = wLeft * 0.88;
    const maxH = hTopTotal * 0.62;
    const ratio = logoImg.naturalWidth / logoImg.naturalHeight;
    let lw = maxW;
    let lh = lw / ratio;
    if (lh > maxH) {
      lh = maxH;
      lw = lh * ratio;
    }
    ctx.drawImage(logoImg, (wLeft - lw) / 2, hTopTotal * 0.42 - lh / 2, lw, lh);
  }

  ctx.fillStyle = '#001B87';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitFont(footer.companyName, wLeft * 0.92, 16.5 * u, '700');
  ctx.fillText(footer.companyName, wLeft / 2, yTopEnd - hTopTotal * 0.14);

  const pPadX = wLeft * 0.08;
  const pPadY = hBodyTotal * 0.05;
  const pBoxW = wLeft - pPadX * 2;
  const pBoxH = hBodyTotal - pPadY * 2;
  if (photoImg) {
    const ir = photoImg.naturalWidth / photoImg.naturalHeight;
    const br = pBoxW / pBoxH;
    let dw = pBoxW;
    let dh = pBoxH;
    if (ir > br) dh = pBoxW / ir;
    else dw = pBoxH * ir;
    ctx.drawImage(photoImg, pPadX + (pBoxW - dw) / 2, yTopEnd + pPadY + (pBoxH - dh) / 2, dw, dh);
  }

  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  fitFont('Skill Identification Card', cw - xRight - padX * 2, 21.5 * u, '700');
  ctx.fillText('Skill Identification Card', xRight + (cw - xRight) / 2, hTitle / 2);

  const drawCVLabelVal = (lbl: string, val: string, x: number, y: number, maxW: number, sz: number) => {
    ctx.textAlign = 'left';
    ctx.font = `400 ${sz}px Arial, Helvetica, sans-serif`;
    const lw = ctx.measureText(lbl + (val ? ' ' : '')).width;
    ctx.font = `700 ${sz}px Arial, Helvetica, sans-serif`;
    const vw = val ? ctx.measureText(val).width : 0;
    let fsz = sz;
    if (lw + vw > maxW && maxW > 12) fsz = Math.max(8, sz * (maxW / (lw + vw)));
    ctx.font = `400 ${fsz}px Arial, Helvetica, sans-serif`;
    ctx.fillText(lbl, x, y);
    if (val) {
      const alw = ctx.measureText(lbl + ' ').width;
      ctx.font = `700 ${fsz}px Arial, Helvetica, sans-serif`;
      ctx.fillText(val, x + alw, y);
    }
  };

  drawCVLabelVal('Emp.No:', card.employeeNumber.trim(), xRight + padX, yTitleEnd + hMeta / 2, wOp + wCurr - padX * 2, 17.5 * u);
  drawCVLabelVal('Prod.Line:', card.productionLine.trim(), xCurrEnd + padX, yTitleEnd + hMeta / 2, wLevel - padX * 2, 16.5 * u);
  drawCVLabelVal('Emp.Name:', card.employeeName.trim(), xRight + padX, yMeta1End + hMeta / 2, wOp + wCurr - padX * 2, 17.5 * u);
  drawCVLabelVal('Gender -', card.gender.trim(), xCurrEnd + padX, yMeta1End + hMeta / 2, wLevel - padX * 2, 16.5 * u);

  ctx.textAlign = 'center';
  fitFont('ID Card Issue Date', wOp - padX * 1.5, 16.5 * u, '400');
  ctx.fillText('ID Card Issue Date', xRight + wOp / 2, yMeta2End + hMeta / 2);
  const dtStr = formatDisplayDate(card.issueDate);
  if (dtStr) {
    fitFont(dtStr, wCurr - padX * 1.5, 16.5 * u, '700');
    ctx.fillText(dtStr, xOpEnd + wCurr / 2, yMeta2End + hMeta / 2);
  }
  fitFont('Issued By', wLevel - padX * 1.5, 16.5 * u, '400');
  ctx.fillText('Issued By', xCurrEnd + wLevel / 2, yMeta2End + hMeta / 2);

  fitFont('Skill revision No. / Date', wOp - padX * 1.4, 16 * u, '400');
  ctx.fillText('Skill revision No. / Date', xRight + wOp / 2, yMeta3End + hMeta / 2);
  const revTxt = (() => {
    const n = card.skillRevisionNumber.trim();
    const d = formatDisplayDate(card.skillRevisionDate);
    return n && d ? `${n} / ${d}` : n || d || '';
  })();
  if (revTxt) {
    fitFont(revTxt, wCurr - padX * 1.4, 16.5 * u, '700');
    ctx.fillText(revTxt, xOpEnd + wCurr / 2, yMeta3End + hMeta / 2);
  }
  if (card.issuedBy.trim()) {
    fitFont(card.issuedBy.trim(), wLevel - padX * 1.4, 16.5 * u, '700');
    ctx.fillText(card.issuedBy.trim(), xCurrEnd + wLevel / 2, yMeta3End + hMeta / 2);
  }

  ctx.textAlign = 'left';
  fitFont('Process / Operation', wOp - padX * 1.5, 17.5 * u, '700');
  ctx.fillText('Process / Operation', xRight + padX, yTopEnd + hTblHdr / 2);
  ctx.textAlign = 'center';
  fitFont('Current/Multi Skill', wCurr - padX * 1.2, 17 * u, '700');
  ctx.fillText('Current/Multi Skill', xOpEnd + wCurr / 2, yTopEnd + hTblHdr / 2);
  ctx.textAlign = 'left';
  fitFont('Skill Level', wLevel - padX * 1.5, 17.5 * u, '700');
  ctx.fillText('Skill Level', xCurrEnd + padX, yTopEnd + hTblHdr / 2);

  PRODUCTION_OPERATIONS.forEach((op, idx) => {
    const cy = yTblHdrEnd + idx * hOp + hOp / 2;
    ctx.textAlign = 'left';
    fitFont(op.label, wOp - padX * 1.6, 16.5 * u, '400');
    ctx.fillText(op.label, xRight + padX, cy);
    const val = card.skills[op.key];
    if (val) {
      ctx.textAlign = 'center';
      fitFont(val, wCurr - padX * 1.2, 17 * u, '700');
      ctx.fillText(val, xOpEnd + wCurr / 2, cy);
    }
  });

  SKILL_LEGEND_ROWS.forEach((legend) => {
    if (!legend.label) return;
    const cy = yTblHdrEnd + legend.startIndex * hOp + (legend.rowSpan * hOp) / 2;
    ctx.textAlign = 'left';
    fitFont(legend.label, wLevel - padX * 1.6, 17.5 * u, '400');
    ctx.fillText(legend.label, xCurrEnd + padX, cy);
  });

  const fCy = yBodyEnd + hFooter / 2;
  ctx.textAlign = 'center';
  fitFont(`Doc No. : ${footer.docNo}`, wLeft * 0.92, 17 * u, '700');
  ctx.fillText(`Doc No. : ${footer.docNo}`, wLeft / 2, fCy);
  fitFont(`Issue Date:${footer.issueDate}`, wOp * 0.92, 17 * u, '700');
  ctx.fillText(`Issue Date:${footer.issueDate}`, xRight + wOp / 2, fCy);
  fitFont('Rev.No./Date', wCurr * 0.92, 17 * u, '700');
  ctx.fillText('Rev.No./Date', xOpEnd + wCurr / 2, fCy);
  fitFont(footer.revNoDate, wLevel * 0.92, 17 * u, '700');
  ctx.fillText(footer.revNoDate, xCurrEnd + wLevel / 2, fCy);

  // Borders
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = Math.max(1.5, 2.2 * u);
  [yMeta1End, yMeta2End, yMeta3End].forEach((yLine) => {
    ctx.beginPath();
    ctx.moveTo(xRight, yLine);
    ctx.lineTo(cw, yLine);
    ctx.stroke();
  });
  for (let i = 0; i < 8; i++) {
    const yLine = yTblHdrEnd + (i + 1) * hOp;
    const full = i === 1 || i === 3 || i === 5 || i === 7;
    ctx.beginPath();
    ctx.moveTo(xRight, yLine);
    ctx.lineTo(full ? cw : xCurrEnd, yLine);
    ctx.stroke();
  }

  ctx.lineWidth = Math.max(2, 3.0 * u);
  ctx.beginPath();
  ctx.moveTo(xCurrEnd, yTitleEnd);
  ctx.lineTo(xCurrEnd, ch);
  ctx.moveTo(xOpEnd, yMeta2End);
  ctx.lineTo(xOpEnd, ch);
  ctx.stroke();

  const heavy = Math.max(3, 5.2 * u);
  ctx.lineWidth = heavy;
  ctx.beginPath();
  ctx.moveTo(xRight, yTitleEnd);
  ctx.lineTo(cw, yTitleEnd);
  ctx.moveTo(0, yTopEnd);
  ctx.lineTo(cw, yTopEnd);
  ctx.moveTo(xRight, yTblHdrEnd);
  ctx.lineTo(cw, yTblHdrEnd);
  ctx.moveTo(0, yBodyEnd);
  ctx.lineTo(cw, yBodyEnd);
  ctx.moveTo(xRight, 0);
  ctx.lineTo(xRight, ch);
  ctx.stroke();

  ctx.strokeRect(heavy / 2, heavy / 2, cw - heavy, ch - heavy);

  // Rotate 90 degrees clockwise onto final canvas
  const rot = document.createElement('canvas');
  rot.width = ch;
  rot.height = cw;
  const rctx = rot.getContext('2d');
  if (!rctx) throw new Error('Rotation canvas context unavailable.');
  rctx.fillStyle = '#FFFFFF';
  rctx.fillRect(0, 0, rot.width, rot.height);
  rctx.translate(rot.width / 2, rot.height / 2);
  rctx.rotate(Math.PI / 2);
  rctx.drawImage(cardCanvas, -cw / 2, -ch / 2);

  return rot.toDataURL('image/png');
}

function drawCutGuides(doc: jsPDF, xPt: number, yPt: number, wPt: number, hPt: number) {
  const tick = 5;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  // Top-left
  doc.line(xPt - tick, yPt, xPt - 1.5, yPt);
  doc.line(xPt, yPt - tick, xPt, yPt - 1.5);
  // Top-right
  doc.line(xPt + wPt + 1.5, yPt, xPt + wPt + tick, yPt);
  doc.line(xPt + wPt, yPt - tick, xPt + wPt, yPt - 1.5);
  // Bottom-left
  doc.line(xPt - tick, yPt + hPt, xPt - 1.5, yPt + hPt);
  doc.line(xPt, yPt + hPt + 1.5, xPt, yPt + hPt + tick);
  // Bottom-right
  doc.line(xPt + wPt + 1.5, yPt + hPt, xPt + wPt + tick, yPt + hPt);
  doc.line(xPt + wPt, yPt + hPt + 1.5, xPt + wPt, yPt + hPt + tick);
}

async function buildCombinedPdfDoc(
  cards: EmployeeCard[],
  settings: PrintLayoutSettings,
  footer: DocumentFooterSettings,
  layout: CardLayoutResult,
  onProgress?: (current: number, total: number) => void
): Promise<jsPDF> {
  if (!layout.valid || layout.cardsPerPage <= 0) {
    throw new Error(layout.errorMessage || 'Invalid print layout configuration.');
  }
  if (cards.length === 0) {
    throw new Error('No employee cards to export.');
  }

  const { paperWidth, paperHeight } = getPaperSizeCm(settings.paperSize, settings.orientation);
  const paperWPt = cmToPt(paperWidth);
  const paperHPt = cmToPt(paperHeight);

  const doc = new jsPDF({
    orientation: paperWPt > paperHPt ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [paperWPt, paperHPt],
    compress: true,
  });

  // Load logo once
  let logoInfo: LoadedImageInfo | null = null;
  let logoImgEl: HTMLImageElement | null = null;
  const logoSrc = footer.logoDataUrl || DEFAULT_LOGO_PATH;
  try {
    logoInfo = await fetchImageAsDataUrl(logoSrc);
    logoImgEl = await loadImage(logoInfo.dataUrl);
  } catch {
    logoInfo = null;
    logoImgEl = null;
  }

  const totalPages = Math.ceil(cards.length / layout.cardsPerPage);

  for (let p = 0; p < totalPages; p++) {
    if (p > 0) {
      doc.addPage([paperWPt, paperHPt], paperWPt > paperHPt ? 'landscape' : 'portrait');
    }

    const startIdx = p * layout.cardsPerPage;
    const endIdx = Math.min(cards.length, startIdx + layout.cardsPerPage);

    for (let i = startIdx; i < endIdx; i++) {
      const card = cards[i];
      const slot = layout.positions[i];
      const xPt = cmToPt(slot.xCm);
      const yPt = cmToPt(slot.yCm);
      const wPt = cmToPt(slot.slotWidthCm);
      const hPt = cmToPt(slot.slotHeightCm);

      let photoInfo: LoadedImageInfo | null = null;
      let photoImgEl: HTMLImageElement | null = null;
      if (card.photoDataUrl) {
        try {
          photoImgEl = await loadImage(card.photoDataUrl);
          photoInfo = {
            dataUrl: card.photoDataUrl,
            width: photoImgEl.naturalWidth || 1,
            height: photoImgEl.naturalHeight || 1,
          };
        } catch {
          photoInfo = null;
          photoImgEl = null;
        }
      }

      if (slot.rotated) {
        const rotDataUrl = await renderCardRotated90DataUrl(
          card,
          footer,
          slot.cardWidthCm,
          slot.cardHeightCm,
          logoImgEl,
          photoImgEl
        );
        doc.addImage(rotDataUrl, 'PNG', xPt, yPt, wPt, hPt, undefined, 'FAST');
      } else {
        drawCardVector(doc, card, footer, logoInfo, photoInfo, xPt, yPt, wPt, hPt);
      }

      if (settings.showCutGuides) {
        drawCutGuides(doc, xPt, yPt, wPt, hPt);
      }

      if (onProgress) {
        onProgress(i + 1, cards.length);
      }

      // Yield briefly every 6 cards so large batches stay responsive
      if ((i + 1) % 6 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
  }

  return doc;
}

export async function generateCombinedPdf(
  cards: EmployeeCard[],
  settings: PrintLayoutSettings,
  footer: DocumentFooterSettings,
  onProgress?: (current: number, total: number) => void
): Promise<string> {
  const layout = calculateLayoutFromSettings(settings, cards.length);
  const doc = await buildCombinedPdfDoc(cards, settings, footer, layout, onProgress);
  const fileName = `ILJIN_Skill_Cards_${settings.paperSize}_${cards.length}_Cards.pdf`;
  doc.save(fileName);
  return fileName;
}

export async function generateSingleCardPdfDoc(
  card: EmployeeCard,
  settings: PrintLayoutSettings,
  footer: DocumentFooterSettings
): Promise<jsPDF> {
  const layout = calculateLayoutFromSettings(settings, 1);
  // Ensure even if page layout has margins/rotation, single card renders crisply at exact cardWidth × cardHeight
  if (layout.valid) {
    return buildCombinedPdfDoc([card], settings, footer, layout);
  }
  const wPt = cmToPt(settings.cardWidthCm);
  const hPt = cmToPt(settings.cardHeightCm);
  const padPt = cmToPt(0.5);
  const doc = new jsPDF({
    orientation: wPt >= hPt ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [wPt + padPt * 2, hPt + padPt * 2],
    compress: true,
  });
  let logoInfo: LoadedImageInfo | null = null;
  try {
    logoInfo = await fetchImageAsDataUrl(footer.logoDataUrl || DEFAULT_LOGO_PATH);
  } catch {
    logoInfo = null;
  }
  let photoInfo: LoadedImageInfo | null = null;
  if (card.photoDataUrl) {
    try {
      const img = await loadImage(card.photoDataUrl);
      photoInfo = {
        dataUrl: card.photoDataUrl,
        width: img.naturalWidth || 1,
        height: img.naturalHeight || 1,
      };
    } catch {
      photoInfo = null;
    }
  }
  drawCardVector(doc, card, footer, logoInfo, photoInfo, padPt, padPt, wPt, hPt);
  return doc;
}

export async function downloadSingleCardPdf(
  card: EmployeeCard,
  settings: PrintLayoutSettings,
  footer: DocumentFooterSettings
): Promise<string> {
  const doc = await generateSingleCardPdfDoc(card, settings, footer);
  const safeId = sanitizeFilename(card.employeeNumber || 'EMP');
  const safeName = sanitizeFilename(card.employeeName || 'Card');
  const fileName = `ILJIN_SkillCard_${safeId}_${safeName}.pdf`;
  doc.save(fileName);
  return fileName;
}

export async function downloadIndividualPdfsZip(
  cards: EmployeeCard[],
  settings: PrintLayoutSettings,
  footer: DocumentFooterSettings,
  onProgress?: (current: number, total: number) => void
): Promise<string> {
  if (cards.length === 0) {
    throw new Error('No employee cards to export.');
  }
  const zip = new JSZip();

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i];
    const doc = await generateSingleCardPdfDoc(card, settings, footer);
    const blob = doc.output('blob');
    const safeId = sanitizeFilename(card.employeeNumber || `CARD_${i + 1}`);
    const safeName = sanitizeFilename(card.employeeName || 'Employee');
    const idx = String(i + 1).padStart(2, '0');
    zip.file(`${idx}_${safeId}_${safeName}.pdf`, blob);
    if (onProgress) onProgress(i + 1, cards.length);
    if ((i + 1) % 4 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipName = `ILJIN_Individual_Skill_Cards_${cards.length}.zip`;
  const url = URL.createObjectURL(zipBlob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = zipName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return zipName;
}
