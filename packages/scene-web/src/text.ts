import type { ResolvedListMarker, ResolvedTextBody, ResolvedTextSpan } from "@faslide/ir";

import { fontFamilyCss } from "./fonts";

function px(value: number): string {
  return `${Math.round(value * 1000) / 1000}px`;
}

let measureContext: CanvasRenderingContext2D | null | undefined;

function measureCtx(): CanvasRenderingContext2D | null {
  if (measureContext !== undefined) return measureContext;
  try {
    // jsdom has no canvas implementation and logs a not-implemented error; skip it quietly.
    if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent ?? "")) {
      measureContext = null;
      return null;
    }
    const canvas = document.createElement("canvas");
    measureContext = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  } catch {
    measureContext = null;
  }
  return measureContext;
}

interface FontMetricKey {
  fontFamily: string;
  fontWeight: number;
  italic: boolean;
}

const shiftCache = new Map<string, number>();

/**
 * Half of (ascent − descent) in px for the browser's own font metrics, measured once per face
 * at a 100px reference size. A CSS line box places its baseline at `lineHeight/2 + ratio*fontSize`,
 * so positioning a span at `baseline - lineHeight/2 - ratio*fontSize` pins it to the compiled
 * PowerPoint baseline (which is font-independent).
 */
function baselineShiftRatio(font: FontMetricKey): number | null {
  const family = fontFamilyCss(font.fontFamily);
  const key = `${font.fontWeight}|${font.italic ? 1 : 0}|${family}`;
  const cached = shiftCache.get(key);
  if (cached !== undefined) return cached;
  const ctx = measureCtx();
  if (!ctx) return null;
  const reference = 100;
  ctx.font = `${font.italic ? "italic " : ""}${font.fontWeight} ${reference}px ${family}`;
  const metrics = ctx.measureText("Hg") as TextMetrics & { fontBoundingBoxAscent?: number; fontBoundingBoxDescent?: number };
  const ascent = metrics.fontBoundingBoxAscent;
  const descent = metrics.fontBoundingBoxDescent;
  if (typeof ascent !== "number" || typeof descent !== "number" || !Number.isFinite(ascent) || !Number.isFinite(descent)) return null;
  const ratio = (ascent - descent) / 2 / reference;
  shiftCache.set(key, ratio);
  return ratio;
}

/** Place an absolutely positioned text box so its CSS baseline lands on `baseline` (line-relative). */
function positionSpan(el: HTMLElement, font: FontMetricKey, fontSize: number, lineHeight: number, baseline: number): void {
  const s = el.style;
  s.lineHeight = px(lineHeight);
  const ratio = baselineShiftRatio(font);
  s.top = ratio === null ? "0" : px(baseline - lineHeight / 2 - ratio * fontSize);
}

/** Geometry and colour shared by text and inline-formula spans. */
function placeSpan(el: HTMLSpanElement, span: ResolvedTextSpan, lineHeight: number, baseline: number): void {
  const s = el.style;
  s.left = px(span.x);
  s.fontSize = px(span.fontSize);
  s.color = span.color;
  positionSpan(el, span, span.fontSize, lineHeight, baseline);
}

function styleSpan(span: ResolvedTextSpan, lineHeight: number, baseline: number): HTMLSpanElement {
  const el = document.createElement("span");
  el.className = "sf-span";
  el.textContent = span.text;
  placeSpan(el, span, lineHeight, baseline);
  const s = el.style;
  s.fontFamily = fontFamilyCss(span.fontFamily);
  s.fontWeight = String(span.fontWeight ?? 400);
  s.fontStyle = span.italic ? "italic" : "normal";
  if (span.tracking) s.letterSpacing = px(span.tracking);
  const decorations = [span.underline ? "underline" : "", span.strike ? "line-through" : ""].filter(Boolean);
  if (decorations.length) s.textDecoration = decorations.join(" ");
  s.fontKerning = span.kerning ? "normal" : "none";
  s.fontVariantLigatures = "none";
  return el;
}

/**
 * 行内公式 span：按编译器给出的行盒与左偏移绝对定位，内部直接投影 KaTeX MathML。
 * 容器保持与正文相同的字体/字号/行高作为 strut，让浏览器把 MathML 基线对齐到同一行基线；
 * 公式尺寸（分式/矩阵导致的行高扩展）由布局内核写入 line.height，浏览器不再自行换行。
 */
function formulaSpan(span: ResolvedTextSpan, lineHeight: number, baseline: number): HTMLSpanElement {
  const formula = span.formula!;
  const el = document.createElement("span");
  el.className = "sf-span sf-inline-formula";
  el.dataset.formula = "1";
  el.dataset.latex = formula.latex;
  placeSpan(el, span, lineHeight, baseline);
  const s = el.style;
  s.height = px(lineHeight);
  const ratio = baselineShiftRatio(span);
  if (ratio !== null) {
    // Keep the strut ascent above the formula's estimated ascent so the line box never grows
    // and shifts the shared baseline.
    const needed = Math.max(lineHeight, 2 * (formula.ascent - ratio * span.fontSize + 1));
    s.height = px(needed);
    positionSpan(el, span, span.fontSize, needed, baseline);
  }
  s.fontFamily = `${fontFamilyCss(span.fontFamily)}, serif`;
  s.fontWeight = "400";
  s.fontStyle = "normal";
  const holder = document.createElement("span");
  holder.className = "sf-inline-formula-math";
  holder.innerHTML = formula.mathml;
  const math = holder.querySelector("math") as HTMLElement | null;
  if (math) {
    math.style.fontFamily = "'Cambria Math','STIX Two Math','Latin Modern Math',math";
  }
  el.appendChild(holder);
  return el;
}

function markerSpan(marker: ResolvedListMarker, lineHeight: number): HTMLSpanElement {
  const el = document.createElement("span");
  el.className = "sf-span sf-list-marker";
  el.textContent = marker.text;
  const s = el.style;
  s.left = px(marker.x);
  s.fontFamily = fontFamilyCss(marker.fontFamily);
  s.fontWeight = String(marker.fontWeight ?? 400);
  s.fontStyle = marker.italic ? "italic" : "normal";
  s.fontSize = px(marker.fontSize);
  s.color = marker.color;
  positionSpan(el, marker, marker.fontSize, lineHeight, marker.baseline);
  return el;
}

/**
 * 把已布局好的行投影为语义化的文档流 DOM：段落 → 行 → span。
 * 每行仍在文档流里占位（高度、左边距和行间距直接取编译器的几何值），
 * 行内 span 保持绝对定位在编译器给出的 x 偏移，并按 line.baseline 对齐到 PowerPoint 基线；
 * 由于行是真实的块级盒，浏览器的选区与复制会保留正确的换行与段落边界。
 */
export function renderTextBody(body: ResolvedTextBody, selectable = false): HTMLElement {
  const root = document.createElement("div");
  root.className = "sf-text";
  if (!selectable) root.setAttribute("aria-hidden", "true");

  for (const paragraph of body.paragraphs) {
    const paraEl = document.createElement("div");
    paraEl.className = "sf-para";
    for (const line of paragraph.lines) {
      const lineEl = document.createElement("div");
      lineEl.className = "sf-line";
      const s = lineEl.style;
      s.height = px(line.height);
      s.width = px(line.width);
      s.marginLeft = px(line.x);
      s.top = px(line.top);
      for (const span of line.spans) {
        if (span.formula) {
          lineEl.appendChild(formulaSpan(span, line.height, line.baseline));
          continue;
        }
        if (!span.text) continue;
        lineEl.appendChild(styleSpan(span, line.height, line.baseline));
      }
      paraEl.appendChild(lineEl);
    }
    if (paragraph.marker) paraEl.appendChild(markerSpan(paragraph.marker, paragraph.lines[0]?.height ?? paragraph.marker.fontSize));
    root.appendChild(paraEl);
  }
  return root;
}
