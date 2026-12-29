import type { ResolvedTextBody, ResolvedTextSpan } from "@faslide/ir";

import { fontFamilyCss } from "./fonts";

function px(value: number): string {
  return `${Math.round(value * 1000) / 1000}px`;
}

/** Geometry and colour shared by text and inline-formula spans. */
function placeSpan(el: HTMLSpanElement, span: ResolvedTextSpan, lineHeight: number): void {
  const s = el.style;
  s.left = px(span.x);
  s.lineHeight = px(lineHeight);
  s.fontSize = px(span.fontSize);
  s.color = span.color;
}

function styleSpan(span: ResolvedTextSpan, lineHeight: number): HTMLSpanElement {
  const el = document.createElement("span");
  el.className = "sf-span";
  el.textContent = span.text;
  placeSpan(el, span, lineHeight);
  const s = el.style;
  s.fontFamily = fontFamilyCss(span.fontFamily);
  s.fontWeight = String(span.fontWeight ?? 400);
  s.fontStyle = span.italic ? "italic" : "normal";
  if (span.tracking) s.letterSpacing = px(span.tracking);
  const decorations = [span.underline ? "underline" : "", span.strike ? "line-through" : ""].filter(Boolean);
  if (decorations.length) s.textDecoration = decorations.join(" ");
  s.fontKerning = "normal";
  s.fontVariantLigatures = "normal";
  return el;
}

/**
 * 行内公式 span：按编译器给出的行盒与左偏移绝对定位，内部直接投影 KaTeX MathML。
 * 容器保持与正文相同的字体/字号/行高作为 strut，让浏览器把 MathML 基线对齐到同一行基线；
 * 公式尺寸（分式/矩阵导致的行高扩展）由布局内核写入 line.height，浏览器不再自行换行。
 */
function formulaSpan(span: ResolvedTextSpan, lineHeight: number): HTMLSpanElement {
  const formula = span.formula!;
  const el = document.createElement("span");
  el.className = "sf-span sf-inline-formula";
  el.dataset.formula = "1";
  el.dataset.latex = formula.latex;
  placeSpan(el, span, lineHeight);
  const s = el.style;
  s.height = px(lineHeight);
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

/**
 * 把已布局好的行投影为语义化的文档流 DOM：段落 → 行 → span。
 * 每行仍在文档流里占位（高度、左边距和行间距直接取编译器的几何值），
 * 行内 span 保持绝对定位在编译器给出的 x 偏移，因此像素位置不变；
 * 由于行是真实的块级盒，浏览器的选区与复制会保留正确的换行与段落边界。
 */
export function renderTextBody(body: ResolvedTextBody, selectable = false): HTMLElement {
  const root = document.createElement("div");
  root.className = "sf-text";
  if (!selectable) root.setAttribute("aria-hidden", "true");

  let previousBottom = 0;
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
      s.marginTop = px(Math.max(0, line.top - previousBottom));
      previousBottom = line.top + line.height;
      for (const span of line.spans) {
        if (span.formula) {
          lineEl.appendChild(formulaSpan(span, line.height));
          continue;
        }
        if (!span.text) continue;
        lineEl.appendChild(styleSpan(span, line.height));
      }
      paraEl.appendChild(lineEl);
    }
    root.appendChild(paraEl);
  }
  return root;
}
