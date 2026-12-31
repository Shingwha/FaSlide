/** Native slide transition effects supported by PPTX export. */
export type TransitionEffect = "fade" | "push" | "wipe" | "cover" | "dissolve" | "zoom" | "morph";

/** Morph matching mode; other transitions do not accept `by`. */
export type MorphBy = "object" | "word" | "character";

/** Authoring transition spec attached to a Slide. */
export interface TransitionSpec {
  effect: TransitionEffect;
  /** Transition duration in milliseconds. */
  duration?: number;
  /** Auto-advance delay in milliseconds (`advTm`); omitted means advance on click only. */
  advanceAfter?: number;
  /** Morph matching mode (morph only). */
  by?: MorphBy;
}

/** Resolved transition stored in Scene: defaults applied, ready for serialization. */
export interface ResolvedTransition {
  effect: TransitionEffect;
  duration: number;
  advanceAfter?: number;
  by?: MorphBy;
}
