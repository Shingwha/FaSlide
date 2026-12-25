import { Slide, text } from "@faslide/sdk";
import { sealNode } from "../lib/ink";
import { coverScene } from "../lib/scenes";
import theme from "../theme";

export function coverSlide(): Slide {
  return Slide({
    id: "cover",
    transition: "fade",
    background: theme.colors.background,
    notes: [
      "《山居秋暝》— 唐 · 王维，五言律诗，公有领域作品。",
      "十页竖屏诗画：封面、八句诗各一页、诗与画说明页。",
      "所有山、月、松、泉、竹、莲、舟与人物均由原生形状与路径绘制，没有使用照片或位图。",
      "字体：阿里妈妈东方大楷、霞鹜臻楷、霞鹜文楷、思源宋体。",
      "放映时点击可触发月亮、落叶、花瓣、渔舟等动画。",
    ].join("\n"),
    children: [
      ...coverScene(),
      text({ id: "cover-kicker", frame: [160, 92, 400, 24], text: "唐 · 王维 / 五言律诗", style: { base: theme.textStyles.small, letterSpacing: 2 }, textAlign: "center" }),
      text({ id: "cover-title", frame: [120, 134, 480, 150], text: "山居秋暝", style: theme.textStyles.display, textAlign: "center" }),
      text({ id: "cover-sub", frame: [160, 304, 400, 44], text: "一首诗的八个画面", style: { base: theme.textStyles.body, fontSize: 22 }, textAlign: "center" }),
      ...sealNode("cover-seal", 338, 356, 44, "暝"),
      text({ id: "cover-footer-left", frame: [64, 1218, 320, 22], text: "王维 · 山居秋暝", style: { base: theme.textStyles.micro, color: theme.colors.paper! } }),
      text({ id: "cover-footer-right", frame: [440, 1218, 216, 22], text: "FASLIDE / 10 PAGES", style: { base: theme.textStyles.micro, color: theme.colors.paper! }, textAlign: "end" }),
    ],
  });
}
