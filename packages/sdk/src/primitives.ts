import type {
  MotionDirection,
  MotionEasing,
  MotionEdge,
  MotionEffectId,
  MotionGallery,
  MotionPathInput,
  MotionPathSegment,
  MotionPoint,
  MotionStart,
  MorphBy,
  TransitionEffect,
  TransitionSpec,
} from "@faslide/contracts";
import type { ColorValue } from "./theme";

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
export type SizeInput = readonly [number, number] | Size;

export type PageSizeInput = "16:9" | "4:3" | Size;

export interface Point {
  x: number;
  y: number;
}

export type PointInput = readonly [number, number] | Point;

export type { ArrowType, PathCommand } from "@faslide/contracts";

export type TextAlign = "left" | "center" | "right";
export type VerticalAnchor = "top" | "middle" | "bottom";
export type TextAutoSize = "none" | "shapeToFitText";

export type {
  MotionStart,
  MotionEdge,
  MotionDirection,
  MotionGallery,
  MotionPoint,
  MotionPathSegment,
  MotionPathInput,
  MotionEasing,
  MotionEffectId,
  MorphBy,
  TransitionEffect,
  TransitionSpec,
};

/** Playback options shared by every animation effect. */
export interface AnimationTiming {
  /** Start condition; defaults to "onClick". */
  start?: MotionStart;
  /** Delay in milliseconds before the effect starts within its beat; defaults to 0. */
  delay?: number;
  /** Effect duration in milliseconds; defaults to the effect's PowerPoint default. Instant effects reject it. */
  duration?: number;
  /** Iterations: a positive integer or "untilEndOfSlide"; defaults to 1. */
  repeat?: number | "untilEndOfSlide";
  /** Play backwards after finishing; defaults to false. Rejected for pulse / teeter (they always reverse). */
  autoReverse?: boolean;
  /** Rewind when done playing; defaults to false. */
  rewind?: boolean;
  /** Smooth start / end fractions (0..1); defaults to 0. */
  easing?: Partial<MotionEasing>;
}

/** Authoring parameters per effect, mirroring the PowerPoint gallery names. */
export interface AnimationParams {
  appear: {};
  disappear: {};
  fade: { category?: MotionGallery };
  flyIn: { from?: MotionEdge };
  flyOut: { to?: MotionEdge };
  floatIn: { from?: MotionEdge };
  floatOut: { to?: MotionEdge };
  split: { category?: MotionGallery; orientation?: "horizontal" | "vertical"; variant?: "in" | "out" };
  wipe: { category?: MotionGallery; from?: MotionEdge };
  wheel: { category?: MotionGallery; spokes?: number };
  zoom: { category?: MotionGallery };
  pulse: { scale?: number };
  teeter: { degrees?: number };
  spin: { degrees?: number };
  growShrink: { scale?: number };
  transparency: { transparency?: number };
  fillColor: { color: ColorValue };
  fontColor: { color: ColorValue };
  blink: {};
  motionPath: { path: MotionPathInput; rotateAlongPath?: boolean };
}

export type AnimationSpec = AnimationTiming & { [K in MotionEffectId]: { effect: K } & AnimationParams[K] }[MotionEffectId];
