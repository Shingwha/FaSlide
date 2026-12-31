/**
 * PowerPoint 文本垂直模型：行高/段距量化、固定行距基线、文本块高度与垂直锚点。
 * 这是全仓库唯一实现；compiler 用它解析行位置，scene-web 与 pptx 只消费解析结果。
 *
 * 规则均以本机 PowerPoint 导出实测为准（见 tests/unit/contracts/powerpoint.test.ts）：
 * - `a:lnSpc` / `a:spcBef` / `a:spcAft` 按整磅四舍五入；
 * - 固定行距下基线 = 0.75 × 行高；`fs < L < 1.2·fs` 窄带内 ≈ L − 0.25·fs（残差 ≤0.7px）；
 * - 文本块底边 = 末行基线 + 0.25 × 末行最大 run 字号；
 * - 首段 spcBef 与末段 spcAft 不参与布局；垂直锚点在 inset 内框里计算且不 clamp（允许溢出）。
 */

export type PowerPointVerticalAnchor = "top" | "middle" | "bottom";

/** Bullet glyphs per list level, shared by the preview and the native buChar writer. */
export const LIST_BULLET_CHARS = ["•", "◦", "▪", "–"] as const;

const PT_PER_PX = 0.75;
const PX_PER_PT = 4 / 3;

/** Quantize a logical px length to whole typographic points (PowerPoint rounds spacing half-up). */
export function quantizePoints(pxValue: number): number {
  if (!Number.isFinite(pxValue) || pxValue <= 0) return 0;
  return Math.round(pxValue * PT_PER_PX) * PX_PER_PT;
}

/** Baseline offset from the line top for a PowerPoint exact-spaced (spcPts) line. */
export function powerPointBaseline(lineHeightPx: number, fontSizePx: number): number {
  if (lineHeightPx > fontSizePx && lineHeightPx < fontSizePx * 1.2) {
    return lineHeightPx - 0.25 * fontSizePx;
  }
  return 0.75 * lineHeightPx;
}

export interface TextBlockParagraphMetrics {
  /** Line heights in px (already quantized). */
  lineHeights: readonly number[];
  /** Max run font size per line in px; empty lines use the paragraph role size. */
  lineFontSizes: readonly number[];
  /** Authored paragraph spacing in px (quantized inside). */
  spaceBefore: number;
  spaceAfter: number;
}

export interface TextBlockLayout {
  /** Line tops per paragraph, relative to the inner box top (inset excluded). */
  paragraphLineTops: number[][];
  /** Quantized paragraph spacing (written back to IR and OOXML). */
  spaceBefore: number[];
  spaceAfter: number[];
  /** PowerPoint text block height: first line top → last baseline + 0.25 × last line font size. */
  blockHeight: number;
  /** Vertical anchor offset inside the inner box. Never clamped (overflow keeps the anchor). */
  anchorOffset: number;
}

/**
 * Lay out a text block the way PowerPoint positions it inside its inner box.
 * Paragraph gaps are quantized spcAft(prev) + spcBef(next); the first paragraph's
 * spcBef and the last paragraph's spcAft are ignored, matching PowerPoint.
 */
export function layoutTextBlock(
  paragraphs: readonly TextBlockParagraphMetrics[],
  innerHeight: number,
  anchor: PowerPointVerticalAnchor,
): TextBlockLayout {
  const spaceBefore = paragraphs.map((p) => quantizePoints(p.spaceBefore));
  const spaceAfter = paragraphs.map((p) => quantizePoints(p.spaceAfter));
  let blockHeight = 0;
  for (let i = 0; i < paragraphs.length; i++) {
    const p = paragraphs[i]!;
    for (const height of p.lineHeights) blockHeight += height;
    if (i > 0) blockHeight += spaceAfter[i - 1]! + spaceBefore[i]!;
  }
  const lastParagraph = paragraphs[paragraphs.length - 1];
  const lastLines = lastParagraph?.lineHeights.length ?? 0;
  if (lastParagraph && lastLines > 0) {
    const lastHeight = lastParagraph.lineHeights[lastLines - 1]!;
    const lastFont = lastParagraph.lineFontSizes[lastLines - 1] ?? 0;
    blockHeight += 0.25 * lastFont - 0.25 * lastHeight;
  }
  const anchorOffset = anchor === "middle" ? (innerHeight - blockHeight) / 2 : anchor === "bottom" ? innerHeight - blockHeight : 0;
  const paragraphLineTops: number[][] = [];
  let cursor = anchorOffset;
  for (let i = 0; i < paragraphs.length; i++) {
    const p = paragraphs[i]!;
    if (i > 0) cursor += spaceAfter[i - 1]! + spaceBefore[i]!;
    const tops: number[] = [];
    for (const height of p.lineHeights) {
      tops.push(cursor);
      cursor += height;
    }
    paragraphLineTops.push(tops);
  }
  return { paragraphLineTops, spaceBefore, spaceAfter, blockHeight, anchorOffset };
}
