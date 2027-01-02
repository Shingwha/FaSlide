import { libraryIcon } from "@faslide/sdk/icons";
import { rect, text } from "@faslide/sdk";
import { sourceUrl } from "../lib/data";
import theme from "../theme";
import { dispatchSlide } from "../ui/frame";

export function sourcesSlide() {
  return dispatchSlide({
    id: "sources",
    index: "12",
    label: "SOURCES / 来源与数据说明",
    source: "Data: NASA NSSDCA · Planetary Fact Sheet (Metric)",
    notes: "来源页：NASA NSSDCA 行星事实表与注释，访问日期 2026-12-22。",
    children: [
      text({ id: "sources-title", frame: [48, 84, 1000, 54], text: "来源与数据说明", textStyle: theme.textStyles.title }),
      text({ id: "sources-subtitle", frame: [48, 142, 1080, 28], text: "所有数值来自同一份公开事实表，便于横向比较。", textStyle: theme.textStyles.body }),
      rect({ id: "sources-main", frame: [48, 194, 720, 430], style: { fill: theme.colors.surface, stroke: { color: theme.colors.ink, width: 1.5 } } }),
      libraryIcon({ icon: "book-open", frame: [76, 222, 52, 52], style: { stroke: { color: theme.colors.red, width: 1.6 } } }),
      text({ id: "sources-main-label", frame: [148, 222, 580, 22], text: "PRIMARY SOURCE / 主要来源", textStyle: theme.textStyles.label }),
      text({ id: "sources-main-title", frame: [76, 292, 664, 40], text: "NASA NSSDCA · Planetary Fact Sheet — Metric", textStyle: { base: theme.textStyles.body, fontSize: 21, fontWeight: "bold" } }),
      text({ id: "sources-url", frame: [76, 346, 664, 52], text: sourceUrl, textStyle: { base: theme.textStyles.code, color: theme.colors.blue, fontSize: 14 } }),
      text({ id: "sources-accessed", frame: [76, 420, 664, 28], text: "访问日期：2026 年 12 月 22 日 · 页面更新：2026 年 11 月 13 日", textStyle: theme.textStyles.small }),
      text({ id: "sources-notes", frame: [76, 466, 664, 76], text: "参考字段包括自转周期、公转周期、平均温度、直径、日心距离与已确认卫星数量。负自转周期表示逆行自转。", textStyle: theme.textStyles.body }),
      text({ id: "sources-notes-url", frame: [76, 564, 664, 36], text: "nssdc.gsfc.nasa.gov/planetary/factsheet/planetfact_notes.html", textStyle: theme.textStyles.code }),
      rect({ id: "sources-scope", frame: [800, 194, 400, 430], style: { fill: theme.colors.ink, stroke: { color: theme.colors.ink, width: 1.5 } } }),
      text({ id: "sources-scope-label", frame: [828, 222, 344, 22], text: "DATA SCOPE / 统计范围", textStyle: { base: theme.textStyles.label, color: theme.colors.yellow } }),
      text({ id: "sources-scope-title", frame: [828, 270, 344, 96], text: "如何阅读\n本期数据", textStyle: { base: theme.textStyles.display, color: theme.colors.surface, fontSize: 44 } }),
      text({ id: "sources-scope-copy", frame: [828, 392, 344, 150], text: "8 颗行星\n公制单位\n恒星自转周期\n2026-12-22 快照\n不含月球与冥王星", textStyle: { base: theme.textStyles.body, color: theme.colors.surface, fontSize: 17, lineHeight: 1.6 } }),
      text({ id: "sources-scope-footer", frame: [828, 566, 344, 28], text: "数值经四舍五入 · 卫星数量可能更新", textStyle: { base: theme.textStyles.code, color: theme.colors.yellow } }),
    ],
  });
}
