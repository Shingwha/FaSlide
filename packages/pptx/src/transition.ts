import type { ResolvedTransition, TransitionEffect } from "@faslide/contracts";
import { PptxUnsupportedError } from "./errors";

const MC_NS = "http://schemas.openxmlformats.org/markup-compatibility/2006";
const P14_NS = "http://schemas.microsoft.com/office/powerpoint/2010/main";
const P159_NS = "http://schemas.microsoft.com/office/powerpoint/2015/09/main";

/** Native slide transition effect fragments (ECMA-376 p:transition children). */
const TRANSITION_CHILD: Record<Exclude<TransitionEffect, "morph">, string> = {
  fade: "<p:fade/>",
  push: '<p:push dir="l"/>',
  wipe: '<p:wipe dir="l"/>',
  cover: '<p:cover dir="l"/>',
  dissolve: "<p:dissolve/>",
  zoom: '<p:zoom dir="in"/>',
};

const MORPH_OPTION: Record<NonNullable<ResolvedTransition["by"]>, string> = {
  object: "byObject",
  word: "byWord",
  character: "byChar",
};

/**
 * Serialize a resolved slide transition as native `p:transition`.
 * Morph uses the Office 2015 extension inside `mc:AlternateContent` with a fade fallback for
 * PowerPoint versions that do not support it (PowerPoint 2016 and older).
 */
export function transitionXml(transition: ResolvedTransition | undefined): string {
  if (!transition) return "";
  const advance = transition.advanceAfter !== undefined ? ` advTm="${transition.advanceAfter}"` : "";
  if (transition.effect === "morph") {
    const option = MORPH_OPTION[transition.by ?? "object"];
    return (
      `<mc:AlternateContent xmlns:mc="${MC_NS}">` +
      `<mc:Choice xmlns:p159="${P159_NS}" Requires="p159">` +
      `<p:transition p14:dur="${transition.duration}"${advance} xmlns:p14="${P14_NS}"><p159:morph option="${option}"/></p:transition>` +
      `</mc:Choice>` +
      `<mc:Fallback><p:transition spd="med"${advance}><p:fade/></p:transition></mc:Fallback>` +
      `</mc:AlternateContent>`
    );
  }
  const child = TRANSITION_CHILD[transition.effect];
  if (!child) throw new PptxUnsupportedError(`不支持的页面切换效果：${String(transition.effect)}`);
  return `<p:transition p14:dur="${transition.duration}"${advance} xmlns:p14="${P14_NS}">${child}</p:transition>`;
}
