import { defineSlide, type Slide, picture, rect, text } from "@faslide/sdk";
import { theme } from "../theme";
import { eyebrow, footer } from "../ui/base";
import { teaWares } from "../data/content";

export function teaWareSlide(): Slide {
  return defineSlide({
    id: "tea-ware",
    background: theme.colors.bg,
    notes: "器与席：以右侧实拍茶席说明主泡器、公道杯、品茗杯与茶荷茶则的分工。照片为 Antoni Shkraba 摄，Pexels 免费许可。器具选择以顺手为先，不必求全。",
    transition: { effect: "fade", duration: 520 },
    children: [
      picture({
        src: "assets/images/tea_pouring.jpg",
        frame: [716, 0, 564, 720],
        objectFit: "cover",
        alt: "茶人将白瓷壶中的茶汤注入公道杯，木质茶盘上摆着三只品茗杯与一只小茶杯。",
      }),
      eyebrow("09   /   器与席"),
      text({ frame: [72, 77, 590, 76], text: "一席茶，不必满", textStyle: theme.textStyles.h1 }),
      text({
        frame: [74, 146, 560, 64],
        text: "器不在多，顺手就好；\n席不在满，留白才见茶香。",
        textStyle: { base: theme.textStyles.lead, fontSize: 18, lineHeight: 1.65, color: theme.colors.inkSoft },
      }),
      ...teaWares.flatMap((item, i) => {
        const y = 238 + i * 86;
        return [
          text({
            frame: [72, y + 2, 40, 24],
            text: item.index,
            textStyle: { base: theme.textStyles.folio, fontSize: 14, letterSpacing: 1.4, color: theme.colors.gold },
          }),
          text({
            frame: [116, y - 4, 480, 34],
            text: item.name,
            textStyle: {
              fontFamily: theme.fonts.heading,
              fontSize: 24,
              fontWeight: "bold",
              lineHeight: 1.35,
              letterSpacing: 0.8,
              color: theme.colors.ink,
            },
          }),
          text({
            frame: [116, y + 31, 510, 28],
            text: item.desc,
            textStyle: { base: theme.textStyles.bodySm, fontSize: 15, lineHeight: 1.6, color: theme.colors.inkSoft },
          }),
          i < teaWares.length - 1
            ? rect({ frame: [116, y + 68, 496, 1], style: { fill: { color: theme.colors.line!, opacity: 0.9 } } })
            : null,
        ];
      }),
      rect({ frame: [72, 586, 560, 1], style: { fill: theme.colors.line } }),
      text({
        frame: [72, 600, 580, 40],
        text: "先把一只盖碗用熟，比买齐一套器更重要。",
        textStyle: {
          fontFamily: theme.fonts.heading,
          fontSize: 20,
          lineHeight: 1.5,
          letterSpacing: 0.8,
          color: theme.colors.primary,
        },
      }),
      footer(9, { width: 576 }),
    ],
  });
}
