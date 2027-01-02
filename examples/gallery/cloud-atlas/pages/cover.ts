import { rect, defineSlide, type Slide, text } from "@faslide/sdk";
import { cloudArt } from "../lib/clouds";
import theme from "../theme";

export function coverSlide(): Slide {
  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.background,
    notes: [
      "CLOUD ATLAS — cover.",
      "A field guide to the ten WMO cloud genera. All cloud illustrations are stylized generative drawings made from native PowerPoint shapes, not photographs.",
      "Sources: WMO International Cloud Atlas (cloudatlas.wmo.int); altitude bands are mid-latitude references from WMO guidance.",
      "Fonts: Sorts Mill Goudy, Quattrocento Sans, LXGW WenKai (SIL OFL 1.1).",
    ].join("\n"),
    children: [
      text({ id: "cover-kicker", frame: [64, 56, 560, 20], text: "A FIELD GUIDE TO THE TEN CLOUD GENERA", textStyle: theme.textStyles.labelStrong }),
      text({ id: "cover-edition", frame: [640, 56, 196, 20], text: "VOL. 01 / 13 PLATES", textStyle: theme.textStyles.label, textAlign: "right" }),
      text({ id: "cover-title-a", frame: [56, 94, 700, 132], text: "CLOUD", textStyle: theme.textStyles.display }),
      text({ id: "cover-title-b", frame: [56, 204, 700, 132], text: "ATLAS", textStyle: theme.textStyles.display }),
      text({ id: "cover-cjk", frame: [64, 354, 560, 84], text: "云彩图鉴", textStyle: theme.textStyles.cjkTitle }),
      text({ id: "cover-sub", frame: [64, 448, 600, 44], text: "十个云属 · 一本便携的观云手册", textStyle: { base: theme.textStyles.cjkBody, fontSize: 22 } }),
      rect({ id: "cover-rule", frame: [64, 500, 84, 4], style: { fill: theme.colors.ochre, stroke: "none" } }),

      rect({ id: "cover-plate", frame: [64, 536, 772, 430], style: { fill: theme.colors.surface, stroke: { color: theme.colors.line!, width: 1 } } }),
      cloudArt({ id: "cover-art", genus: "cumulus", seed: 47, x: 64, y: 536, width: 772, height: 430 }),
      text({ id: "cover-plate-caption", frame: [64, 978, 520, 20], text: "PLATE I — CUMULUS / 积云", textStyle: theme.textStyles.labelStrong }),
      text({ id: "cover-plate-meta", frame: [580, 978, 256, 20], text: "LOW CLOUD · 0–2 km", textStyle: theme.textStyles.label, textAlign: "right" }),

      text({
        id: "cover-desc",
        frame: [64, 1014, 520, 60],
        text: "从高空的冰晶卷云，到带来雷暴的积雨云——十个拉丁名字，一张完整的天空地图。",
        textStyle: theme.textStyles.cjkSmall,
      }),
      text({ id: "cover-meta-1", frame: [640, 1014, 196, 20], text: "10 CLOUD GENERA", textStyle: { base: theme.textStyles.labelStrong, color: theme.colors.ink }, textAlign: "right" }),
      text({ id: "cover-meta-2", frame: [640, 1040, 196, 20], text: "3 ALTITUDE BANDS", textStyle: { base: theme.textStyles.label, color: theme.colors.ink }, textAlign: "right" }),
      text({ id: "cover-meta-3", frame: [640, 1066, 196, 20], text: "0 PHOTOGRAPHS", textStyle: { base: theme.textStyles.label, color: theme.colors.coral }, textAlign: "right" }),

      rect({ id: "cover-footer-rule", frame: [64, 1126, 772, 1], style: { fill: theme.colors.line, stroke: "none" } }),
      text({ id: "cover-footer-left", frame: [64, 1138, 620, 20], text: "WMO CLASSIFICATION · STYLIZED NATIVE ILLUSTRATIONS", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.4 } }),
      text({ id: "cover-footer-right", frame: [640, 1138, 196, 20], text: "FASLIDE / 2026", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.4 }, textAlign: "right" }),
    ],
  });
}
