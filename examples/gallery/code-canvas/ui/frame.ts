import { line, text, type AuthorChildren } from "@faslide/sdk";
import theme from "../theme";

export function SlideFrame({ id, index, title, code }: { id: string; index: string; title: string; code: string }): AuthorChildren {
  return [
    text({ id: `${id}-label`, frame: [56, 38, 700, 24], text: `${index} / ${title.toUpperCase()}`, style: theme.textStyles.label }),
    text({
      id: `${id}-index`,
      frame: [1080, 24, 144, 80],
      text: index,
      style: { base: theme.textStyles.display, fontSize: 64, color: theme.colors.muted },
      textAlign: "end",
      opacity: 0.16,
    }),
    line({ id: `${id}-rule`, from: [56, 652], to: [1224, 652], style: { stroke: { color: theme.colors.border, width: 1 } } }),
    text({ id: `${id}-code`, frame: [56, 664, 1100, 20], text: code, style: theme.textStyles.code }),
  ];
}
