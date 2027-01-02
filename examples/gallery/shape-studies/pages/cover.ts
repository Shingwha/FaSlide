import { ellipse, roundRect, text } from "@faslide/sdk";
import { config } from "../lib/config";
import theme from "../theme";
import { StudySlide } from "../ui/frame";

export function coverSlide() {
  return StudySlide({
    id: "cover",
    index: "00",
    title: "Shape",
    page: "01",
    showHeader: false,
    showFooter: false,
    background: theme.colors.ice,
    notes: "封面：SHAPE。浅冰蓝底、纯色钴蓝圆与朱红方形。",
    children: [
      text({ id: "cover-kicker", frame: [72, 44, 600, 14], text: config.issue, textStyle: { base: theme.textStyles.label, color: theme.colors.cobalt! } }),
      text({ id: "cover-folio", frame: [1108, 42, 100, 16], text: "01 / 12", textStyle: theme.textStyles.folio, textAlign: "right" }),
      text({ id: "cover-title", frame: [64, 112, 920, 220], text: "SHAPE", textStyle: { base: theme.textStyles.display, fontSize: 180, lineHeight: 0.86, letterSpacing: -6 } }),
      text({ id: "cover-subtitle", frame: [72, 326, 460, 90], text: config.subtitle, textStyle: { base: theme.textStyles.lead, fontSize: 18, lineHeight: 1.5, color: theme.colors.muted } }),
      text({ id: "cover-meta", frame: [72, 630, 600, 14], text: config.meta.join("  /  "), textStyle: { base: theme.textStyles.label, color: theme.colors.ink!, letterSpacing: 1.6 } }),
      ellipse({ id: "cover-circle", frame: [740, 140, 400, 400], style: { fill: theme.colors.cobalt!, stroke: "none" } }),
      roundRect({ id: "cover-square", frame: [840, 240, 200, 200], style: { fill: theme.colors.vermilion!, stroke: "none", borderRadius: 0 } }),
    ],
  });
}
