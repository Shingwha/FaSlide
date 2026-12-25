import { Slide, text, type AuthorChild } from "@faslide/sdk";
import { sealNode } from "../lib/ink";
import theme from "../theme";

export function poemSlide({
  id,
  index,
  line,
  gloss,
  sealChar,
  scene,
  notes,
}: {
  id: string;
  index: string;
  line: string;
  gloss: string;
  sealChar: string;
  scene: readonly AuthorChild[];
  notes: string;
}): Slide {
  return Slide({
    id,
    transition: "fade",
    background: theme.colors.background,
    notes,
    children: [
      ...scene,
      text({ id: `${id}-top-left`, frame: [64, 50, 320, 22], text: "山居秋暝 / 王维", style: theme.textStyles.micro }),
      text({ id: `${id}-top-right`, frame: [520, 50, 136, 22], text: `NO. ${index}`, style: theme.textStyles.micro, textAlign: "end" }),
      text({
        id: `${id}-line`,
        frame: [72, 902, 576, 120],
        text: line,
        style: theme.textStyles.poem,
        textAlign: "center",
        verticalAnchor: "middle",
      }),
      ...sealNode(`${id}-seal`, 598, 926, 44, sealChar),
      text({ id: `${id}-gloss`, frame: [96, 1048, 528, 80], text: gloss, style: theme.textStyles.body, textAlign: "center" }),
      text({ id: `${id}-footer-left`, frame: [64, 1216, 320, 22], text: "王维 · 山居秋暝", style: theme.textStyles.micro }),
      text({ id: `${id}-footer-right`, frame: [520, 1216, 136, 22], text: `${index} / 08`, style: theme.textStyles.micro, textAlign: "end" }),
    ],
  });
}
