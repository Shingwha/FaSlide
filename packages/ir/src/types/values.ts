import type { ArrowType, HexColor, PatternPreset } from "@faslide/contracts";

export type { ArrowType, ConnectorAxis, ConnectorRoute, ConnectorRoutePoint, ConnectorRouting, ConnectorSide, HexColor, PathCommand } from "@faslide/contracts";

/* -------------------------------------------------------------------------- */
/* Colour and paint                                                            */
/* -------------------------------------------------------------------------- */

/** A deck theme color token ("background", "surface", "text", "muted", "primary", "onPrimary", "accent", "onAccent", "border", "positive", "warning", "danger", "info") or a direct #RRGGBB hex value. */
export type ColorRole = string;

export interface GradientStopDef {
  position: number;
  color: ColorRole;
  opacity?: number;
}

export interface RadialFocusDef {
  /** Relative focus position inside the shape, 0..1 on each axis. */
  x: number;
  y: number;
}

export type PaintDef =
  | { kind: "solid"; color: ColorRole; opacity?: number }
  | { kind: "linearGradient"; angle: number; stops: GradientStopDef[] }
  | { kind: "radialGradient"; stops: GradientStopDef[]; focus?: RadialFocusDef }
  | { kind: "pattern"; pattern: PatternPreset; foreground: ColorRole; background: ColorRole };

export interface StrokeDef {
  color: ColorRole;
  width: number;
  dash?: "solid" | "dash" | "dot";
  dasharray?: string;
  linecap?: "butt" | "round" | "square";
  linejoin?: "miter" | "round" | "bevel";
  opacity?: number;
  /** 仅对 line 几何生效：起点箭头。 */
  startArrow?: ArrowType;
  /** 仅对 line 几何生效：终点箭头。 */
  endArrow?: ArrowType;
}

export interface ShadowDef {
  color: ColorRole;
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity?: number;
}

export interface GlowDef {
  color: ColorRole;
  radius: number;
  opacity?: number;
}

export interface ResolvedGradientStop {
  position: number;
  color: HexColor;
  opacity?: number;
}

export type ResolvedPaint =
  | { kind: "solid"; color: HexColor; opacity?: number }
  | { kind: "linearGradient"; angle: number; stops: ResolvedGradientStop[] }
  | { kind: "radialGradient"; stops: ResolvedGradientStop[]; focus?: RadialFocusDef }
  | { kind: "pattern"; pattern: PatternPreset; foreground: HexColor; background: HexColor };

export interface ResolvedStroke {
  color: HexColor;
  width: number;
  dash: "solid" | "dash" | "dot";
  dasharray?: string;
  linecap?: "butt" | "round" | "square";
  linejoin?: "miter" | "round" | "bevel";
  opacity?: number;
  startArrow?: ArrowType;
  endArrow?: ArrowType;
}

export interface ResolvedShadow {
  color: HexColor;
  blur: number;
  offsetX: number;
  offsetY: number;
  opacity?: number;
}

export interface ResolvedGlow {
  color: HexColor;
  radius: number;
  opacity?: number;
}

