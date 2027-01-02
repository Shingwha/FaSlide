import type { StyleLocation } from "../context";
import {
  MOTION_EFFECTS,
  MOTION_EFFECT_IDS,
  MOTION_MAX_REPEAT,
  MOTION_MAX_TIME_MS,
  MOTION_PARAM_SPECS,
  MOTION_STARTS,
  motionEffect,
  resolveMotionParams,
  resolveMotionPathInput,
  type MotionEasing,
  type MotionEffectId,
  type MotionPathDef,
  type MotionStart,
  type Size,
} from "@faslide/contracts";
import type { MotionSpec } from "@faslide/ir";
import type { AuthorThemeContext } from "../theme";
import { isFiniteNumber, isRecord } from "./common";

const TIMING_KEYS = ["start", "delay", "duration", "repeat", "autoReverse", "rewind", "easing"] as const;

type Location = StyleLocation;

function isMotionEffectId(value: unknown): value is MotionEffectId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(MOTION_EFFECTS, value);
}

function parseEasing(raw: unknown, bad: (message: string) => void): MotionEasing | undefined {
  if (!isRecord(raw)) {
    bad("easing must be an object { accel?, decel? } with fractions from 0 through 1.");
    return undefined;
  }
  let ok = true;
  for (const key of Object.keys(raw)) {
    if (key !== "accel" && key !== "decel") {
      ok = false;
      bad(`easing contains unknown field "${key}".`);
    }
  }
  const accel = raw.accel ?? 0;
  const decel = raw.decel ?? 0;
  if (!isFiniteNumber(accel) || accel < 0 || accel > 1) {
    ok = false;
    bad("easing.accel must be a finite number from 0 through 1.");
  }
  if (!isFiniteNumber(decel) || decel < 0 || decel > 1) {
    ok = false;
    bad("easing.decel must be a finite number from 0 through 1.");
  }
  if (ok && accel + decel > 1) {
    ok = false;
    bad("easing.accel plus easing.decel must not exceed 1.");
  }
  return ok ? { accel, decel } : undefined;
}

/**
 * Validate one authoring AnimationSpec and resolve it into a normalized MotionSpec:
 * effect id, parameter defaults, resolved colors and path segments, and full timing.
 */
export function normalizeMotionSpec(
  ctx: AuthorThemeContext,
  raw: unknown,
  target: string,
  where: string,
  at: Location,
  slideSize: Size,
): MotionSpec | undefined {
  const diag = (code: string, message: string) => ctx.diag(code, `${where}: ${message}`, at, where);
  if (!isRecord(raw)) {
    diag("MOTION_INVALID", "animation must be an object.");
    return undefined;
  }
  const effect = raw.effect;
  if (!isMotionEffectId(effect)) {
    diag("MOTION_EFFECT_UNSUPPORTED", `Unsupported motion effect ${JSON.stringify(effect)}; supported effects: ${MOTION_EFFECT_IDS.join(", ")}.`);
    return undefined;
  }
  const def = motionEffect(effect);
  const paramSpecs = MOTION_PARAM_SPECS[effect];
  const allowed = new Set<string>(["effect", ...Object.keys(paramSpecs), ...TIMING_KEYS]);
  let ok = true;
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) {
      ok = false;
      diag("MOTION_PARAM_INVALID", `Field "${key}" does not apply to ${effect}.`);
    }
  }

  // Parameters: resolve theme colors and expand path presets, then validate via the registry schema.
  let colorFailed = false;
  let pathFailed = false;
  const rawParams: Record<string, unknown> = {};
  for (const key of Object.keys(paramSpecs)) {
    if (raw[key] !== undefined) rawParams[key] = raw[key];
  }
  const paramResult = resolveMotionParams(effect, rawParams, {
    resolveColor(field, value) {
      const color = ctx.resolveColor(value, `${where}.${field}`, "local", at);
      if (color === undefined) colorFailed = true;
      return color;
    },
    resolvePath(field, value): MotionPathDef | undefined {
      const result = resolveMotionPathInput(value, slideSize);
      if ("error" in result) {
        pathFailed = true;
        diag("MOTION_PARAM_INVALID", `${effect}.${field}: ${result.error}`);
        return undefined;
      }
      return result.path;
    },
  });
  for (const issue of paramResult.issues) diag("MOTION_PARAM_INVALID", issue.message);
  if (paramResult.issues.length > 0 || colorFailed || pathFailed) ok = false;

  // Timing.
  let start: MotionStart = "onClick";
  if (raw.start !== undefined) {
    if (typeof raw.start === "string" && (MOTION_STARTS as readonly string[]).includes(raw.start)) start = raw.start as MotionStart;
    else {
      ok = false;
      diag("MOTION_PARAM_INVALID", `start must be one of ${MOTION_STARTS.join(" / ")}.`);
    }
  }
  let delay = 0;
  if (raw.delay !== undefined) {
    if (!isFiniteNumber(raw.delay) || raw.delay < 0 || raw.delay > MOTION_MAX_TIME_MS) {
      ok = false;
      diag("MOTION_PARAM_INVALID", `delay must be a finite number from 0 through ${MOTION_MAX_TIME_MS} milliseconds.`);
    } else delay = Math.round(raw.delay);
  }

  let duration = def.defaultDuration;
  let repeat: number | "untilEndOfSlide" = 1;
  let autoReverse = def.intrinsicAutoReverse === true;
  let rewind = false;
  let easing: MotionEasing = { accel: 0, decel: 0 };

  const extraTimingKeys = ["duration", "repeat", "autoReverse", "rewind", "easing"].filter((key) => raw[key] !== undefined);
  if (def.instant) {
    for (const key of extraTimingKeys) {
      ok = false;
      diag("MOTION_PARAM_INVALID", `${effect} is instantaneous and only accepts start and delay (received ${key}).`);
    }
  } else {
    if (raw.duration !== undefined) {
      if (!isFiniteNumber(raw.duration) || raw.duration < 1 || raw.duration > MOTION_MAX_TIME_MS) {
        ok = false;
        diag("MOTION_PARAM_INVALID", `duration must be a finite number from 1 through ${MOTION_MAX_TIME_MS} milliseconds.`);
      } else duration = Math.round(raw.duration);
    }
    if (raw.repeat !== undefined) {
      if (raw.repeat === "untilEndOfSlide") repeat = "untilEndOfSlide";
      else if (!isFiniteNumber(raw.repeat) || !Number.isInteger(raw.repeat) || raw.repeat < 1 || raw.repeat > MOTION_MAX_REPEAT) {
        ok = false;
        diag("MOTION_PARAM_INVALID", `repeat must be an integer from 1 through ${MOTION_MAX_REPEAT} or "untilEndOfSlide".`);
      } else repeat = raw.repeat;
    }
    if (raw.autoReverse !== undefined) {
      if (def.intrinsicAutoReverse) {
        ok = false;
        diag("MOTION_PARAM_INVALID", `${effect} reverses automatically and does not accept autoReverse.`);
      } else if (typeof raw.autoReverse !== "boolean") {
        ok = false;
        diag("MOTION_PARAM_INVALID", "autoReverse must be a boolean.");
      } else autoReverse = raw.autoReverse;
    }
    if (raw.rewind !== undefined) {
      if (typeof raw.rewind !== "boolean") {
        ok = false;
        diag("MOTION_PARAM_INVALID", "rewind must be a boolean.");
      } else rewind = raw.rewind;
    }
    if (raw.easing !== undefined) {
      const parsed = parseEasing(raw.easing, (message) => {
        ok = false;
        diag("MOTION_PARAM_INVALID", message);
      });
      if (parsed) easing = parsed;
    }
  }

  if (!ok) return undefined;
  return {
    target,
    effect,
    params: paramResult.params,
    start,
    delay,
    duration,
    repeat,
    autoReverse,
    rewind,
    easing,
  } as MotionSpec;
}
