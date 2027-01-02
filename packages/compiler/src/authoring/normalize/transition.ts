import type { StyleLocation } from "../context";
import {
  MORPH_BY_VALUES,
  TRANSITION_EFFECT_IDS,
  TRANSITION_MAX_TIME_MS,
  isTransitionEffect,
  transitionEffectDef,
  type MorphBy,
  type TransitionSpec,
} from "@faslide/contracts";
import type { AuthorThemeContext } from "../theme";
import { isFiniteNumber, isRecord, reportUnknown } from "./common";

/** Validate a Slide transition object and keep only the fields the author provided. */
export function normalizeTransition(ctx: AuthorThemeContext, raw: unknown, where: string, at?: StyleLocation): TransitionSpec | undefined {
  if (!isRecord(raw)) {
    ctx.diag("TRANSITION_UNSUPPORTED", `${where} must be an object { effect, duration?, advanceAfter?, by? }.`, at, where);
    return undefined;
  }
  reportUnknown(ctx, raw, ["effect", "duration", "advanceAfter", "by"], where, at);
  const effect = raw.effect;
  if (!isTransitionEffect(effect)) {
    ctx.diag("TRANSITION_UNSUPPORTED", `${where}.effect must be one of ${TRANSITION_EFFECT_IDS.join(", ")}.`, at, where);
    return undefined;
  }
  const def = transitionEffectDef(effect);
  let ok = true;
  let duration: number | undefined;
  if (raw.duration !== undefined) {
    if (!isFiniteNumber(raw.duration) || raw.duration < 1 || raw.duration > TRANSITION_MAX_TIME_MS) {
      ok = false;
      ctx.diag("TRANSITION_PARAM_INVALID", `${where}.duration must be a finite number from 1 through ${TRANSITION_MAX_TIME_MS} milliseconds.`, at, where);
    } else duration = Math.round(raw.duration);
  }
  let advanceAfter: number | undefined;
  if (raw.advanceAfter !== undefined) {
    if (!isFiniteNumber(raw.advanceAfter) || raw.advanceAfter < 1 || raw.advanceAfter > TRANSITION_MAX_TIME_MS) {
      ok = false;
      ctx.diag("TRANSITION_PARAM_INVALID", `${where}.advanceAfter must be a finite number from 1 through ${TRANSITION_MAX_TIME_MS} milliseconds.`, at, where);
    } else advanceAfter = Math.round(raw.advanceAfter);
  }
  let by: MorphBy | undefined;
  if (raw.by !== undefined) {
    if (!def.morphBy) {
      ok = false;
      ctx.diag("TRANSITION_PARAM_INVALID", `${where}.by applies only to morph transitions.`, at, where);
    } else if (typeof raw.by !== "string" || !(MORPH_BY_VALUES as readonly string[]).includes(raw.by)) {
      ok = false;
      ctx.diag("TRANSITION_PARAM_INVALID", `${where}.by must be one of ${MORPH_BY_VALUES.join(" / ")}.`, at, where);
    } else by = raw.by as MorphBy;
  }
  if (!ok) return undefined;
  return {
    effect,
    ...(duration !== undefined ? { duration } : {}),
    ...(advanceAfter !== undefined ? { advanceAfter } : {}),
    ...(by !== undefined ? { by } : {}),
  };
}
