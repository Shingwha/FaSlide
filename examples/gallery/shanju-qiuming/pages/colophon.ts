import { ellipse, paragraph, rect, Slide, text } from "@faslide/sdk";
import { inkPath, K, sealNode } from "../lib/ink";
import theme from "../theme";

export function colophonSlide(): Slide {
  return Slide({
    id: "colophon",
    transition: "fade",
    background: theme.colors.background,
    notes: [
      "诗与画说明页：全诗、注释与制作信息。",
      "诗：王维《山居秋暝》（701–761），公有领域作品。",
      "注释为常见字词释义；“王孙”句反用《楚辞·招隐士》“王孙兮归来，山中兮不可以久留”之意。",
      "画面全部由原生形状与路径绘制，无照片或位图。",
      "字体：阿里妈妈东方大楷、霞鹜臻楷、霞鹜文楷、思源宋体。",
    ].join("\n"),
    children: [
      inkPath("colophon-hill", [
        { type: "M", x: 0, y: 1176 },
        { type: "Q", cx: 180, cy: 1100, x: 360, y: 1150 },
        { type: "Q", cx: 540, cy: 1190, x: 720, y: 1118 },
        { type: "L", x: 720, y: 1280 },
        { type: "L", x: 0, y: 1280 },
        { type: "Z" },
      ], K.moss, 0.16),
      ellipse({ id: "colophon-mist", frame: [160, 1128, 400, 56], style: { fill: K.mist, stroke: "none" }, opacity: 0.45 }),

      text({ id: "colophon-top-left", frame: [64, 54, 420, 22], text: "山居秋暝 / 王维（唐） / 五言律诗", style: theme.textStyles.micro }),
      text({ id: "colophon-top-right", frame: [520, 54, 136, 22], text: "10 / 10", style: theme.textStyles.micro, textAlign: "end" }),

      text({
        id: "colophon-poem",
        frame: [100, 128, 520, 288],
        text: "空山新雨后，天气晚来秋。\n明月松间照，清泉石上流。\n竹喧归浣女，莲动下渔舟。\n随意春芳歇，王孙自可留。",
        style: { base: theme.textStyles.poem, fontSize: 36, lineHeight: 1.9, letterSpacing: 2 },
        textAlign: "center",
      }),
      ...sealNode("colophon-seal", 340, 430, 40, "暝"),
      rect({ id: "colophon-rule", frame: [64, 500, 592, 1], style: { fill: K.mist, stroke: "none" } }),

      text({ id: "colophon-notes-label", frame: [64, 522, 300, 20], text: "注释 / NOTES", style: { base: theme.textStyles.micro, letterSpacing: 1.6 } }),
      text({
        id: "colophon-notes",
        frame: [64, 552, 592, 230],
        text: [
          paragraph({ parts: ["暝：日落时分，天色将晚。"], style: { base: theme.textStyles.small, fontSize: 15, lineHeight: 1.75 }, spaceAfter: 6 }),
          paragraph({ parts: ["浣女：洗衣服的女子。"], style: { base: theme.textStyles.small, fontSize: 15, lineHeight: 1.75 }, spaceAfter: 6 }),
          paragraph({ parts: ["春芳：春天的花草。"], style: { base: theme.textStyles.small, fontSize: 15, lineHeight: 1.75 }, spaceAfter: 6 }),
          paragraph({ parts: ["王孙：诗人自指。末句反用《楚辞·招隐士》“王孙兮归来，山中兮不可以久留”之意，表达愿意留在山中的心愿。"], style: { base: theme.textStyles.small, fontSize: 15, lineHeight: 1.75 } }),
        ],
      }),

      text({ id: "colophon-meta-label", frame: [64, 792, 360, 20], text: "画面说明 / COLOPHON", style: { base: theme.textStyles.micro, letterSpacing: 1.6 } }),
      text({
        id: "colophon-meta",
        frame: [64, 822, 592, 200],
        text: [
          paragraph({ parts: ["八幅小景均由原生形状与路径绘制，没有使用照片或位图。"], style: { base: theme.textStyles.small, fontSize: 14, lineHeight: 1.75 }, spaceAfter: 6 }),
          paragraph({ parts: ["诗：王维《山居秋暝》（701–761），公有领域作品。"], style: { base: theme.textStyles.small, fontSize: 14, lineHeight: 1.75 }, spaceAfter: 6 }),
          paragraph({ parts: ["字体：阿里妈妈东方大楷、霞鹜臻楷、霞鹜文楷、思源宋体。"], style: { base: theme.textStyles.small, fontSize: 14, lineHeight: 1.75 }, spaceAfter: 6 }),
          paragraph({ parts: ["FaSlide · 10 pages · 720×1280 · 9:16"], style: { base: theme.textStyles.micro, fontSize: 13 } }),
        ],
      }),

      text({ id: "colophon-footer-left", frame: [64, 1216, 320, 22], text: "王维 · 山居秋暝", style: theme.textStyles.micro }),
      text({ id: "colophon-footer-right", frame: [440, 1216, 216, 22], text: "FASLIDE / 2026", style: theme.textStyles.micro, textAlign: "end" }),
    ],
  });
}
