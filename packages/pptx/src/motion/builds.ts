import type { ResolvedMotionGroup } from "@faslide/ir";

/** Shape id assigned by the slide emitter for a Scene node, plus whether it can appear in p:bldLst. */
export interface MotionTargetInfo {
  shapeId: number;
  /** Only p:sp shapes may be referenced by p:bldP; pictures/graphicFrames are animated without a build entry. */
  buildable: boolean;
}

/** `p:bldLst` entries for every buildable shape referenced by the timeline, in first-use order. */
export function buildListXml(groups: readonly ResolvedMotionGroup[], targets: ReadonlyMap<string, MotionTargetInfo>): string {
  const ids: number[] = [];
  for (const group of groups) {
    for (const beat of group.beats) {
      for (const { motion } of beat.effects) {
        const target = targets.get(motion.target);
        if (target?.buildable && !ids.includes(target.shapeId)) ids.push(target.shapeId);
      }
    }
  }
  if (!ids.length) return "";
  return `<p:bldLst>${ids.map((id) => `<p:bldP spid="${id}" grpId="0" animBg="1"/>`).join("")}</p:bldLst>`;
}
