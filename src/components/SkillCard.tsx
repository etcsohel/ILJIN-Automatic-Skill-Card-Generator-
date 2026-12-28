import React, { useMemo } from 'react';
import {
  CARD_GEOMETRY,
  DEFAULT_LOGO_PATH,
  DocumentFooterSettings,
  EmployeeCard,
  PRODUCTION_OPERATIONS,
  SKILL_LEGEND_ROWS,
  formatDisplayDate,
} from '../types/skillCard';

interface SkillCardProps {
  card: EmployeeCard;
  footer: DocumentFooterSettings;
  cardWidthCm?: number;
  cardHeightCm?: number;
  className?: string;
}

/**
 * High-precision SVG recreation of the official ILJIN Electronics
 * Skill Identification Card (Doc No.: IL/F/PRD-169).
 * Renders identically at any preview scale and matches the jsPDF
 * vector coordinates 1:1 via shared CARD_GEOMETRY fractions.
 */
export const SkillCard: React.FC<SkillCardProps> = ({
  card,
  footer,
  cardWidthCm = 9.0,
  cardHeightCm = 5.0,
  className = '',
}) => {
  const safeW = cardWidthCm > 0 ? cardWidthCm : 9;
  const safeH = cardHeightCm > 0 ? cardHeightCm : 5;

  // Use 100 SVG units per cm so stroke widths and font sizes remain exact
  const W = safeW * 100;
  const H = safeH * 100;

  const layout = useMemo(() => {
    const xLeft = 0;
    const xRight = W * CARD_GEOMETRY.colLeft;
    const xOpEnd = W * CARD_GEOMETRY.opEnd;
    const xCurrEnd = W * CARD_GEOMETRY.currentEnd;
    const xEnd = W;

    const wLeft = xRight - xLeft;
    const wOp = xOpEnd - xRight;
    const wCurr = xCurrEnd - xOpEnd;
    const wLevel = xEnd - xCurrEnd;

    const y0 = 0;
    const hTitle = H * CARD_GEOMETRY.rowTitle;
    const hMeta = H * CARD_GEOMETRY.rowMeta;
    const hTopTotal = H * CARD_GEOMETRY.topSectionHeight;
    const hTblHdr = H * CARD_GEOMETRY.rowTableHeader;
    const hOp = H * CARD_GEOMETRY.rowOp;
    const hBodyTotal = H * CARD_GEOMETRY.bodySectionHeight;
    const hFooter = H * CARD_GEOMETRY.rowFooter;

    const yTitleEnd = y0 + hTitle;
    const yMeta1End = yTitleEnd + hMeta;
    const yMeta2End = yMeta1End + hMeta;
    const yMeta3End = yMeta2End + hMeta;
    const yTopEnd = hTopTotal;
    const yTblHdrEnd = yTopEnd + hTblHdr;
    const yBodyEnd = yTopEnd + hBodyTotal;
    const yFooterEnd = H;

    // Typography scales harmoniously with the tighter axis so cells never clip
    const baseUnit = Math.min(W / 900, H / 500);
    const padX = Math.max(4, wOp * 0.025);

    // Outer/major border widths calibrated to industrial document look
    const strokeHeavy = Math.max(2.6, 5.2 * baseUnit);
    const strokeMid = Math.max(1.8, 3.0 * baseUnit);
    const strokeThin = Math.max(1.2, 2.2 * baseUnit);

    // Logo frame inside top-left box (exact 3.236:1 aspect ratio)
    const logoMaxW = wLeft * 0.88;
    const logoMaxH = hTopTotal * 0.62;
    const logoRatio = 1000 / 309;
    let logoW = logoMaxW;
    let logoH = logoW / logoRatio;
    if (logoH > logoMaxH) {
      logoH = logoMaxH;
      logoW = logoH * logoRatio;
    }
    const logoX = (wLeft - logoW) / 2;
    const logoY = hTopTotal * 0.42 - logoH / 2;

    // Photo frame inside lower-left box
    const photoPadX = wLeft * 0.08;
    const photoPadY = hBodyTotal * 0.05;
    const photoX = photoPadX;
    const photoY = yTopEnd + photoPadY;
    const photoW = wLeft - photoPadX * 2;
    const photoH = hBodyTotal - photoPadY * 2;

    return {
      xLeft,
      xRight,
      xOpEnd,
      xCurrEnd,
      xEnd,
      wLeft,
      wOp,
      wCurr,
      wLevel,
      y0,
      hTitle,
      hMeta,
      hTopTotal,
      hTblHdr,
      hOp,
      hBodyTotal,
      hFooter,
      yTitleEnd,
      yMeta1End,
      yMeta2End,
      yMeta3End,
      yTopEnd,
      yTblHdrEnd,
      yBodyEnd,
      yFooterEnd,
      baseUnit,
      padX,
      strokeHeavy,
      strokeMid,
      strokeThin,
      logoX,
      logoY,
      logoW,
      logoH,
      photoX,
      photoY,
      photoW,
      photoH,
    };
  }, [W, H]);

  const u = layout.baseUnit;
  const fontFamily = 'Arial, Helvetica, sans-serif';
  const activeLogo = footer.logoDataUrl || DEFAULT_LOGO_PATH;
  const displayIssueDate = formatDisplayDate(card.issueDate);
  const displayRevText = (() => {
    const num = card.skillRevisionNumber.trim();
    const dt = formatDisplayDate(card.skillRevisionDate);
    if (num && dt) return `${num} / ${dt}`;
    return num || dt || '';
  })();

  const empNoText = card.employeeNumber.trim();
  const empNameText = card.employeeName.trim();
  const prodLineText = card.productionLine.trim();
  const genderText = card.gender.trim();
  const issuedByText = card.issuedBy.trim();

  // Compute smart text fitting helper
  const fitAttr = (text: string, maxWidth: number, fontSize: number) => {
    const estimatedW = text.length * fontSize * 0.57;
    if (estimatedW > maxWidth && maxWidth > 10) {
      return { textLength: maxWidth, lengthAdjust: 'spacingAndGlyphs' as const };
    }
    return {};
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`block bg-white select-none ${className}`}
      style={{ width: '100%', height: '100%' }}
      role="img"
      aria-label={`Skill Identification Card for ${empNameText || empNoText || 'Employee'}`}
    >
      {/* Pure white card background */}
      <rect x={0} y={0} width={W} height={H} fill="#FFFFFF" />

      {/* Top-left: ILJIN Logo + Company Name */}
      <image
        href={activeLogo}
        x={layout.logoX}
        y={layout.logoY}
        width={layout.logoW}
        height={layout.logoH}
        preserveAspectRatio="xMidYMid meet"
      />
      <text
        x={layout.wLeft / 2}
        y={layout.yTopEnd - 12 * u}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={16.5 * u}
        fontWeight="700"
        fill="#001B87"
        {...fitAttr(footer.companyName, layout.wLeft * 0.92, 16.5 * u)}
      >
        {footer.companyName}
      </text>

      {/* Bottom-left: Employee Photograph Area */}
      {card.photoDataUrl ? (
        <image
          href={card.photoDataUrl}
          x={layout.photoX}
          y={layout.photoY}
          width={layout.photoW}
          height={layout.photoH}
          preserveAspectRatio="xMidYMid slice"
        />
      ) : (
        <g>
          <rect
            x={layout.photoX + 4 * u}
            y={layout.photoY + 4 * u}
            width={Math.max(10, layout.photoW - 8 * u)}
            height={Math.max(10, layout.photoH - 8 * u)}
            fill="#F8FAFC"
            stroke="#CBD5E1"
            strokeWidth={1.6 * u}
            strokeDasharray={`${8 * u} ${6 * u}`}
          />
          <circle
            cx={layout.photoX + layout.photoW / 2}
            cy={layout.photoY + layout.photoH * 0.39}
            r={Math.min(layout.photoW, layout.photoH) * 0.14}
            fill="#CBD5E1"
          />
          <path
            d={`M ${layout.photoX + layout.photoW * 0.28} ${layout.photoY + layout.photoH * 0.69}
                C ${layout.photoX + layout.photoW * 0.28} ${layout.photoY + layout.photoH * 0.56},
                  ${layout.photoX + layout.photoW * 0.72} ${layout.photoY + layout.photoH * 0.56},
                  ${layout.photoX + layout.photoW * 0.72} ${layout.photoY + layout.photoH * 0.69}`}
            fill="#CBD5E1"
          />
          <text
            x={layout.photoX + layout.photoW / 2}
            y={layout.photoY + layout.photoH * 0.84}
            textAnchor="middle"
            fontFamily={fontFamily}
            fontSize={16 * u}
            fill="#64748B"
          >
            Employee Photo
          </text>
        </g>
      )}

      {/* Right Top Row 1: Title */}
      <text
        x={(layout.xRight + W) / 2}
        y={layout.yTitleEnd - layout.hTitle * 0.27}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={21.5 * u}
        fontWeight="700"
        fill="#000000"
      >
        Skill Identification Card
      </text>

      {/* Right Top Row 2: Emp.No | Prod.Line */}
      <text
        x={layout.xRight + layout.padX}
        y={layout.yMeta1End - layout.hMeta * 0.28}
        textAnchor="start"
        fontFamily={fontFamily}
        fontSize={17.5 * u}
        fill="#000000"
        {...fitAttr(
          `Emp.No: ${empNoText}`,
          layout.wOp + layout.wCurr - layout.padX * 2,
          17.5 * u
        )}
      >
        <tspan fontWeight="400">Emp.No:</tspan>
        {empNoText ? <tspan fontWeight="600"> {empNoText}</tspan> : null}
      </text>
      <text
        x={layout.xCurrEnd + layout.padX}
        y={layout.yMeta1End - layout.hMeta * 0.28}
        textAnchor="start"
        fontFamily={fontFamily}
        fontSize={16.5 * u}
        fill="#000000"
        {...fitAttr(
          `Prod.Line: ${prodLineText}`,
          layout.wLevel - layout.padX * 2,
          16.5 * u
        )}
      >
        <tspan fontWeight="400">Prod.Line:</tspan>
        {prodLineText ? <tspan fontWeight="600"> {prodLineText}</tspan> : null}
      </text>

      {/* Right Top Row 3: Emp.Name | Gender */}
      <text
        x={layout.xRight + layout.padX}
        y={layout.yMeta2End - layout.hMeta * 0.28}
        textAnchor="start"
        fontFamily={fontFamily}
        fontSize={17.5 * u}
        fill="#000000"
        {...fitAttr(
          `Emp.Name: ${empNameText}`,
          layout.wOp + layout.wCurr - layout.padX * 2,
          17.5 * u
        )}
      >
        <tspan fontWeight="400">Emp.Name:</tspan>
        {empNameText ? <tspan fontWeight="600"> {empNameText}</tspan> : null}
      </text>
      <text
        x={layout.xCurrEnd + layout.padX}
        y={layout.yMeta2End - layout.hMeta * 0.28}
        textAnchor="start"
        fontFamily={fontFamily}
        fontSize={16.5 * u}
        fill="#000000"
        {...fitAttr(
          `Gender - ${genderText}`,
          layout.wLevel - layout.padX * 2,
          16.5 * u
        )}
      >
        <tspan fontWeight="400">Gender -</tspan>
        {genderText ? <tspan fontWeight="600"> {genderText}</tspan> : null}
      </text>

      {/* Right Top Row 4: ID Card Issue Date | value | Issued By */}
      <text
        x={layout.xRight + layout.wOp / 2}
        y={layout.yMeta3End - layout.hMeta * 0.28}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={16.5 * u}
        fill="#000000"
      >
        ID Card Issue Date
      </text>
      {displayIssueDate && (
        <text
          x={layout.xOpEnd + layout.wCurr / 2}
          y={layout.yMeta3End - layout.hMeta * 0.28}
          textAnchor="middle"
          fontFamily={fontFamily}
          fontSize={16.5 * u}
          fontWeight="600"
          fill="#000000"
          {...fitAttr(displayIssueDate, layout.wCurr - layout.padX * 2, 16.5 * u)}
        >
          {displayIssueDate}
        </text>
      )}
      <text
        x={layout.xCurrEnd + layout.wLevel / 2}
        y={layout.yMeta3End - layout.hMeta * 0.28}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={16.5 * u}
        fill="#000000"
      >
        Issued By
      </text>

      {/* Right Top Row 5: Skill revision No. / Date | value | Issued By Name */}
      <text
        x={layout.xRight + layout.wOp / 2}
        y={layout.yTopEnd - layout.hMeta * 0.28}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={16 * u}
        fill="#000000"
        {...fitAttr('Skill revision No. / Date', layout.wOp - layout.padX * 1.5, 16 * u)}
      >
        Skill revision No. / Date
      </text>
      {displayRevText && (
        <text
          x={layout.xOpEnd + layout.wCurr / 2}
          y={layout.yTopEnd - layout.hMeta * 0.28}
          textAnchor="middle"
          fontFamily={fontFamily}
          fontSize={16.5 * u}
          fontWeight="600"
          fill="#000000"
          {...fitAttr(displayRevText, layout.wCurr - layout.padX * 1.5, 16.5 * u)}
        >
          {displayRevText}
        </text>
      )}
      {issuedByText && (
        <text
          x={layout.xCurrEnd + layout.wLevel / 2}
          y={layout.yTopEnd - layout.hMeta * 0.28}
          textAnchor="middle"
          fontFamily={fontFamily}
          fontSize={16.5 * u}
          fontWeight="600"
          fill="#000000"
          {...fitAttr(issuedByText, layout.wLevel - layout.padX * 1.5, 16.5 * u)}
        >
          {issuedByText}
        </text>
      )}

      {/* Skill Table Header */}
      <text
        x={layout.xRight + layout.padX}
        y={layout.yTblHdrEnd - layout.hTblHdr * 0.28}
        textAnchor="start"
        fontFamily={fontFamily}
        fontSize={17.5 * u}
        fontWeight="700"
        fill="#000000"
      >
        Process / Operation
      </text>
      <text
        x={layout.xOpEnd + layout.wCurr / 2}
        y={layout.yTblHdrEnd - layout.hTblHdr * 0.28}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={17 * u}
        fontWeight="700"
        fill="#000000"
        {...fitAttr('Current/Multi Skill', layout.wCurr - layout.padX * 1.2, 17 * u)}
      >
        Current/Multi Skill
      </text>
      <text
        x={layout.xCurrEnd + layout.padX}
        y={layout.yTblHdrEnd - layout.hTblHdr * 0.28}
        textAnchor="start"
        fontFamily={fontFamily}
        fontSize={17.5 * u}
        fontWeight="700"
        fill="#000000"
      >
        Skill Level
      </text>

      {/* 9 Production Operations + Assigned Skill Values */}
      {PRODUCTION_OPERATIONS.map((op, i) => {
        const rowTop = layout.yTblHdrEnd + i * layout.hOp;
        const textY = rowTop + layout.hOp * 0.69;
        const assigned = card.skills[op.key] || '';
        return (
          <g key={op.key}>
            <text
              x={layout.xRight + layout.padX}
              y={textY}
              textAnchor="start"
              fontFamily={fontFamily}
              fontSize={16.5 * u}
              fill="#000000"
              {...fitAttr(op.label, layout.wOp - layout.padX * 1.8, 16.5 * u)}
            >
              {op.label}
            </text>
            {assigned && (
              <text
                x={layout.xOpEnd + layout.wCurr / 2}
                y={textY}
                textAnchor="middle"
                fontFamily={fontFamily}
                fontSize={17 * u}
                fontWeight="700"
                fill="#000000"
              >
                {assigned}
              </text>
            )}
          </g>
        );
      })}

      {/* Fixed Merged-Cell Skill Level Legend in Rightmost Column */}
      {SKILL_LEGEND_ROWS.map((legend) => {
        const spanTop = layout.yTblHdrEnd + legend.startIndex * layout.hOp;
        const spanHeight = legend.rowSpan * layout.hOp;
        if (!legend.label) return null;
        return (
          <text
            key={legend.label}
            x={layout.xCurrEnd + layout.padX}
            y={spanTop + spanHeight / 2 + 5.5 * u}
            textAnchor="start"
            fontFamily={fontFamily}
            fontSize={17.5 * u}
            fill="#000000"
            {...fitAttr(legend.label, layout.wLevel - layout.padX * 2, 17.5 * u)}
          >
            {legend.label}
          </text>
        );
      })}

      {/* Document Footer Row */}
      <text
        x={layout.wLeft / 2}
        y={layout.yBodyEnd + layout.hFooter * 0.62}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={17 * u}
        fontWeight="700"
        fill="#000000"
        {...fitAttr(`Doc No. : ${footer.docNo}`, layout.wLeft * 0.92, 17 * u)}
      >
        Doc No. : {footer.docNo}
      </text>
      <text
        x={layout.xRight + layout.wOp / 2}
        y={layout.yBodyEnd + layout.hFooter * 0.62}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={17 * u}
        fontWeight="700"
        fill="#000000"
        {...fitAttr(`Issue Date:${footer.issueDate}`, layout.wOp * 0.92, 17 * u)}
      >
        Issue Date:{footer.issueDate}
      </text>
      <text
        x={layout.xOpEnd + layout.wCurr / 2}
        y={layout.yBodyEnd + layout.hFooter * 0.62}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={17 * u}
        fontWeight="700"
        fill="#000000"
        {...fitAttr('Rev.No./Date', layout.wCurr * 0.92, 17 * u)}
      >
        Rev.No./Date
      </text>
      <text
        x={layout.xCurrEnd + layout.wLevel / 2}
        y={layout.yBodyEnd + layout.hFooter * 0.62}
        textAnchor="middle"
        fontFamily={fontFamily}
        fontSize={17 * u}
        fontWeight="700"
        fill="#000000"
        {...fitAttr(footer.revNoDate, layout.wLevel * 0.92, 17 * u)}
      >
        {footer.revNoDate}
      </text>

      {/* ============ GRID LINES & BORDERS (DRAWN ABOVE FILLS) ============ */}
      {/* Horizontal thin lines inside Right Top metadata */}
      <line x1={layout.xRight} y1={layout.yMeta1End} x2={W} y2={layout.yMeta1End} stroke="#000" strokeWidth={layout.strokeThin} />
      <line x1={layout.xRight} y1={layout.yMeta2End} x2={W} y2={layout.yMeta2End} stroke="#000" strokeWidth={layout.strokeThin} />
      <line x1={layout.xRight} y1={layout.yMeta3End} x2={W} y2={layout.yMeta3End} stroke="#000" strokeWidth={layout.strokeThin} />

      {/* Horizontal lines inside Operation Table (Col A & Col B) */}
      {PRODUCTION_OPERATIONS.slice(0, 8).map((op, i) => {
        const yLine = layout.yTblHdrEnd + (i + 1) * layout.hOp;
        // Draw across Col C only at merged cell boundaries: after row 1 (i=1), row 3 (i=3), row 5 (i=5), row 7 (i=7)
        const endsOnColC = i === 1 || i === 3 || i === 5 || i === 7;
        return (
          <line
            key={`h-${op.key}`}
            x1={layout.xRight}
            y1={yLine}
            x2={endsOnColC ? W : layout.xCurrEnd}
            y2={yLine}
            stroke="#000"
            strokeWidth={layout.strokeThin}
          />
        );
      })}

      {/* Vertical lines in Right Top Metadata */}
      {/* Col B / Col C divider starts below Title row */}
      <line
        x1={layout.xCurrEnd}
        y1={layout.yTitleEnd}
        x2={layout.xCurrEnd}
        y2={H}
        stroke="#000"
        strokeWidth={layout.strokeMid}
      />
      {/* Col A / Col B divider: metadata rows 4-5, table header + 9 ops, and footer */}
      <line
        x1={layout.xOpEnd}
        y1={layout.yMeta2End}
        x2={layout.xOpEnd}
        y2={layout.yTopEnd}
        stroke="#000"
        strokeWidth={layout.strokeMid}
      />
      <line
        x1={layout.xOpEnd}
        y1={layout.yTopEnd}
        x2={layout.xOpEnd}
        y2={H}
        stroke="#000"
        strokeWidth={layout.strokeMid}
      />

      {/* Heavy structural dividers */}
      {/* Under Title row */}
      <line x1={layout.xRight} y1={layout.yTitleEnd} x2={W} y2={layout.yTitleEnd} stroke="#000" strokeWidth={layout.strokeHeavy} />
      {/* Full width divider between Logo/Header and Photo/Table */}
      <line x1={0} y1={layout.yTopEnd} x2={W} y2={layout.yTopEnd} stroke="#000" strokeWidth={layout.strokeHeavy} />
      {/* Under Table Header row */}
      <line x1={layout.xRight} y1={layout.yTblHdrEnd} x2={W} y2={layout.yTblHdrEnd} stroke="#000" strokeWidth={layout.strokeHeavy} />
      {/* Full width divider above Footer row */}
      <line x1={0} y1={layout.yBodyEnd} x2={W} y2={layout.yBodyEnd} stroke="#000" strokeWidth={layout.strokeHeavy} />
      {/* Full height heavy divider separating Left Column (Logo/Photo) and Right Table */}
      <line x1={layout.xRight} y1={0} x2={layout.xRight} y2={H} stroke="#000" strokeWidth={layout.strokeHeavy} />

      {/* Outer heavy rectangular card border (inset by half stroke so edges never clip in SVG/PDF) */}
      <rect
        x={layout.strokeHeavy / 2}
        y={layout.strokeHeavy / 2}
        width={W - layout.strokeHeavy}
        height={H - layout.strokeHeavy}
        fill="none"
        stroke="#000000"
        strokeWidth={layout.strokeHeavy}
      />
    </svg>
  );
};
