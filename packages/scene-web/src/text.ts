import type { ResolvedTextBody, ResolvedTextSpan } from "@faslide/ir";

import { fontFamilyCss } from "./fonts";

function px(value: number): string {
  return `${Math.round(value * 1000) / 1000}px`;
}

function styleSpan(span: ResolvedTextSpan, lineHeight: number): HTMLSpanElement {
  const el = document.createElement("span");
  el.className = "sf-span";
  el.textContent = span.text;
  const s = el.style;
  s.position = "absolute";
  s.left = px(span.x);
  s.top = "0";
  s.display = "block";
  s.whiteSpace = "pre";
  s.lineHeight = px(lineHeight);
  s.fontFamily = fontFamilyCss(span.fontFamily);
  s.fontSize = px(span.fontSize);
  s.fontWeight = String(span.fontWeight ?? 400);
  s.fontStyle = span.italic ? "italic" : "normal";
  s.color = span.color;
  if (span.tracking) s.letterSpacing = px(span.tracking);
  const decorations = [span.underline ? "underline" : "", span.strike ? "line-through" : ""].filter(Boolean);
  if (decorations.length) s.textDecoration = decorations.join(" ");
  s.pointerEvents = "none";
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
  const s = el.style;
  s.position = "absolute";
  s.left = px(span.x);
  s.top = "0";
  s.display = "block";
  s.whiteSpace = "nowrap";
  s.lineHeight = px(lineHeight);
  s.height = px(lineHeight);
  s.fontFamily = `${fontFamilyCss(span.fontFamily)}, serif`;
  s.fontSize = px(span.fontSize);
  s.fontWeight = "400";
  s.fontStyle = "normal";
  s.color = span.color;
  s.pointerEvents = "none";
  const holder = document.createElement("span");
  holder.className = "sf-inline-formula-math";
  holder.style.display = "inline-block";
  holder.style.verticalAlign = "baseline";
  holder.style.whiteSpace = "nowrap";
  holder.innerHTML = formula.mathml;
  const math = holder.querySelector("math") as HTMLElement | null;
  if (math) {
    math.style.fontFamily = "'Cambria Math','STIX Two Math','Latin Modern Math',math";
  }
  el.appendChild(holder);
  return el;
}

/**
 * Render resolved lines as absolutely positioned DOM text. The browser must not re-wrap:
 * every line is placed at the exact line box produced by 编译器布局内核.
 */
export function renderTextBody(body: ResolvedTextBody): HTMLElement {
  const root = document.createElement("div");
  root.className = "sf-text";
  root.setAttribute("aria-hidden", "true");
  for (const paragraph of body.paragraphs) {
    for (const line of paragraph.lines) {
      const lineEl = document.createElement("div");
      lineEl.className = "sf-line";
      const s = lineEl.style;
      s.position = "absolute";
      s.left = px(line.x);
      s.top = px(line.top);
      s.width = px(line.width);
      s.height = px(line.height);
      s.whiteSpace = "nowrap";
      for (const span of line.spans) {
        if (span.formula) {
          lineEl.appendChild(formulaSpan(span, line.height));
          continue;
        }
        if (!span.text) continue;
        lineEl.appendChild(styleSpan(span, line.height));
      }
      root.appendChild(lineEl);
    }
  }
  return root;
}
