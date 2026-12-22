export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type FrameInput = readonly [number, number, number, number] | Rect;

export interface Size {
  width: number;
  height: number;
}

export type PageSizeInput = "16:9" | "4:3" | Size;

export interface Point {
  x: number;
  y: number;
}

export type PointInput = readonly [number, number] | Point;

export type PathCommand =
  | { type: "M" | "L"; x: number; y: number }
  | { type: "Q"; cx: number; cy: number; x: number; y: number }
  | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number }
  | { type: "Z" };

export type TextAlign = "start" | "center" | "end" | "justify";
export type VerticalAnchor = "top" | "middle" | "bottom";
export type TextAutoSize = "none" | "shapeToFitText" | "textToFitShape";

export type ArrowType = "none" | "triangle" | "stealth" | "diamond" | "oval";
export type SlideTransition = "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom";

export type AnimationStart = "onClick" | "withPrevious" | "afterPrevious";
export type AnimationEdge = "top" | "right" | "bottom" | "left";
export type AnimationDirection = "up" | "right" | "down" | "left";

export interface AnimationPoint {
  /** Logical pixel offset from the node's layout position. */
  x: number;
  y: number;
}

export type AnimationPathSegment =
  | { type: "L"; x: number; y: number }
  | { type: "C"; c1x: number; c1y: number; c2x: number; c2y: number; x: number; y: number };

export interface AnimationPath {
  origin?: AnimationPoint;
  segments: readonly AnimationPathSegment[];
}

export type InstantAnimationSpec = {
  effect: "appear" | "disappear";
  start?: AnimationStart;
  delay?: number;
  duration?: never;
};

export type TimedAnimationSpec =
  | { effect: "fadeIn" | "fadeOut" | "zoom" | "zoomOut"; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "flyIn"; from?: AnimationEdge; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "flyOut"; to?: AnimationEdge; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "wipe" | "wipeOut"; direction?: AnimationDirection; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "pulse"; scale?: number; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "grow"; scale?: number; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "spin"; degrees?: number; start?: AnimationStart; duration?: number; delay?: number }
  | { effect: "motionPath"; path: AnimationPath; start?: AnimationStart; duration?: number; delay?: number };

export type AnimationSpec = InstantAnimationSpec | TimedAnimationSpec;
