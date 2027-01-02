import { defineSlide, type Slide, path, ellipse, rect, text } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer } from "../ui/base";

const rules = [
  { index: "01", name: "斟茶 · 七分满", desc: "给香气留出空间，也避免烫手。" },
  { index: "02", name: "奉茶 · 双手递", desc: "杯置杯托，双手奉上；受茶时轻声道谢。" },
  { index: "03", name: "品饮 · 先敬客", desc: "先客后主、长者为先；不催促，也不劝饮。" },
];

export function etiquetteSlide(): Slide {
  return defineSlide({
    id: "etiquette",
    background: theme.colors.bg,
    notes: "茶席礼俗因地域、民族与场合而异。本页取常见茶席礼仪：斟茶七分满（中国茶叶博物馆资料有“七分茶三分情”“茶满欺客”之说），双手奉茶，先客后主、长者为先（文化和旅游部关于传统制茶技艺及相关习俗的说明中亦提及“以茶待客、长者为先”）。核心不是繁文缛节，而是让主客都自在。碗中“七分”为示意图，非实物拍摄。",
    transition: { effect: "fade", duration: 520 },
    children: [
      eyebrow("08   /   礼与度"),
      text({
        frame: [72, 96, 610, 190],
        text: "七分茶，\n三分情。",
        textStyle: {
          fontFamily: theme.fonts.heading,
          fontSize: 72,
          fontWeight: "bold",
          lineHeight: 1.25,
          letterSpacing: 4,
          color: theme.colors.ink,
        },
      }),
      text({
        frame: [74, 300, 570, 74],
        text: "茶斟七分，留三分从容；\n话留三分，让一席茶更自在。",
        textStyle: { base: theme.textStyles.lead, fontSize: 19, lineHeight: 1.72, color: theme.colors.inkSoft },
      }),
      ...rules.flatMap((rule, i) => {
        const y = 392 + i * 64;
        return [
          text({
            frame: [72, y + 3, 40, 22],
            text: rule.index,
            textStyle: { base: theme.textStyles.folio, fontSize: 12, letterSpacing: 1.4, color: theme.colors.gold },
          }),
          text({
            frame: [114, y - 4, 184, 32],
            text: rule.name,
            textStyle: {
              fontFamily: theme.fonts.heading,
              fontSize: 20,
              fontWeight: "bold",
              lineHeight: 1.4,
              letterSpacing: 0.6,
              color: theme.colors.ink,
            },
          }),
          text({
            frame: [302, y + 1, 350, 28],
            text: rule.desc,
            textStyle: { base: theme.textStyles.bodySm, fontSize: 14.5, lineHeight: 1.6, color: theme.colors.inkSoft },
          }),
          i < rules.length - 1
            ? rect({ frame: [114, y + 48, 530, 1], style: { fill: { color: theme.colors.line!, opacity: 0.85 } } })
            : null,
        ];
      }),
      text({
        frame: [72, 598, 590, 40],
        text: "各地礼俗不尽相同，核心是让在座的人自在。",
        textStyle: { base: theme.textStyles.bodySm, fontSize: 13, lineHeight: 1.6, color: theme.colors.muted },
      }),
      ellipse({
        frame: [736, 128, 508, 508],
        style: { fill: "none", stroke: { color: theme.colors.gold!, width: 1.1, opacity: 0.36 } },
      }),
      ellipse({
        frame: [788, 155, 512, 512],
        style: { fill: "none", stroke: { color: theme.colors.moss!, width: 1, opacity: 0.16 } },
      }),
      rect({ frame: [742, 526, 468, 1], style: { fill: { color: theme.colors.line!, opacity: 0.95 } } }),
      path({
        frame: [0, 0, 1280, 720],
        viewBox: { width: 1280, height: 720 },
        commands: [
          { type: "M", x: 922, y: 224 },
          { type: "C", c1x: 904, c1y: 198, c2x: 938, c2y: 178, x: 922, y: 148 },
          { type: "M", x: 994, y: 216 },
          { type: "C", c1x: 976, c1y: 188, c2x: 1010, c2y: 166, x: 994, y: 134 },
          { type: "M", x: 1066, y: 224 },
          { type: "C", c1x: 1048, c1y: 198, c2x: 1082, c2y: 178, x: 1066, y: 148 },
        ],
        style: { fill: "none", stroke: { color: theme.colors.moss!, width: 2.1, opacity: 0.5, linecap: "round" } },
      }),
      path({
        frame: [790, 254, 400, 270],
        viewBox: { width: 400, height: 270 },
        commands: [
          { type: "M", x: 24, y: 18 },
          { type: "Q", cx: 42, cy: 155, x: 130, y: 234 },
          { type: "Q", cx: 200, cy: 270, x: 270, y: 234 },
          { type: "Q", cx: 358, cy: 155, x: 376, y: 18 },
          { type: "Z" },
        ],
        style: {
          fill: "#FBFBF5",
          stroke: { color: "#C9D1C4", width: 1.5 },
          boxShadow: { color: "#1D2E26", blur: 28, offsetY: 12, opacity: 0.13 },
        },
      }),
      path({
        frame: [790, 254, 400, 270],
        viewBox: { width: 400, height: 270 },
        commands: [
          { type: "M", x: 46, y: 98 },
          { type: "Q", cx: 66, cy: 172, x: 136, y: 230 },
          { type: "Q", cx: 200, cy: 252, x: 264, y: 230 },
          { type: "Q", cx: 334, cy: 172, x: 354, y: 98 },
          { type: "Z" },
        ],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: "#DDA354" },
              { position: 0.55, color: "#C2803D" },
              { position: 1, color: "#9C5B2D" },
            ],
          },
        },
      }),
      ellipse({
        frame: [782, 238, 416, 44],
        style: { fill: "#F8F8F1", stroke: { color: "#C9D1C4", width: 1.4 } },
      }),
      text({
        frame: [900, 310, 180, 24],
        text: "三分留白",
        textAlign: "center",
        textStyle: { base: theme.textStyles.bodySm, fontSize: 13, letterSpacing: 1.6, color: "#778576" },
      }),
      text({
        frame: [922, 400, 136, 46],
        text: "七分",
        textAlign: "center",
        textStyle: {
          fontFamily: theme.fonts.heading,
          fontSize: 28,
          fontWeight: "bold",
          lineHeight: 1.4,
          letterSpacing: 4,
          color: "#FFF5DD",
        },
      }),
      footer(8),
    ],
  });
}
