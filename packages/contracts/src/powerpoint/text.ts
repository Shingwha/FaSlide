/**
 * PowerPoint 文本垂直模型：行高/段距量化、固定行距基线、文本块高度与垂直锚点。
 * 这是全仓库唯一实现；compiler 用它解析行位置，scene-web 与 pptx 只消费解析结果。
 *
 * 规则均以本机 PowerPoint 导出实测为准（见 tests/unit/contracts/powerpoint.test.ts）：
 * - `a:lnSpc` / `a:spcBef` / `a:spcAft` 按整磅四舍五入；
 * - 固定行距下基线 = 0.75 × 行高；`fs < L ≤ 1.2·fs` 窄带内 ≈ L − 0.25·fs（残差 ≤0.7px）；
 * - 文本块底边 = 末行基线 + 0.25 × 末行最大 run 字号；
 * - 首段 spcBef 与末段 spcAft 不参与布局；垂直锚点在 inset 内框里计算且不 clamp（允许溢出）。
 * - PowerPoint 的锚点只居中上述“块”；调用方传入每行字形的视觉边界后，
 *   `layoutTextBlock` 另外给出 middle/bottom 的视觉位移 `verticalShift`（不修改块坐标）。
 * - 字距（kerning）仅在字体有传统 `kern` 表且 run 字号 ≥12pt（`kern="1200"`）时生效；
 *   居中/右对齐的行宽包含末尾 tracking，需用 `opticalHorizontalShift` 补偿视觉对齐。
 */

import type { Insets } from "../units";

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
  if (lineHeightPx > fontSizePx && lineHeightPx <= fontSizePx * 1.2) {
    return lineHeightPx - 0.25 * fontSizePx;
  }
  return 0.75 * lineHeightPx;
}

/** Visual extent of a line around its baseline, in px (positive distances). */
export interface TextBlockLineOpticalBounds {
  /** Extent above the baseline. */
  ascent: number;
  /** Extent below the baseline. */
  descent: number;
}

export interface TextBlockParagraphMetrics {
  /** Line heights in px (already quantized). */
  lineHeights: readonly number[];
  /** Max run font size per line in px; empty lines use the paragraph role size. */
  lineFontSizes: readonly number[];
  /** Authored paragraph spacing in px (quantized inside). */
  spaceBefore: number;
  spaceAfter: number;
  /** Optional per-line visual bounds; when every line has one, enables optical anchoring. */
  lineOpticalBounds?: readonly TextBlockLineOpticalBounds[];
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
  /**
   * Optical shift for middle/bottom anchors, in px (positive moves the block down).
   * Not applied to `paragraphLineTops`; consumers add it to line tops and mirror it in
   * OOXML insets/margins. Always 0 for top anchors or when optical bounds are absent.
   */
  verticalShift: number;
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
  let verticalShift = 0;
  if (
    anchor !== "top" &&
    paragraphs.length > 0 &&
    paragraphs.every((p) => p.lineOpticalBounds && p.lineOpticalBounds.length === p.lineHeights.length)
  ) {
    let visualTop = Infinity;
    let visualBottom = -Infinity;
    for (let i = 0; i < paragraphs.length; i++) {
      const p = paragraphs[i]!;
      const bounds = p.lineOpticalBounds!;
      const tops = paragraphLineTops[i]!;
      for (let j = 0; j < p.lineHeights.length; j++) {
        const baseline = tops[j]! + powerPointBaseline(p.lineHeights[j]!, p.lineFontSizes[j] ?? 0);
        const optical = bounds[j]!;
        visualTop = Math.min(visualTop, baseline - optical.ascent);
        visualBottom = Math.max(visualBottom, baseline + optical.descent);
      }
    }
    if (Number.isFinite(visualTop) && Number.isFinite(visualBottom)) {
      verticalShift =
        anchor === "middle"
          ? anchorOffset + blockHeight / 2 - (visualTop + visualBottom) / 2
          : anchorOffset + blockHeight - visualBottom;
    }
  }
  return { paragraphLineTops, spaceBefore, spaceAfter, blockHeight, anchorOffset, verticalShift };
}

/**
 * PowerPoint only honors kerning when the run requests it (`kern="1200"`, 12pt and above)
 * and the font carries a legacy `kern` table; GPOS-only fonts are not kerned by PowerPoint.
 */
export function powerPointKerningEnabled(fontSizePx: number, legacyKern: boolean): boolean {
  return legacyKern && Math.round(fontSizePx * 75) >= 1200;
}

/**
 * Optical horizontal shift that removes trailing letter-spacing from center/right alignment.
 * Positive shifts the line right; PowerPoint includes tracking after the final glyph in line width.
 */
export function opticalHorizontalShift(align: "left" | "center" | "right", trailingTracking: number): number {
  if (!Number.isFinite(trailingTracking) || trailingTracking === 0) return 0;
  if (align === "center") return trailingTracking / 2;
  if (align === "right") return trailingTracking;
  return 0;
}

export interface AnchorInsetsOptions {
  verticalAlign: PowerPointVerticalAnchor;
  verticalShift?: number;
  horizontalShift?: number;
}

/**
 * Project optical anchor shifts into OOXML insets/margins while preserving the content area size.
 * PowerPoint's native anchors then land on the same visually aligned position as the preview.
 */
export function anchorInsets(inset: Insets, options: AnchorInsetsOptions): Insets {
  let { top, right, bottom, left } = inset;
  const verticalShift = options.verticalShift ?? 0;
  if (verticalShift) {
    if (options.verticalAlign === "middle") {
      top += verticalShift;
      bottom -= verticalShift;
    } else if (options.verticalAlign === "bottom") {
      bottom -= verticalShift;
    }
  }
  const horizontalShift = options.horizontalShift ?? 0;
  if (horizontalShift) {
    left += horizontalShift;
    right -= horizontalShift;
  }
  return { top, right, bottom, left };
}
