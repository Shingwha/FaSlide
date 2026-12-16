import type { MotionEffectName, ResolvedMotion } from "@faslide/core";

/** A single resolved animation placed on its click-group timeline (milliseconds from group activation). */
export interface MotionCue {
  animation: ResolvedMotion;
  at: number;
}

/** One PowerPoint-style click group: `autoStart` groups begin on page entry, the rest wait for click/space/→. */
export interface MotionGroup {
  autoStart: boolean;
  cues: MotionCue[];
  duration: number;
}

/** Group resolved MotionSpec animations into click groups, honoring onClick / withPrevious / afterPrevious beats. */
export function buildMotionGroups(animations: readonly ResolvedMotion[]): MotionGroup[] {
  const groups: MotionGroup[] = [];
  let current: MotionGroup | null = null;
  let beatStart = 0;
  for (const animation of animations) {
    const start = animation.start ?? "onClick";
    const delay = Math.max(0, Number.isFinite(animation.delay) ? animation.delay : 0);
    const span = Math.max(1, Number.isFinite(animation.span) ? animation.span : Number.isFinite(animation.duration) ? animation.duration : 1);
    if (start === "onClick") {
      current = { autoStart: false, cues: [], duration: 0 };
      groups.push(current);
      beatStart = 0;
    } else if (!current) {
      current = { autoStart: true, cues: [], duration: 0 };
      groups.push(current);
      beatStart = 0;
    }
    if (start === "afterPrevious") beatStart = current.duration;
    const at = beatStart + delay;
    current.cues.push({ animation, at });
    current.duration = Math.max(current.duration, at + span);
  }
  return groups;
}

const ENTRANCE_EFFECTS = new Set<MotionEffectName>(["appear", "fadeIn", "flyIn", "wipe", "zoom"]);

export function isMotionEntrance(effect: MotionEffectName): boolean {
  return ENTRANCE_EFFECTS.has(effect);
}

/** Basic CSS/Web Animations keyframes for each native motion effect (envelope/direction only). */
export interface CueKeyframes {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
}

export interface CueContext {
  sceneWidth: number;
  sceneHeight: number;
  baseOpacity: number;
  baseTransform: string;
}

function mergeTransform(baseTransform: string, extra: string): string {
  const base = baseTransform && baseTransform !== "none" ? baseTransform : "";
  return base ? `${extra} ${base}` : extra;
}

function wipeInset(direction: string, reverse: boolean): { hidden: string; visible: string } {
  const hidden = direction === "up" ? "inset(100% 0% 0% 0%)" : direction === "left" ? "inset(0% 0% 0% 100%)" : direction === "right" ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 100% 0%)";
  const visible = "inset(0% 0% 0% 0%)";
  return reverse ? { hidden: visible, visible: hidden } : { hidden, visible };
}

function pathKeyframes(path: NonNullable<ResolvedMotion["path"]>, cue: MotionCue, context: CueContext): Keyframe[] | null {
  const segments = path.segments ?? [];
  if (!segments.length) return null;
  const origin = path.origin ?? { x: 0, y: 0 };
  const frames: Array<{ x: number; y: number; offset: number }> = [{ x: origin.x, y: origin.y, offset: 0 }];
  const count = segments.length;
  let current = { x: origin.x, y: origin.y };
  segments.forEach((segment, index) => {
    if (segment.type === "C") {
      const samples = 8;
      for (let sample = 1; sample <= samples; sample++) {
        const t = sample / samples;
        const u = 1 - t;
        const x = u * u * u * current.x + 3 * u * u * t * segment.c1x + 3 * u * t * t * segment.c2x + t * t * t * segment.x;
        const y = u * u * u * current.y + 3 * u * u * t * segment.c1y + 3 * u * t * t * segment.c2y + t * t * t * segment.y;
        frames.push({ x, y, offset: (index + t) / count });
      }
    } else {
      frames.push({ x: segment.x, y: segment.y, offset: (index + 1) / count });
    }
    current = { x: segment.x, y: segment.y };
  });
  return frames.map((point) => ({
    offset: Math.max(0, Math.min(1, point.offset)),
    transform: mergeTransform(context.baseTransform, `translate(${Math.round(point.x * context.sceneWidth * 100) / 100}px, ${Math.round(point.y * context.sceneHeight * 100) / 100}px)`),
  }));
}

/** Map one resolved effect to WAAPI keyframes, or null for instant effects handled by visibility/hold state. */
export function cueKeyframes(cue: MotionCue, context: CueContext): CueKeyframes | null {
  const animation = cue.animation;
  const duration = Math.max(1, Math.round(Number.isFinite(animation.duration) ? animation.duration : 500));
  const delay = Math.max(0, Math.round(cue.at));
  const base: KeyframeAnimationOptions = { delay, duration, fill: "both" };
  const { baseOpacity, baseTransform, sceneWidth, sceneHeight } = context;
  switch (animation.effect) {
    case "appear":
    case "disappear":
      return null;
    case "fadeIn":
      return { keyframes: [{ opacity: 0 }, { opacity: baseOpacity }], options: { ...base, easing: "ease-out" } };
    case "fadeOut":
      return { keyframes: [{ opacity: baseOpacity }, { opacity: 0 }], options: { ...base, easing: "ease-in" } };
    case "flyIn": {
      const from = animation.from ?? "bottom";
      const offset = from === "top" ? `translate(0px, ${-sceneHeight}px)` : from === "left" ? `translate(${-sceneWidth}px, 0px)` : from === "right" ? `translate(${sceneWidth}px, 0px)` : `translate(0px, ${sceneHeight}px)`;
      return { keyframes: [{ transform: mergeTransform(baseTransform, offset) }, { transform: baseTransform }], options: { ...base, easing: "cubic-bezier(0.16, 0.84, 0.44, 1)" } };
    }
    case "flyOut": {
      const to = animation.to ?? "bottom";
      const offset = to === "top" ? `translate(0px, ${-sceneHeight}px)` : to === "left" ? `translate(${-sceneWidth}px, 0px)` : to === "right" ? `translate(${sceneWidth}px, 0px)` : `translate(0px, ${sceneHeight}px)`;
      return { keyframes: [{ transform: baseTransform }, { transform: mergeTransform(baseTransform, offset) }], options: { ...base, easing: "cubic-bezier(0.56, 0, 0.84, 0.16)" } };
    }
    case "wipe": {
      const { hidden, visible } = wipeInset(animation.direction ?? "down", false);
      return { keyframes: [{ clipPath: hidden }, { clipPath: visible }], options: { ...base, easing: "ease-in-out" } };
    }
    case "wipeOut": {
      const { hidden, visible } = wipeInset(animation.direction ?? "down", true);
      return { keyframes: [{ clipPath: hidden }, { clipPath: visible }], options: { ...base, easing: "ease-in-out" } };
    }
    case "zoom":
      return { keyframes: [{ opacity: 0, transform: mergeTransform(baseTransform, "scale(0.01)") }, { opacity: baseOpacity, transform: baseTransform }], options: { ...base, easing: "ease-out" } };
    case "zoomOut":
      return { keyframes: [{ opacity: baseOpacity, transform: baseTransform }, { opacity: 0, transform: mergeTransform(baseTransform, "scale(4)") }], options: { ...base, easing: "ease-in" } };
    case "pulse": {
      const scale = animation.scale ?? 1.08;
      return { keyframes: [{ transform: mergeTransform(baseTransform, "scale(1)") }, { transform: mergeTransform(baseTransform, `scale(${scale})`) }], options: { delay, duration, iterations: 2, direction: "alternate", easing: "ease-in-out", fill: "both" } };
    }
    case "grow": {
      const scale = animation.scale ?? 1.5;
      return { keyframes: [{ transform: mergeTransform(baseTransform, "scale(1)") }, { transform: mergeTransform(baseTransform, `scale(${scale})`) }], options: { ...base, easing: "ease-in-out" } };
    }
    case "spin": {
      const degrees = animation.degrees ?? 360;
      return { keyframes: [{ transform: mergeTransform(baseTransform, "rotate(0deg)") }, { transform: mergeTransform(baseTransform, `rotate(${degrees}deg)`) }], options: { ...base, easing: "ease-in-out" } };
    }
    case "motionPath": {
      if (!animation.path) return null;
      const keyframes = pathKeyframes(animation.path, cue, context);
      if (!keyframes) return null;
      return { keyframes, options: { ...base, easing: "linear" } };
    }
    default:
      return null;
  }
}

function escapeSelector(id: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(id);
  return id.replace(/["\\]/g, "\\$&");
}

export interface PresentationMotionOptions {
  animations: readonly ResolvedMotion[];
  sceneWidth: number;
  sceneHeight: number;
  /** Root containing the rendered Scene DOM (the present mode root). */
  root: ParentNode;
  onPendingChange?: (pendingGroups: number) => void;
  reducedMotion?: boolean;
}

/**
 * Lightweight Studio presentation playback: drives the SceneRenderer `.sf-node[data-node-id]`
 * DOM with CSS/Web Animations, pauses onClick groups until click/space/→, and cancels every
 * preview animation on page change or when leaving present mode.
 */
export class PresentationMotionController {
  private readonly groups: MotionGroup[];
  private readonly animations: Animation[] = [];
  private readonly holds = new Map<string, Animation[]>();
  private readonly bases = new Map<string, { opacity: number; transform: string }>();
  private readonly elements = new Map<string, HTMLElement | null>();
  private readonly reducedMotion: boolean;
  private nextIndex = 0;
  private disposed = false;

  constructor(private readonly options: PresentationMotionOptions) {
    this.groups = buildMotionGroups(options.animations);
    this.reducedMotion = options.reducedMotion ?? (typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  pendingGroups(): number {
    return this.reducedMotion ? 0 : Math.max(0, this.groups.length - this.nextIndex);
  }

  start(): void {
    if (this.disposed) return;
    if (this.reducedMotion || !this.groups.length) {
      this.nextIndex = this.groups.length;
      this.notify();
      return;
    }
    const firstEntrance = new Map<string, number>();
    this.groups.forEach((group, index) => {
      for (const cue of group.cues) {
        if (isMotionEntrance(cue.animation.effect) && !firstEntrance.has(cue.animation.target)) firstEntrance.set(cue.animation.target, index);
      }
    });
    for (const group of this.groups) {
      for (const cue of group.cues) {
        const target = cue.animation.target;
        if (this.bases.has(target)) continue;
        const element = this.findElement(target);
        if (!element) continue;
        const inlineOpacity = Number.parseFloat(element.style.opacity || "");
        this.bases.set(target, { opacity: Number.isFinite(inlineOpacity) ? inlineOpacity : 1, transform: element.style.transform || "none" });
      }
    }
    for (const [target, groupIndex] of firstEntrance) {
      if (groupIndex === 0 && this.groups[0]?.autoStart) continue;
      const element = this.findElement(target);
      if (element) this.hold(target, element);
    }
    if (this.groups[0]?.autoStart) {
      this.nextIndex = 1;
      this.activate(0);
    } else {
      this.notify();
    }
  }

  /** Play the next waiting click group. Returns false when nothing remains (the caller may turn the page). */
  next(): boolean {
    if (this.disposed || this.reducedMotion) return false;
    if (this.nextIndex >= this.groups.length) return false;
    const index = this.nextIndex;
    this.nextIndex += 1;
    this.activate(index);
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const animation of this.animations) animation.cancel();
    this.animations.length = 0;
    for (const list of this.holds.values()) for (const animation of list) animation.cancel();
    this.holds.clear();
  }

  private activate(index: number): void {
    const group = this.groups[index];
    if (!group) {
      this.notify();
      return;
    }
    for (const cue of group.cues) {
      const target = cue.animation.target;
      this.releaseHolds(target);
      const element = this.findElement(target);
      if (!element) continue;
      const base = this.bases.get(target) ?? { opacity: 1, transform: "none" };
      if (cue.animation.effect === "appear") continue;
      if (cue.animation.effect === "disappear") {
        try {
          const animation = element.animate([{ visibility: "visible" }, { visibility: "visible", offset: 0.99 }, { visibility: "hidden" }], { delay: Math.max(0, Math.round(cue.at)), duration: 1, fill: "both" });
          this.animations.push(animation);
        } catch { /* WAAPI unavailable: skip basic preview */ }
        continue;
      }
      const playback = cueKeyframes(cue, { sceneWidth: this.options.sceneWidth, sceneHeight: this.options.sceneHeight, baseOpacity: base.opacity, baseTransform: base.transform });
      if (!playback) continue;
      try {
        const animation = element.animate(playback.keyframes, playback.options);
        this.animations.push(animation);
      } catch { /* WAAPI unavailable: skip basic preview */ }
    }
    this.notify();
  }

  private hold(target: string, element: HTMLElement): void {
    try {
      const animation = element.animate([{ opacity: 0, visibility: "hidden" }, { opacity: 0, visibility: "hidden" }], { duration: 1, fill: "both" });
      const list = this.holds.get(target) ?? [];
      list.push(animation);
      this.holds.set(target, list);
    } catch { /* WAAPI unavailable */ }
  }

  private releaseHolds(target: string): void {
    const list = this.holds.get(target);
    if (!list) return;
    for (const animation of list) animation.cancel();
    this.holds.delete(target);
  }

  private notify(): void {
    this.options.onPendingChange?.(this.pendingGroups());
  }

  private findElement(target: string): HTMLElement | null {
    if (this.elements.has(target)) return this.elements.get(target) ?? null;
    let element: HTMLElement | null = null;
    try {
      element = this.options.root.querySelector<HTMLElement>(`.sf-node[data-node-id="${escapeSelector(target)}"]`);
    } catch {
      element = null;
    }
    this.elements.set(target, element);
    return element;
  }
}
