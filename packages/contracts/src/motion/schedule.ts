import type { MotionStart } from "./types";

export type MotionNodeType = "clickEffect" | "withEffect" | "afterEffect";

export interface MotionScheduleInput {
  start: MotionStart;
  /** Delay before the effect starts inside its beat, in ms. */
  delay: number;
  /** Total time the effect occupies on the timeline, in ms. */
  span: number;
}

export interface MotionBeat<T extends MotionScheduleInput> {
  /** Offset of this beat from the start of its click group, in ms. */
  start: number;
  effects: { motion: T; nodeType: MotionNodeType }[];
}

export interface MotionGroup<T extends MotionScheduleInput> {
  /** Auto-start groups begin when the main sequence starts (leading withPrevious / afterPrevious). */
  auto: boolean;
  beats: MotionBeat<T>[];
}

/**
 * Group animations into PowerPoint's main-sequence click groups and beats:
 *  - onClick opens a new click group (waits for a slide click unless it leads the slide);
 *  - withPrevious joins the current beat, its delay relative to that beat's start;
 *  - afterPrevious opens a new beat once every earlier effect in the click group has finished;
 *  - a leading withPrevious / afterPrevious opens an auto-start group triggered on mainSeq begin.
 */
export function scheduleMotion<T extends MotionScheduleInput>(animations: readonly T[]): MotionGroup<T>[] {
  const groups: MotionGroup<T>[] = [];
  let group: MotionGroup<T> | undefined;
  let beat: MotionBeat<T> | undefined;
  let groupEnd = 0;
  for (const motion of animations) {
    const start = motion.start;
    const end = motion.delay + motion.span;
    if (start === "onClick" || !group) {
      const auto = start !== "onClick";
      group = { auto, beats: [] };
      groups.push(group);
      beat = { start: 0, effects: [] };
      group.beats.push(beat);
      groupEnd = 0;
      beat.effects.push({ motion, nodeType: auto ? (start === "withPrevious" ? "withEffect" : "afterEffect") : "clickEffect" });
      groupEnd = Math.max(groupEnd, end);
      continue;
    }
    if (start === "withPrevious") {
      beat!.effects.push({ motion, nodeType: "withEffect" });
      groupEnd = Math.max(groupEnd, beat!.start + end);
      continue;
    }
    beat = { start: groupEnd, effects: [] };
    group.beats.push(beat);
    beat.effects.push({ motion, nodeType: "afterEffect" });
    groupEnd = Math.max(groupEnd, beat.start + end);
  }
  return groups;
}
