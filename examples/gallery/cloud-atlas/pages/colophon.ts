import { cell, paragraph, rect, table, text } from "@faslide/sdk";
import { genera } from "../data/genera";
import theme from "../theme";
import { atlasSlide } from "../ui/frame";

export function colophonSlide() {
  return atlasSlide({
    id: "colophon",
    label: "CLOUD ATLAS / INDEX & SOURCES",
    page: "13 / 13",
    footerLeft: "WMO INTERNATIONAL CLOUD ATLAS · CLOUD ATLAS BY FASLIDE",
    footerRight: "END / 13",
    notes: [
      "Index of the ten plates plus sources and production notes.",
      "Classification: WMO International Cloud Atlas, ten cloud genera.",
      "Altitude bands: mid-latitude reference values from WMO guidance and Hong Kong Observatory education material; boundaries vary with latitude and overlap.",
      "Illustrations are stylized native-shape drawings, not photographs and not to scale.",
      "Fonts: Sorts Mill Goudy, Quattrocento Sans, LXGW WenKai (SIL OFL 1.1). Built with FaSlide.",
    ].join("\n"),
    children: [
      text({ id: "colophon-title", frame: [64, 92, 772, 56], text: "索引与说明", textStyle: theme.textStyles.cjkHeading }),
      text({ id: "colophon-sub", frame: [64, 148, 772, 40], text: "Index, sources & colophon", textStyle: { base: theme.textStyles.latin, fontSize: 26 } }),

      table({
        id: "colophon-index",
        frame: [64, 206, 772, 416],
        columns: [{ width: 58 }, { width: 108 }, { width: 180 }, { width: 66 }, { width: 140 }, { width: 220 }],
        style: {
          header: { fill: theme.colors.ink, textStyle: { fontFamily: theme.fonts.sans, fontSize: 11, letterSpacing: 1.2, color: theme.colors.surface! } },
          body: { fill: theme.colors.surface, textStyle: { fontFamily: theme.fonts.body, fontSize: 14, color: theme.colors.ink! }, stripeFill: "#E7EFEE", stripeRows: true },
          border: { color: theme.colors.line!, width: 1 },
          padding: { top: 7, right: 10, bottom: 7, left: 10 },
        },
        rows: [
          [
            cell({ text: "PLATE" }),
            cell({ text: "中文名", textStyle: { fontFamily: theme.fonts.body } }),
            cell({ text: "LATIN NAME" }),
            cell({ text: "ABBR." }),
            cell({ text: "ALTITUDE" }),
            cell({ text: "PRECIPITATION" }),
          ],
          ...genera.map((genus) => [
            cell({ text: genus.plate }),
            cell({ text: genus.zh, textStyle: { fontSize: 15 } }),
            cell({ text: genus.latin, textStyle: { fontFamily: theme.fonts.heading, fontSize: 15, fontStyle: "italic" } }),
            cell({ text: genus.abbr, textStyle: { fontFamily: theme.fonts.heading, fontSize: 15 } }),
            cell({ text: genus.bandLabel, textStyle: { fontFamily: theme.fonts.sans, fontSize: 11, letterSpacing: 1.1 } }),
            cell({ text: genus.precipShort }),
          ]),
        ],
      }),

      text({ id: "colophon-notes-label", frame: [64, 650, 772, 20], text: "SOURCES & NOTES / 资料来源", textStyle: theme.textStyles.labelStrong }),
      text({
        id: "colophon-notes",
        frame: [64, 680, 772, 224],
        text: [
          paragraph({
            parts: ["分类依据：World Meteorological Organization《International Cloud Atlas》（cloudatlas.wmo.int）——十个云属、拉丁学名与缩写。"],
            textStyle: theme.textStyles.cjkSmall,
            spaceAfter: 6,
          }),
          paragraph({
            parts: ["高度带：中纬度参考值，高云约 5–13 km、中云约 2–7 km、低云 0–2 km；随纬度变化且相互重叠（WMO；香港天文台教育页）。"],
            textStyle: theme.textStyles.cjkSmall,
            spaceAfter: 6,
          }),
          paragraph({
            parts: ["插图说明：所有云形均由原生 PowerPoint 形状（椭圆、路径、线条）生成，属风格化示意，并非照片，也未按真实比例绘制。"],
            textStyle: theme.textStyles.cjkSmall,
            spaceAfter: 6,
          }),
          paragraph({
            parts: ["字体：Sorts Mill Goudy · Quattrocento Sans · LXGW WenKai（SIL OFL 1.1）。由 FaSlide 构建，全部文字与图形均可编辑。"],
            textStyle: theme.textStyles.cjkSmall,
          }),
        ],
      }),

      rect({ id: "colophon-quote-rule", frame: [64, 946, 84, 3], style: { fill: theme.colors.ochre, stroke: "none" } }),
      text({ id: "colophon-quote-en", frame: [64, 964, 772, 48], text: "The sky writes in ten alphabets.", textStyle: { base: theme.textStyles.latin, fontSize: 34 } }),
      text({ id: "colophon-quote-zh", frame: [64, 1018, 772, 30], text: "天空用十种字母书写。", textStyle: { base: theme.textStyles.cjkSmall, fontSize: 18, color: theme.colors.muted } }),
    ],
  });
}
