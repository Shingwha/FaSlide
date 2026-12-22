import type { Size } from "@faslide/contracts";
import type { MotionEffectName, MotionPathDef, ResolvedMotion } from "@faslide/ir";

import { PptxUnsupportedError } from "./errors";
import { escAttr } from "./xml";

/** Shape id assigned by the slide emitter for a Scene node, plus whether it can appear in p:bldLst. */
export interface MotionTargetInfo {
  shapeId: number;
  /** Only p:sp shapes may be referenced by p:bldP; pictures/graphicFrames are animated without a build entry. */
  buildable: boolean;
}

type NodeType = "clickEffect" | "withEffect" | "afterEffect";

interface ScheduledEffect {
  motion: ResolvedMotion;
  nodeType: NodeType;
}

interface Beat {
  /** Offset of this beat from the start of its click group, in ms. */
  start: number;
  effects: ScheduledEffect[];
}

interface ClickGroup {
  /** Auto-start groups begin when the main sequence starts (leading withPrevious/afterPrevious). */
  auto: boolean;
  beats: Beat[];
}

const EFFECT_NAMES: readonly MotionEffectName[] = [
  "appear",
  "fadeIn",
  "flyIn",
  "wipe",
  "zoom",
  "pulse",
  "grow",
  "spin",
  "fadeOut",
  "disappear",
  "flyOut",
  "wipeOut",
  "zoomOut",
  "motionPath",
];

const INSTANT = new Set<MotionEffectName>(["appear", "disappear"]);

function formatFraction(value: number): string {
  const rounded = Math.round(value * 100000) / 100000;
  if (Object.is(rounded, -0) || rounded === 0) return "0";
  return rounded.toFixed(5).replace(/\.?0+$/, "");
}

function serializeMotionPath(path: MotionPathDef, slideSize: Size): string {
  const origin = path.origin ?? { x: 0, y: 0 };
  const parts = ["M", formatFraction(origin.x / slideSize.width), formatFraction(origin.y / slideSize.height)];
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

function fail(index: number, message: string): never {
  throw new PptxUnsupportedError(`动画[${index}] 无法写出 p:timing：${message}`);
}

function edgeCode(edge: string): number {
  switch (edge) {
    case "top":
      return 1;
    case "right":
      return 2;
    case "bottom":
      return 4;
    case "left":
      return 8;
    default:
      return 0;
  }
}

function directionCode(direction: string): number {
  switch (direction) {
    case "up":
      return 1;
    case "right":
      return 2;
    case "down":
      return 4;
    case "left":
      return 8;
    default:
      return 0;
  }
}

/**
 * Group authored animations into PowerPoint's main-sequence click groups and beats.
 *
 *  - onClick opens a new click group (waits for a slide click unless it leads the slide).
 *  - withPrevious joins the current beat; its delay is relative to that beat's start.
 *  - afterPrevious opens a new beat at max(end of every earlier effect in the click group) and
 *    keeps its own delay inside the new beat.
 *  - A leading withPrevious/afterPrevious opens an auto-start group triggered on mainSeq begin.
 */
function schedule(animations: readonly ResolvedMotion[], durations: readonly number[]): ClickGroup[] {
  const groups: ClickGroup[] = [];
  let group: ClickGroup | undefined;
  let beat: Beat | undefined;
  let groupEnd = 0;

  animations.forEach((motion, index) => {
    const start = motion.start ?? "onClick";
    if (start !== "onClick" && start !== "withPrevious" && start !== "afterPrevious") {
      fail(index, `未知的 start=${JSON.stringify(start)}`);
    }
    const delay = motion.delay ?? 0;
    if (typeof delay !== "number" || !Number.isFinite(delay) || delay < 0 || delay > 600_000) {
      fail(index, `delay 必须是非负有限毫秒数（当前 ${String(motion.delay)}）`);
    }
    const ms = Math.round(delay);
    const span = durations[index]! * (motion.effect === "pulse" ? 2 : 1);

    if (start === "onClick" || !group) {
      const auto = start !== "onClick";
      group = { auto, beats: [] };
      groups.push(group);
      beat = { start: 0, effects: [] };
      group.beats.push(beat);
      groupEnd = 0;
      beat.effects.push({ motion, nodeType: auto ? (start === "withPrevious" ? "withEffect" : "afterEffect") : "clickEffect" });
      groupEnd = Math.max(groupEnd, ms + span);
      return;
    }
    if (start === "withPrevious") {
      beat!.effects.push({ motion, nodeType: "withEffect" });
      groupEnd = Math.max(groupEnd, beat!.start + ms + span);
      return;
    }
    // afterPrevious: next beat starts once every earlier effect in this click group has finished.
    beat = { start: groupEnd, effects: [] };
    group.beats.push(beat);
    beat.effects.push({ motion, nodeType: "afterEffect" });
    groupEnd = Math.max(groupEnd, beat.start + ms + span);
  });
  return groups;
}

/**
 * Emit a native <p:timing> subtree for one slide, or "" when there are no animations.
 * `targets` maps Scene node ids to the shape ids emitted in the same slide spTree.
 */
export function timingXml(animations: readonly ResolvedMotion[], targets: ReadonlyMap<string, MotionTargetInfo>, slideSize: Size): string {
  if (!animations.length) return "";

  let nextId = 2;
  const nid = (): number => ++nextId;

  const durations: number[] = [];
  const resolvedTargets: MotionTargetInfo[] = [];

  animations.forEach((motion, index) => {
    if (!motion || typeof motion !== "object") fail(index, "动画记录必须是对象");
    if (!EFFECT_NAMES.includes(motion.effect)) fail(index, `不支持的效果 ${JSON.stringify(motion.effect)}`);
    if (typeof motion.target !== "string" || !motion.target) fail(index, "缺少目标节点 id");
    const target = targets.get(motion.target);
    if (!target) fail(index, `目标节点 ${motion.target} 在本页没有对应的原生形状 id`);
    const instant = INSTANT.has(motion.effect);
    if (instant) {
      durations.push(1);
    } else {
      if (typeof motion.duration !== "number" || !Number.isFinite(motion.duration) || motion.duration < 1) {
        fail(index, `duration 必须是正有限毫秒数（当前 ${String(motion.duration)}）`);
      }
      durations.push(Math.max(1, Math.round(motion.duration)));
    }
    resolvedTargets.push(target);
  });

  const groups = schedule(animations, durations);
  const targetXml = (spid: number): string => `<p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl>`;
  const attrList = (...names: string[]): string => `<p:attrNameLst>${names.map((name) => `<p:attrName>${name}</p:attrName>`).join("")}</p:attrNameLst>`;

  const setVisibility = (spid: number, value: "visible" | "hidden", delayMs: number): string =>
    `<p:set><p:cBhvr><p:cTn id="${nid()}" dur="1" fill="hold"><p:stCondLst><p:cond delay="${delayMs}"/></p:stCondLst></p:cTn>${targetXml(spid)}${attrList("style.visibility")}</p:cBhvr><p:to><p:strVal val="${value}"/></p:to></p:set>`;

  const animEffectXml = (spid: number, dur: number, transition: "in" | "out", filter: string): string =>
    `<p:animEffect transition="${transition}" filter="${escAttr(filter)}"><p:cBhvr><p:cTn id="${nid()}" dur="${dur}"/>${targetXml(spid)}</p:cBhvr></p:animEffect>`;

  const tavStr = (value: string): string => `<p:val><p:strVal val="${escAttr(value)}"/></p:val>`;

  const animXml = (
    spid: number,
    dur: number,
    attr: string,
    from: string,
    to: string,
    options: { additiveBase?: boolean; hold?: boolean },
  ): string => {
    const additive = options.additiveBase ? ' additive="base"' : "";
    const hold = options.hold === false ? "" : ' fill="hold"';
    return (
      `<p:anim calcmode="lin" valueType="num"><p:cBhvr${additive}><p:cTn id="${nid()}" dur="${dur}"${hold}/>${targetXml(spid)}${attrList(attr)}</p:cBhvr>` +
      `<p:tavLst><p:tav tm="0">${tavStr(from)}</p:tav><p:tav tm="100000">${tavStr(to)}</p:tav></p:tavLst></p:anim>`
    );
  };

  const zoomBehavior = (spid: number, dur: number, attr: "ppt_w" | "ppt_h", entrance: boolean): string => {
    const hold = entrance ? ' fill="hold"' : "";
    const first = entrance ? '<p:fltVal val="0"/>' : `<p:strVal val="${attr}"/>`;
    const last = entrance ? `<p:strVal val="#${attr}"/>` : `<p:strVal val="4*${attr}"/>`;
    return (
      `<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="${nid()}" dur="${dur}"${hold}/>${targetXml(spid)}${attrList(attr)}</p:cBhvr>` +
      `<p:tavLst><p:tav tm="0"><p:val>${first}</p:val></p:tav><p:tav tm="100000"><p:val>${last}</p:val></p:tav></p:tavLst></p:anim>`
    );
  };

  const animScaleXml = (spid: number, dur: number, by: number): string =>
    `<p:animScale><p:cBhvr><p:cTn id="${nid()}" dur="${dur}" fill="hold"/>${targetXml(spid)}</p:cBhvr><p:by x="${by}" y="${by}"/></p:animScale>`;

  const animRotXml = (spid: number, dur: number, by: number): string =>
    `<p:animRot by="${by}"><p:cBhvr><p:cTn id="${nid()}" dur="${dur}" fill="hold"/>${targetXml(spid)}${attrList("r")}</p:cBhvr></p:animRot>`;

  const animMotionXml = (spid: number, dur: number, pathData: string): string =>
    `<p:animMotion origin="layout" path="${escAttr(pathData)}" pathEditMode="relative" ptsTypes=""><p:cBhvr><p:cTn id="${nid()}" dur="${dur}" fill="hold"/>${targetXml(spid)}${attrList("ppt_x", "ppt_y")}</p:cBhvr></p:animMotion>`;

  const effectAttrs = (motion: ResolvedMotion, index: number, nodeType: NodeType): string => {
    const effect = motion.effect;
    let presetId: number;
    let presetClass: "entr" | "emph" | "exit" | "path";
    let subtype = 0;
    let extra = "";
    switch (effect) {
      case "appear":
        presetId = 1;
        presetClass = "entr";
        break;
      case "fadeIn":
        presetId = 10;
        presetClass = "entr";
        break;
      case "flyIn": {
        presetId = 2;
        presetClass = "entr";
        subtype = edgeCode(motion.from ?? "bottom");
        if (!subtype) fail(index, `flyIn.from 非法：${JSON.stringify(motion.from)}`);
        break;
      }
      case "wipe": {
        presetId = 22;
        presetClass = "entr";
        subtype = directionCode(motion.direction ?? "down");
        if (!subtype) fail(index, `wipe.direction 非法：${JSON.stringify(motion.direction)}`);
        break;
      }
      case "zoom":
        presetId = 23;
        presetClass = "entr";
        subtype = 16;
        break;
      case "pulse":
      case "grow":
        presetId = 6;
        presetClass = "emph";
        if (effect === "pulse") extra += ' autoRev="1"';
        break;
      case "spin":
        presetId = 8;
        presetClass = "emph";
        break;
      case "fadeOut":
        presetId = 10;
        presetClass = "exit";
        break;
      case "disappear":
        presetId = 1;
        presetClass = "exit";
        break;
      case "flyOut": {
        presetId = 2;
        presetClass = "exit";
        subtype = edgeCode(motion.to ?? "bottom");
        if (!subtype) fail(index, `flyOut.to 非法：${JSON.stringify(motion.to)}`);
        break;
      }
      case "wipeOut": {
        presetId = 22;
        presetClass = "exit";
        subtype = directionCode(motion.direction ?? "down");
        if (!subtype) fail(index, `wipeOut.direction 非法：${JSON.stringify(motion.direction)}`);
        break;
      }
      case "zoomOut":
        presetId = 23;
        presetClass = "exit";
        subtype = 16;
        break;
      case "motionPath":
        presetId = 0;
        presetClass = "path";
        extra += ' accel="50000" decel="50000"';
        break;
      default:
        return fail(index, `不支持的效果 ${JSON.stringify(effect)}`);
    }
    return ` presetID="${presetId}" presetClass="${presetClass}" presetSubtype="${subtype}"${extra} fill="hold" grpId="0" nodeType="${nodeType}"`;
  };

  const behaviors = (motion: ResolvedMotion, index: number, dur: number, spid: number): string => {
    const effect = motion.effect;
    switch (effect) {
      case "appear":
        return setVisibility(spid, "visible", 0);
      case "disappear":
        return setVisibility(spid, "hidden", 0);
      case "fadeIn":
        return setVisibility(spid, "visible", 0) + animEffectXml(spid, dur, "in", "fade");
      case "fadeOut":
        return animEffectXml(spid, dur, "out", "fade") + setVisibility(spid, "hidden", Math.max(0, dur - 1));
      case "flyIn": {
        const from = motion.from ?? "bottom";
        let xFrom = "#ppt_x";
        let xTo = "#ppt_x";
        let yFrom = "#ppt_y";
        let yTo = "#ppt_y";
        if (from === "top") yFrom = "0-#ppt_h/2";
        else if (from === "right") xFrom = "1+#ppt_w/2";
        else if (from === "bottom") yFrom = "1+#ppt_h/2";
        else if (from === "left") xFrom = "0-#ppt_w/2";
        else fail(index, `flyIn.from 非法：${JSON.stringify(from)}`);
        return (
          setVisibility(spid, "visible", 0) +
          animXml(spid, dur, "ppt_x", xFrom, xTo, { additiveBase: true }) +
          animXml(spid, dur, "ppt_y", yFrom, yTo, { additiveBase: true })
        );
      }
      case "flyOut": {
        const to = motion.to ?? "bottom";
        let xTo = "ppt_x";
        let yTo = "ppt_y";
        if (to === "top") yTo = "0-ppt_h/2";
        else if (to === "right") xTo = "1+ppt_w/2";
        else if (to === "bottom") yTo = "1+ppt_h/2";
        else if (to === "left") xTo = "0-ppt_w/2";
        else fail(index, `flyOut.to 非法：${JSON.stringify(to)}`);
        return (
          animXml(spid, dur, "ppt_x", "ppt_x", xTo, { additiveBase: true, hold: false }) +
          animXml(spid, dur, "ppt_y", "ppt_y", yTo, { additiveBase: true, hold: false }) +
          setVisibility(spid, "hidden", Math.max(0, dur - 1))
        );
      }
      case "wipe":
      case "wipeOut": {
        const direction = motion.direction ?? "down";
        if (!directionCode(direction)) fail(index, `${effect}.direction 非法：${JSON.stringify(direction)}`);
        const filter = `wipe(${direction})`;
        return effect === "wipe"
          ? setVisibility(spid, "visible", 0) + animEffectXml(spid, dur, "in", filter)
          : animEffectXml(spid, dur, "out", filter) + setVisibility(spid, "hidden", Math.max(0, dur - 1));
      }
      case "zoom":
        return (
          setVisibility(spid, "visible", 0) +
          zoomBehavior(spid, dur, "ppt_w", true) +
          zoomBehavior(spid, dur, "ppt_h", true)
        );
      case "zoomOut":
        return (
          zoomBehavior(spid, dur, "ppt_w", false) +
          zoomBehavior(spid, dur, "ppt_h", false) +
          setVisibility(spid, "hidden", Math.max(0, dur - 1))
        );
      case "pulse":
      case "grow": {
        const scale = motion.scale ?? (effect === "pulse" ? 1.08 : 1.5);
        if (typeof scale !== "number" || !Number.isFinite(scale) || scale <= 0) fail(index, `${effect}.scale 必须是正的有限数字`);
        const by = Math.round(scale * 100000);
        if (by <= 0) fail(index, `${effect}.scale 过小，无法写出有效 animScale`);
        if (effect === "pulse" && by <= 100000) fail(index, "pulse.scale 必须大于 1");
        if (effect === "grow" && by === 100000) fail(index, "grow.scale 不能为 1（无变化）");
        return animScaleXml(spid, dur, by);
      }
      case "spin": {
        const degrees = motion.degrees ?? 360;
        if (typeof degrees !== "number" || !Number.isFinite(degrees)) fail(index, "spin.degrees 必须是有限数字");
        const by = Math.round(degrees * 60000);
        if (by === 0) fail(index, "spin.degrees 不能为 0");
        return animRotXml(spid, dur, by);
      }
      case "motionPath": {
        if (!motion.path) {
          fail(index, "motionPath 缺少路径数据");
        }
        return animMotionXml(spid, dur, serializeMotionPath(motion.path!, slideSize));
      }
      default:
        return fail(index, `不支持的效果 ${JSON.stringify(effect)}`);
    }
  };

  let effectsIndex = 0;
  const groupsXml = groups
    .map((group) => {
      const gid = nid();
      const beatsXml = group.beats
        .map((beat) => {
          const bid = nid();
          const effectsXml = beat.effects
            .map((scheduled) => {
              const index = effectsIndex++;
              const motion = scheduled.motion;
              const dur = durations[index]!;
              const spid = resolvedTargets[index]!.shapeId;
              const eid = nid();
              const attrs = effectAttrs(motion, index, scheduled.nodeType);
              const delay = Math.round(motion.delay ?? 0);
              return (
                `<p:par><p:cTn id="${eid}"${attrs}><p:stCondLst><p:cond delay="${delay}"/></p:stCondLst>` +
                `<p:childTnLst>${behaviors(motion, index, dur, spid)}</p:childTnLst></p:cTn></p:par>`
              );
            })
            .join("");
          return `<p:par><p:cTn id="${bid}" fill="hold"><p:stCondLst><p:cond delay="${Math.round(beat.start)}"/></p:stCondLst><p:childTnLst>${effectsXml}</p:childTnLst></p:cTn></p:par>`;
        })
        .join("");
      const conds = group.auto
        ? '<p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>'
        : '<p:cond delay="indefinite"/>';
      return `<p:par><p:cTn id="${gid}" fill="hold"><p:stCondLst>${conds}</p:stCondLst><p:childTnLst>${beatsXml}</p:childTnLst></p:cTn></p:par>`;
    })
    .join("");

  const buildIds: number[] = [];
  animations.forEach((motion) => {
    const target = targets.get(motion.target)!;
    if (target.buildable && !buildIds.includes(target.shapeId)) buildIds.push(target.shapeId);
  });
  const bldLst = buildIds.length
    ? `<p:bldLst>${buildIds.map((spid) => `<p:bldP spid="${spid}" grpId="0" animBg="1"/>`).join("")}</p:bldLst>`
    : "";

  return (
    `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>` +
    `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${groupsXml}</p:childTnLst></p:cTn>` +
    `<p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>` +
    `<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>` +
    `</p:childTnLst></p:cTn></p:par></p:tnLst>${bldLst}</p:timing>`
  );
}
