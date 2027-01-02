import { container, line, paragraph, presetShape, rect, defineSlide, type Slide, span, text } from "@faslide/sdk";
import theme from "../theme";

export function posterSlide(): Slide {
  return defineSlide({
    id: "type-specimen-poster",
    background: theme.colors.background,
    notes: [
      "TYPE — a conceptual type-specimen poster, not a real event.",
      "All lettering is native editable PowerPoint text. Fonts are embedded as a subset.",
      "The poster demonstrates mixed CJK/Latin families, inline spans, tracking, weight, and strict grid layout.",
    ].join("\n"),
    children: [
      rect({ id: "type-accent-edge", frame: [1060, 0, 20, 1620], style: { fill: theme.colors.acid, stroke: "none" } }),
      text({ id: "type-kicker", frame: [64, 60, 600, 22], text: "TYPE SPECIMEN / 001", textStyle: theme.textStyles.label }),
      text({ id: "type-top-meta", frame: [720, 60, 296, 22], text: "03 FONTS / 100% NATIVE", textStyle: theme.textStyles.micro, textAlign: "right" }),
      line({ id: "type-top-rule", from: [64, 104], to: [1016, 104], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
      text({ id: "type-display", frame: [56, 150, 968, 250], text: "TYPE", textStyle: theme.textStyles.display }),
      text({ id: "type-cjk-display", frame: [614, 356, 402, 420], text: "字", textStyle: theme.textStyles.cjkDisplay, textAlign: "center" }),
      text({
        id: "type-intro",
        frame: [64, 462, 500, 164],
        text: "汉字与拉丁字母，\n在同一套原生排版系统里相遇。",
        textStyle: theme.textStyles.body,
      }),
      text({
        id: "type-mixed-line",
        frame: [64, 666, 952, 84],
        text: paragraph({
          parts: [
            span("NATIVE", { fontFamily: theme.fonts.latin, fontSize: 52, fontWeight: "bold", color: theme.colors.paper }),
            span("  ×  ", { fontFamily: theme.fonts.latin, fontSize: 38, color: theme.colors.muted }),
            span("原生", { fontFamily: theme.fonts.cjk, fontSize: 52, fontWeight: "bold", color: theme.colors.acid }),
            span("  ×  ", { fontFamily: theme.fonts.latin, fontSize: 38, color: theme.colors.muted }),
            span("EDITABLE", { fontFamily: theme.fonts.latin, fontSize: 52, fontWeight: "bold", color: theme.colors.paper }),
          ],
          textStyle: theme.textStyles.body,
        }),
      }),
      text({
        id: "type-mixed-note",
        frame: [64, 770, 900, 44],
        text: "不是图片。每个字母都是可编辑、可重排、可嵌入字体的原生文本。",
        textStyle: theme.textStyles.small,
      }),
      text({ id: "type-specimen-label", frame: [64, 860, 900, 22], text: "SPECIMEN / 字体样本", textStyle: theme.textStyles.labelCjk }),
      line({ id: "type-specimen-rule", from: [64, 900], to: [1016, 900], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
      line({ id: "type-grid-rule-1", from: [376, 930], to: [376, 1198], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
      line({ id: "type-grid-rule-2", from: [702, 930], to: [702, 1198], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
      container({
        id: "type-specimen-grid",
        frame: [64, 930, 952, 270],
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        columnGap: 28,
        children: [
          container({
            id: "type-specimen-latin",
            size: { width: 299, height: 270 },
            display: "flex",
            flexDirection: "column",
            gap: 14,
            children: [
              text({ id: "type-latin-label", size: { width: 299, height: 20 }, text: "01 / LATIN", textStyle: theme.textStyles.label }),
              text({ id: "type-latin-sample", size: { width: 299, height: 74 }, text: "Aa Bb Cc", textStyle: theme.textStyles.specimen }),
              text({ id: "type-latin-numbers", size: { width: 299, height: 44 }, text: "0123456789", textStyle: { base: theme.textStyles.specimen, fontSize: 30, color: theme.colors.muted } }),
              text({ id: "type-latin-name", size: { width: 299, height: 22 }, text: "QUATTROCENTO SANS", textStyle: theme.textStyles.micro }),
            ],
          }),
          container({
            id: "type-specimen-cjk",
            size: { width: 299, height: 270 },
            display: "flex",
            flexDirection: "column",
            gap: 14,
            children: [
              text({ id: "type-cjk-label", size: { width: 299, height: 20 }, text: "02 / CJK", textStyle: theme.textStyles.label }),
              text({ id: "type-cjk-sample", size: { width: 299, height: 74 }, text: "字觉山海", textStyle: theme.textStyles.specimenCjk }),
              text({ id: "type-cjk-copy", size: { width: 299, height: 52 }, text: "汉字结构 / 原生排版", textStyle: theme.textStyles.small }),
              text({ id: "type-cjk-name", size: { width: 299, height: 22 }, text: "ALIMAMA SHUHEITI", textStyle: theme.textStyles.micro }),
            ],
          }),
          container({
            id: "type-specimen-system",
            size: { width: 299, height: 270 },
            display: "flex",
            flexDirection: "column",
            gap: 10,
            children: [
              text({ id: "type-system-label", size: { width: 299, height: 20 }, text: "03 / SYSTEM", textStyle: theme.textStyles.label }),
              text({ id: "type-system-native", size: { width: 299, height: 54 }, text: "NATIVE", textStyle: { base: theme.textStyles.title, fontSize: 42, color: theme.colors.acid } }),
              text({ id: "type-system-editable", size: { width: 299, height: 54 }, text: "EDITABLE", textStyle: { base: theme.textStyles.title, fontSize: 42 } }),
              text({ id: "type-system-embedded", size: { width: 299, height: 54 }, text: "EMBEDDED", textStyle: { base: theme.textStyles.title, fontSize: 42, color: theme.colors.muted } }),
            ],
          }),
        ],
      }),
      line({ id: "type-bottom-rule", from: [64, 1260], to: [1016, 1260], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
      text({
        id: "type-bottom-statement",
        frame: [64, 1300, 760, 70],
        text: "Every letter remains\na native PowerPoint text object.",
        textStyle: { base: theme.textStyles.body, fontSize: 24, lineHeight: 1.35 },
      }),
      text({ id: "type-bottom-note", frame: [64, 1390, 760, 44], text: "字体嵌入 · 混排 span · 字距 · 字重 · 原生文本", textStyle: theme.textStyles.small }),
      presetShape({ id: "type-accent-star", preset: "star4", frame: [880, 1300, 120, 120], style: { fill: theme.colors.acid, stroke: "none" } }),
      text({ id: "type-footer", frame: [64, 1530, 760, 22], text: "FaSlide / type specimen poster", textStyle: theme.textStyles.micro }),
      text({ id: "type-folio", frame: [900, 1530, 116, 22], text: "01 / 01", textStyle: theme.textStyles.micro, textAlign: "right" }),
    ],
  });
}
