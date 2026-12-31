import type { MotionPrimitive, MotionPrimitiveTiming, Size } from "@faslide/contracts";
import type { MotionPathDef } from "@faslide/ir";
import { escAttr } from "../xml";

export interface PrimitiveContext {
  nextId(): number;
  targetXml(spid: number): string;
  slideSize: Size;
  /** Resolved effect duration in ms, used by behaviors without an explicit duration override. */
  effectDuration: number;
}

interface ResolvedTiming {
  delay: number;
  duration: number;
  accel?: number;
  decel?: number;
  hold?: boolean;
}

function resolveTiming(timing: MotionPrimitiveTiming | undefined, effectDuration: number): ResolvedTiming {
  const fraction = (value: number): number => Math.round(Math.max(0, Math.min(1, value)) * 100000);
  return {
    delay: Math.max(0, Math.round(timing?.delay ?? 0)),
    duration: Math.max(1, Math.round(timing?.duration ?? effectDuration)),
    ...(timing?.accel !== undefined ? { accel: fraction(timing.accel) } : {}),
    ...(timing?.decel !== undefined ? { decel: fraction(timing.decel) } : {}),
    ...(timing?.hold !== undefined ? { hold: timing.hold } : {}),
  };
}

function behaviorCtn(ctx: PrimitiveContext, timing: ResolvedTiming, hold: boolean): string {
  const attrs = [
    `id="${ctx.nextId()}"`,
    `dur="${timing.duration}"`,
    timing.accel !== undefined ? `accel="${timing.accel}"` : "",
    timing.decel !== undefined ? `decel="${timing.decel}"` : "",
    hold ? 'fill="hold"' : "",
  ]
    .filter(Boolean)
    .join(" ");
  if (timing.delay > 0) return `<p:cTn ${attrs}><p:stCondLst><p:cond delay="${timing.delay}"/></p:stCondLst></p:cTn>`;
  return `<p:cTn ${attrs}/>`;
}

function formatFraction(value: number): string {
  const rounded = Math.round(value * 100000) / 100000;
  if (Object.is(rounded, -0) || rounded === 0) return "0";
  return rounded.toFixed(5).replace(/\.?0+$/, "");
}

/** Serialize a resolved pixel path as native animMotion slide fractions. */
export function serializeMotionPath(path: MotionPathDef, slideSize: Size): string {
  const parts = ["M", formatFraction(path.origin.x / slideSize.width), formatFraction(path.origin.y / slideSize.height)];
  for (const segment of path.segments) {
    if (segment.type === "L") {
      parts.push("L", formatFraction(segment.x / slideSize.width), formatFraction(segment.y / slideSize.height));
    } else {
      parts.push(
        "C",
        formatFraction(segment.c1x / slideSize.width),
        formatFraction(segment.c1y / slideSize.height),
        formatFraction(segment.c2x / slideSize.width),
        formatFraction(segment.c2y / slideSize.height),
        formatFraction(segment.x / slideSize.width),
        formatFraction(segment.y / slideSize.height),
      );
    }
  }
  parts.push("E");
  return parts.join(" ");
}

/** Serialize one behavior primitive into a `<p:set>`, `<p:animEffect>`, `<p:anim>`, ... element. */
export function primitiveXml(primitive: MotionPrimitive, spid: number, ctx: PrimitiveContext): string {
  const target = ctx.targetXml(spid);
  switch (primitive.kind) {
    case "set": {
      const delay = Math.max(0, Math.round(primitive.timing?.delay ?? 0));
      const ctn = `<p:cTn id="${ctx.nextId()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst></p:cTn>`;
      return (
        `<p:set><p:cBhvr>${ctn}${target}<p:attrNameLst><p:attrName>${primitive.attr}</p:attrName></p:attrNameLst></p:cBhvr>` +
        `<p:to><p:strVal val="${escAttr(primitive.value)}"/></p:to></p:set>`
      );
    }
    case "filter": {
      const timing = resolveTiming(primitive.timing, ctx.effectDuration);
      const attrs = [
        primitive.transition ? ` transition="${primitive.transition}"` : "",
        ` filter="${escAttr(primitive.filter)}"`,
        primitive.prLst ? ` prLst="${escAttr(primitive.prLst)}"` : "",
        primitive.rctx ? ` rctx="${primitive.rctx}"` : "",
      ].join("");
      return `<p:animEffect${attrs}><p:cBhvr>${behaviorCtn(ctx, timing, false)}${target}</p:cBhvr></p:animEffect>`;
    }
    case "animate": {
      const timing = resolveTiming(primitive.timing, ctx.effectDuration);
      const attrs = `${primitive.additive ? ' additive="base"' : ""}${primitive.overrideChildStyle ? ' override="childStyle"' : ""}`;
      const keyframes = primitive.keyframes
        .map((frame) => {
          const value = frame.float ? `<p:fltVal val="${escAttr(frame.value)}"/>` : `<p:strVal val="${escAttr(frame.value)}"/>`;
          return `<p:tav tm="${Math.round(Math.max(0, Math.min(1, frame.at)) * 100000)}"><p:val>${value}</p:val></p:tav>`;
        })
        .join("");
      return (
        `<p:anim calcmode="${primitive.discrete ? "discrete" : "lin"}" valueType="${primitive.valueType ?? "num"}">` +
        `<p:cBhvr${attrs}>${behaviorCtn(ctx, timing, timing.hold ?? true)}${target}<p:attrNameLst><p:attrName>${primitive.attr}</p:attrName></p:attrNameLst></p:cBhvr>` +
        `<p:tavLst>${keyframes}</p:tavLst></p:anim>`
      );
    }
    case "scale": {
      const timing = resolveTiming(primitive.timing, ctx.effectDuration);
      const by = Math.round(primitive.by * 100000);
      return `<p:animScale><p:cBhvr>${behaviorCtn(ctx, timing, timing.hold ?? true)}${target}</p:cBhvr><p:by x="${by}" y="${by}"/></p:animScale>`;
    }
    case "rotate": {
      const timing = resolveTiming(primitive.timing, ctx.effectDuration);
      const by = Math.round(primitive.byDegrees * 60000);
      return `<p:animRot by="${by}"><p:cBhvr>${behaviorCtn(ctx, timing, timing.hold ?? true)}${target}<p:attrNameLst><p:attrName>r</p:attrName></p:attrNameLst></p:cBhvr></p:animRot>`;
    }
    case "color": {
      const timing = resolveTiming(primitive.timing, ctx.effectDuration);
      const override = primitive.overrideChildStyle ? ' override="childStyle"' : "";
      const hex = primitive.to.replace(/^#/, "").toUpperCase();
      return (
        `<p:animClr clrSpc="rgb" dir="cw"><p:cBhvr${override}>${behaviorCtn(ctx, timing, timing.hold ?? true)}${target}` +
        `<p:attrNameLst><p:attrName>${primitive.attr}</p:attrName></p:attrNameLst></p:cBhvr>` +
        `<p:to><a:srgbClr val="${escAttr(hex)}"/></p:to></p:animClr>`
      );
    }
    case "motion": {
      const timing = resolveTiming(primitive.timing, ctx.effectDuration);
      const path = serializeMotionPath(primitive.path, ctx.slideSize);
      const rotate = primitive.rotateAlongPath ? ' rAng="0"' : "";
      return (
        `<p:animMotion origin="layout" path="${escAttr(path)}" pathEditMode="relative"${rotate} ptsTypes="">` +
        `<p:cBhvr>${behaviorCtn(ctx, timing, timing.hold ?? true)}${target}` +
        `<p:attrNameLst><p:attrName>ppt_x</p:attrName><p:attrName>ppt_y</p:attrName></p:attrNameLst></p:cBhvr></p:animMotion>`
      );
    }
  }
}
