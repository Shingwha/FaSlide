import type { MorphBy, TransitionEffect } from "./types";

export interface TransitionEffectDef {
  /** Default duration in milliseconds when the author omits it. */
  defaultDuration: number;
  /** Morph matching modes accepted by `by`; empty/absent means `by` is not applicable. */
  morphBy?: readonly MorphBy[];
  /** Minimum PowerPoint version for native support. */
  minimumPowerPoint?: string;
  /** Fallback transition written for versions without native support. */
  fallback?: TransitionEffect;
}

export const TRANSITION_MAX_TIME_MS = 600_000;

export const MORPH_BY_VALUES: readonly MorphBy[] = ["object", "word", "character"];

export const TRANSITION_EFFECTS = {
  fade: { defaultDuration: 500 },
  push: { defaultDuration: 500 },
  wipe: { defaultDuration: 500 },
  cover: { defaultDuration: 500 },
  dissolve: { defaultDuration: 500 },
  zoom: { defaultDuration: 500 },
  morph: { defaultDuration: 2000, morphBy: MORPH_BY_VALUES, minimumPowerPoint: "2019", fallback: "fade" },
} satisfies Record<TransitionEffect, TransitionEffectDef>;

export const TRANSITION_EFFECT_IDS = Object.keys(TRANSITION_EFFECTS) as TransitionEffect[];

export function isTransitionEffect(value: unknown): value is TransitionEffect {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(TRANSITION_EFFECTS, value);
}

export function transitionEffectDef(effect: TransitionEffect): TransitionEffectDef {
  return TRANSITION_EFFECTS[effect];
}
