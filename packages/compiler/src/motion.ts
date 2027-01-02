import { diagnostic, originLocator, scheduleMotion, type Diagnostic, type NodeOrigin } from "@faslide/contracts";
import type { MotionSpec, ResolvedMotion, SceneMotion } from "@faslide/ir";

/** Facts about a top-level Scene node needed to validate animation targets. */
export interface MotionTargetInfo {
  kind: string;
  hasText: boolean;
}

export interface MotionResolveContext {
  pageId: string;
  /** Authored nodes by id (used to locate targets). */
  origins?: ReadonlyMap<string, NodeOrigin>;
  /** Top-level Scene nodes that can be referenced by `p:timing`. */
  targets: ReadonlyMap<string, MotionTargetInfo>;
  /** Ids of layout containers (expanded into multiple nodes). */
  containerIds?: ReadonlySet<string>;
  /** Ids of nodes nested inside native groups; animations must target the group instead. */
  groupChildIds?: ReadonlySet<string>;
  /** Target id -> reason for native nodes that cannot be referenced reliably by `p:timing`. */
  unsupportedTargetReasons?: ReadonlyMap<string, string>;
}

export interface MotionResolveResult {
  motion?: SceneMotion;
  diagnostics: Diagnostic[];
}

/**
 * Validate animation targets, compute each effect's timeline span once, and schedule the
 * resolved motions into PowerPoint click groups / beats. Normalization has already resolved
 * effect parameters and timing; this stage only knows the slide's Scene nodes.
 */
export function resolveSlideMotion(specs: readonly MotionSpec[], ctx: MotionResolveContext): MotionResolveResult {
  const diagnostics: Diagnostic[] = [];
  const resolved: ResolvedMotion[] = [];
  for (const spec of specs) {
    const target = spec.target;
    const origin = ctx.origins?.get(target);
    const locator = origin ? originLocator(origin) : { slideId: ctx.pageId, nodeId: target };
    const fail = (code: string, message: string) => diagnostics.push(diagnostic("error", code, message, { phase: "compile", locator }));
    const info = ctx.targets.get(target);
    if (!info) {
      if (ctx.containerIds?.has(target)) fail("MOTION_TARGET_UNSUPPORTED", `Target ${target} is a layout container; animate its expanded visual nodes instead.`);
      else if (ctx.groupChildIds?.has(target)) fail("MOTION_TARGET_UNSUPPORTED", `Target ${target} is inside a group; animate the group instead.`);
      else if (ctx.unsupportedTargetReasons?.has(target)) fail("MOTION_TARGET_UNSUPPORTED", ctx.unsupportedTargetReasons.get(target)!);
      else fail("MOTION_TARGET_MISSING", `Target node ${target} is not present on this page.`);
      continue;
    }
    if (spec.effect === "fillColor" && info.kind !== "shape") {
      fail("MOTION_TARGET_UNSUPPORTED", `fillColor requires a shape target (received ${info.kind} ${target}).`);
      continue;
    }
    if (spec.effect === "fontColor" && (info.kind !== "shape" || !info.hasText)) {
      fail("MOTION_TARGET_UNSUPPORTED", `fontColor requires a text shape target (received ${info.kind} ${target}).`);
      continue;
    }
    const cycles = spec.repeat === "untilEndOfSlide" ? 1 : spec.repeat;
    const span = spec.duration * (spec.autoReverse ? 2 : 1) * cycles;
    resolved.push({ ...spec, span });
  }
  if (!resolved.length) return { diagnostics };
  return { motion: { groups: scheduleMotion(resolved) }, diagnostics };
}
