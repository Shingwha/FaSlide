import { emuFromPx, isValidDasharray, OOXML_DASH_PRESETS, PRESET_SHAPES, resolvePresetAdjustments, type Crop, type Rect } from "@faslide/contracts";
import { type ImageMaskDef, type ResolvedGlow, type ResolvedPaint, type ResolvedShadow, type ResolvedStroke, type SceneGeometryDef } from "@faslide/ir";

import { PptxUnsupportedError } from "./errors";
import { el, solidFill, srgbXml } from "./xml";

export function xfrmXml(frame: Rect): string {
  return (
    `<a:xfrm><a:off x="${emuFromPx(frame.x)}" y="${emuFromPx(frame.y)}"/>` +
    `<a:ext cx="${Math.max(1, emuFromPx(frame.width))}" cy="${Math.max(1, emuFromPx(frame.height))}"/></a:xfrm>`
  );
}

function int(value: number): number {
  if (!Number.isFinite(value)) throw new PptxUnsupportedError(`路径坐标不是有限数：${value}`);
  return Math.round(value);
}

function customGeometryXml(geometry: Extract<SceneGeometryDef, { kind: "path" }>, filled: boolean, stroked: boolean): string {
  const { viewBox, commands } = geometry;
  if (!(viewBox.width > 0) || !(viewBox.height > 0)) throw new PptxUnsupportedError("path.viewBox 必须为正数宽高");
  const pathW = Math.max(1, Math.round(viewBox.width * 1000));
  const pathH = Math.max(1, Math.round(viewBox.height * 1000));
  const sx = pathW / viewBox.width;
  const sy = pathH / viewBox.height;
  const pt = (x: number, y: number) => `<a:pt x="${int(x * sx)}" y="${int(y * sy)}"/>`;
  const body = commands
    .map((cmd) => {
      switch (cmd.type) {
        case "M":
          return `<a:moveTo>${pt(cmd.x, cmd.y)}</a:moveTo>`;
        case "L":
          return `<a:lnTo>${pt(cmd.x, cmd.y)}</a:lnTo>`;
        case "Q":
          return `<a:quadBezTo>${pt(cmd.cx, cmd.cy)}${pt(cmd.x, cmd.y)}</a:quadBezTo>`;
        case "C":
          return `<a:cubicBezTo>${pt(cmd.c1x, cmd.c1y)}${pt(cmd.c2x, cmd.c2y)}${pt(cmd.x, cmd.y)}</a:cubicBezTo>`;
        case "Z":
          return "<a:close/>";
        default:
          throw new PptxUnsupportedError(`不支持的路径命令：${String((cmd as { type?: unknown }).type)}`);
      }
    })
    .join("");
  return (
    `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/>` +
    `<a:rect l="0" t="0" r="${pathW}" b="${pathH}"/>` +
    `<a:pathLst><a:path w="${pathW}" h="${pathH}" fill="${filled ? "norm" : "none"}" stroke="${stroked ? 1 : 0}">${body}</a:path></a:pathLst>` +
    `</a:custGeom>`
  );
}

function roundRectGeometryXml(radius: number, frame: Rect): string {
  const minSide = Math.min(frame.width, frame.height);
  if (!(minSide > 0)) throw new PptxUnsupportedError("roundRect 的宽高必须为正数");
  const clamped = Math.max(0, Math.min(radius, minSide / 2));
  const adj = Math.round((clamped / minSide) * 100000);
  return `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${adj}"/></a:avLst></a:prstGeom>`;
}

function presetGeometryXml(
  name: Extract<SceneGeometryDef, { kind: "preset" }>["name"],
  adjustments?: Readonly<Record<string, number>>,
): string {
  let resolved: Readonly<Record<string, number>> | undefined;
  try {
    resolved = resolvePresetAdjustments(name, adjustments);
  } catch (error) {
    throw new PptxUnsupportedError(error instanceof Error ? error.message : String(error));
  }
  if (!resolved) return `<a:prstGeom prst="${name}"><a:avLst/></a:prstGeom>`;
  const guides = PRESET_SHAPES[name].adjustmentNames
    .map((key) => `<a:gd name="${key}" fmla="val ${resolved![key]!}"/>`)
    .join("");
  return `<a:prstGeom prst="${name}"><a:avLst>${guides}</a:avLst></a:prstGeom>`;
}

export function geometryXml(geometry: SceneGeometryDef, frame: Rect, filled: boolean, stroked: boolean): string {
  switch (geometry.kind) {
    case "rect":
      return '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
    case "ellipse":
      return '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>';
    case "roundRect": {
      return roundRectGeometryXml(geometry.radius, frame);
    }
    case "preset":
      return presetGeometryXml(geometry.name, geometry.adjustments);
    case "path":
      return customGeometryXml(geometry, filled, stroked);
    case "line":
    case "connector":
      // 直线与连接符由 slide.ts 写成原生 p:cxnSp；此处仅作为普通 spPr 的兜底几何。
      return '<a:prstGeom prst="straightConnector1"><a:avLst/></a:prstGeom>';
  }
}

/** 图片原生几何蒙版：rect/roundRect/ellipse → a:prstGeom，path → a:custGeom。 */
export function imageMaskGeometryXml(mask: ImageMaskDef | undefined, frame: Rect): string {
  if (!mask || mask.kind === "rect") return '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
  if (mask.kind === "roundRect") return roundRectGeometryXml(mask.radius, frame);
  if (mask.kind === "ellipse") return '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>';
  if (mask.kind === "preset") return presetGeometryXml(mask.name, mask.adjustments);
  if (mask.kind === "path") return customGeometryXml(mask, true, false);
  return '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
}

export function fillXml(paint: ResolvedPaint | undefined, opacityMultiplier = 1): string {
  if (!paint) return "<a:noFill/>";
  if (paint.kind === "solid") {
    return solidFill(paint.color, opacityMultiplier * (paint.opacity ?? 1));
  }
  if (paint.kind === "pattern") {
    return (
      `<a:pattFill prst="${paint.pattern}">` +
      `<a:fgClr>${srgbXml(paint.foreground, opacityMultiplier)}</a:fgClr>` +
      `<a:bgClr>${srgbXml(paint.background, opacityMultiplier)}</a:bgClr>` +
      `</a:pattFill>`
    );
  }
  if (!paint.stops || paint.stops.length < 2) throw new PptxUnsupportedError("渐变至少需要两个色标");
  const stops = [...paint.stops]
    .map((stop, index) => ({ ...stop, index }))
    .sort((a, b) => a.position - b.position || a.index - b.index);
  const gs = stops
    .map((stop) => {
      const pos = Math.round(Math.max(0, Math.min(1, stop.position)) * 100000);
      return `<a:gs pos="${pos}">${srgbXml(stop.color, opacityMultiplier * (stop.opacity ?? 1))}</a:gs>`;
    })
    .join("");
  if (paint.kind === "radialGradient") {
    const focus = paint.focus ?? { x: 0.5, y: 0.5 };
    const pct = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 100000);
    return (
      `<a:gradFill rotWithShape="1"><a:gsLst>${gs}</a:gsLst>` +
      `<a:path path="circle"><a:fillToRect l="${pct(focus.x)}" t="${pct(focus.y)}" r="${pct(1 - focus.x)}" b="${pct(1 - focus.y)}"/></a:path>` +
      `</a:gradFill>`
    );
  }
  const angle = Math.round((((paint.angle % 360) + 360) % 360) * 60000);
  return `<a:gradFill rotWithShape="1"><a:gsLst>${gs}</a:gsLst><a:lin ang="${angle}" scaled="1"/></a:gradFill>`;
}

const DASH_VALUES: Record<ResolvedStroke["dash"], string> = {
  solid: "solid",
  dash: "dash",
  dot: "sysDot",
};

const DASH_PRESET_SET: ReadonlySet<string> = new Set(OOXML_DASH_PRESETS);

function dashXml(dasharray: string | undefined, fallback: ResolvedStroke["dash"]): string {
  const value = dasharray?.trim();
  if (!value || value === "none") return `<a:prstDash val="${DASH_VALUES[fallback]}"/>`;
  if (DASH_PRESET_SET.has(value)) return `<a:prstDash val="${value}"/>`;
  if (!isValidDasharray(value)) throw new PptxUnsupportedError(`Invalid stroke dasharray: ${value}`);
  const parts = value.split(/[\s,]+/).filter(Boolean).map(Number);
  const children: string[] = [];
  for (let index = 0; index < parts.length; index += 2) {
    const dash = Math.max(0, Math.round(parts[index]! * 9525));
    const space = Math.max(0, Math.round(parts[index + 1]! * 9525));
    children.push(`<a:ds d="${dash}" sp="${space}"/>`);
  }
  const body = children.join("");
  return `<a:custDash>${body}</a:custDash>`;
}

function lineCapXml(linecap: ResolvedStroke["linecap"]): string {
  return linecap === "round" ? "rnd" : linecap === "square" ? "sq" : "flat";
}

function lineJoinXml(linejoin: ResolvedStroke["linejoin"]): string {
  if (linejoin === "miter") return "<a:miter/>";
  if (linejoin === "bevel") return "<a:bevel/>";
  return "<a:round/>";
}

export function lineXml(stroke: ResolvedStroke | undefined, opacityMultiplier = 1): string {
  if (!stroke) return "<a:ln><a:noFill/></a:ln>";
  const width = Math.max(1, Math.round(stroke.width * 9525));
  const startArrow = stroke.startArrow && stroke.startArrow !== "none" ? `<a:headEnd type="${stroke.startArrow}" w="med" len="med"/>` : "";
  const endArrow = stroke.endArrow && stroke.endArrow !== "none" ? `<a:tailEnd type="${stroke.endArrow}" w="med" len="med"/>` : "";
  return (
    `<a:ln w="${width}" cap="${lineCapXml(stroke.linecap)}">` +
    solidFill(stroke.color, opacityMultiplier * (stroke.opacity ?? 1)) +
    dashXml(stroke.dasharray, stroke.dash) +
    lineJoinXml(stroke.linejoin) +
    startArrow +
    endArrow +
    `</a:ln>`
  );
}

export function effectXml(shadow: ResolvedShadow | undefined, opacityMultiplier = 1, glow?: ResolvedGlow): string {
  if (!shadow && !glow) return "";
  const parts: string[] = [];
  if (glow) {
    const rad = Math.max(0, Math.round(glow.radius * 9525));
    parts.push(`<a:glow rad="${rad}">${srgbXml(glow.color, opacityMultiplier * (glow.opacity ?? 1))}</a:glow>`);
  }
  if (shadow) {
    const blur = Math.max(0, Math.round(shadow.blur * 9525));
    const dist = Math.max(0, Math.round(Math.hypot(shadow.offsetX, shadow.offsetY) * 9525));
    let dir = 0;
    if (shadow.offsetX !== 0 || shadow.offsetY !== 0) {
      const deg = ((Math.atan2(shadow.offsetY, shadow.offsetX) * 180) / Math.PI + 360) % 360;
      dir = Math.round(deg * 60000);
    }
    parts.push(
      `<a:outerShdw blurRad="${blur}" dist="${dist}" dir="${dir}" algn="tl" rotWithShape="0">` +
      srgbXml(shadow.color, opacityMultiplier * (shadow.opacity ?? 1)) +
      `</a:outerShdw>`,
    );
  }
  return `<a:effectLst>${parts.join("")}</a:effectLst>`;
}

export function srcRectXml(crop: Crop | undefined): string {
  if (!crop) return "";
  const pct = (value: number) => Math.max(0, Math.min(1, value)) * 100000;
  const l = Math.round(pct(crop.left));
  const t = Math.round(pct(crop.top));
  const r = Math.round(pct(crop.right));
  const b = Math.round(pct(crop.bottom));
  if (l === 0 && t === 0 && r === 0 && b === 0) return "";
  return `<a:srcRect l="${l}" t="${t}" r="${r}" b="${b}"/>`;
}

/** CT_ShapeProperties child ordering: xfrm → geometry → fill → line → effects. */
export function shapePropsXml(frame: Rect, geometry: SceneGeometryDef, paint: ResolvedPaint | undefined, stroke: ResolvedStroke | undefined, shadow: ResolvedShadow | undefined, opacity = 1, glow?: ResolvedGlow): string {
  const filled = !!paint;
  const stroked = !!stroke;
  return (
    `<p:spPr>${xfrmXml(frame)}${geometryXml(geometry, frame, filled, stroked)}` +
    `${fillXml(paint, opacity)}${lineXml(stroke, opacity)}${effectXml(shadow, opacity, glow)}</p:spPr>`
  );
}

export function groupTreeXml(): string {
  return (
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>' +
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
  );
}

export function relsXml(rels: Array<{ id: string; type: string; target: string; targetMode?: "External" }>): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    rels
      .map((rel) => el("Relationship", { Id: rel.id, Type: rel.type, Target: rel.target, ...(rel.targetMode ? { TargetMode: rel.targetMode } : {}) }))
      .join("") +
    `</Relationships>`
  );
}
