import { motionEffect, type Size } from "@faslide/contracts";
import type { ResolvedMotion, SceneMotion } from "@faslide/ir";
import { PptxUnsupportedError } from "../errors";
import { buildListXml, type MotionTargetInfo } from "./builds";
import { primitiveXml, type PrimitiveContext } from "./primitives";

export type { MotionTargetInfo } from "./builds";

function effectAttrs(motion: ResolvedMotion, nodeType: string, firstForShape: boolean): string {
  const def = motionEffect(motion.effect);
  const preset = def.preset(motion.params);
  const attrs = [
    `presetID="${preset.presetId}"`,
    `presetClass="${preset.presetClass}"`,
    `presetSubtype="${preset.presetSubtype}"`,
    motion.repeat === "untilEndOfSlide" ? 'repeatCount="indefinite"' : motion.repeat > 1 ? `repeatCount="${motion.repeat * 1000}"` : "",
    motion.easing.accel > 0 ? `accel="${Math.round(motion.easing.accel * 100000)}"` : "",
    motion.easing.decel > 0 ? `decel="${Math.round(motion.easing.decel * 100000)}"` : "",
    motion.autoReverse ? 'autoRev="1"' : "",
    `fill="${motion.rewind ? "remove" : "hold"}"`,
    // PowerPoint writes grpId="0" only on the first effect of a shape; repeating it on the
    // remaining effects of that shape makes PowerPoint skip every effect on it.
    firstForShape ? 'grpId="0"' : "",
    `nodeType="${nodeType}"`,
  ];
  return attrs.filter(Boolean).join(" ");
}

/**
 * Emit a native `<p:timing>` subtree for one slide, or "" when the page has no animation.
 * The timeline is already scheduled into click groups / beats by the compiler; this is a
 * pure serialization: preset metadata and behaviors come from the effect registry.
 */
export function timingXml(motion: SceneMotion, targets: ReadonlyMap<string, MotionTargetInfo>, slideSize: Size): string {
  if (!motion.groups.length) return "";
  let nextId = 2;
  const nid = (): number => ++nextId;
  const targetXml = (spid: number): string => `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;
  const groupedShapes = new Set<string>();

  const effectXml = (item: ResolvedMotion, nodeType: string): string => {
    const target = targets.get(item.target);
    if (!target) throw new PptxUnsupportedError(`动画目标 ${item.target} 在本页没有对应的原生形状 id`);
    const firstForShape = !groupedShapes.has(item.target);
    groupedShapes.add(item.target);
    const def = motionEffect(item.effect);
    const ctx: PrimitiveContext = { nextId: nid, targetXml, slideSize, effectDuration: item.duration };
    const behaviors = def.behaviors(item.params, item.duration).map((primitive) => primitiveXml(primitive, target.shapeId, ctx)).join("");
    const id = nid();
    return (
      `<p:par><p:cTn id="${id}" ${effectAttrs(item, nodeType, firstForShape)}>` +
      `<p:stCondLst><p:cond delay="${Math.round(item.delay)}"/></p:stCondLst>` +
      `<p:childTnLst>${behaviors}</p:childTnLst></p:cTn></p:par>`
    );
  };

  const groupsXml = motion.groups
    .map((group) => {
      const gid = nid();
      const beatsXml = group.beats
        .map((beat) => {
          const bid = nid();
          const effectsXml = beat.effects.map(({ motion: item, nodeType }) => effectXml(item, nodeType)).join("");
          return `<p:par><p:cTn id="${bid}" fill="hold"><p:stCondLst><p:cond delay="${Math.round(beat.start)}"/></p:stCondLst><p:childTnLst>${effectsXml}</p:childTnLst></p:cTn></p:par>`;
        })
        .join("");
      const conditions = group.auto
        ? '<p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>'
        : '<p:cond delay="indefinite"/>';
      return `<p:par><p:cTn id="${gid}" fill="hold"><p:stCondLst>${conditions}</p:stCondLst><p:childTnLst>${beatsXml}</p:childTnLst></p:cTn></p:par>`;
    })
    .join("");

  return (
    `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>` +
    `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${groupsXml}</p:childTnLst></p:cTn>` +
    `<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>` +
    `<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>` +
    `</p:childTnLst></p:cTn></p:par></p:tnLst>${buildListXml(motion.groups, targets)}</p:timing>`
  );
}
