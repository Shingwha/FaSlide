import { line, text, type AuthorChild } from "@faslide/sdk";
import theme from "../theme";

export interface SlideFrameOptions {
  id: string;
  index: string;
  title: string;
  caption?: string;
  inverse?: boolean;
}

export function SlideFrame({ id, index, title, caption, inverse = false }: SlideFrameOptions): AuthorChild {
  const foreground = inverse ? theme.colors.onInverse : theme.colors.ink;
  const muted = inverse ? theme.colors.inverseMuted : theme.colors.mid;
  const rule = inverse ? theme.colors.inverseLine! : theme.colors.line!;

  return [
    text({
      id: `${id}-label`,
      frame: [56, 36, 760, 22],
      text: `${index} / ${title.toUpperCase()}`,
      textStyle: { base: theme.textStyles.label, color: muted },
    }),
    text({
      id: `${id}-index`,
      frame: [1116, 24, 108, 64],
      text: index,
      textStyle: { base: theme.textStyles.index, color: foreground },
      textAlign: "right",
      opacity: 0.18,
    }),
    line({
      id: `${id}-rule`,
      from: [56, 654],
      to: [1224, 654],
      style: { stroke: { color: rule, width: 1 } },
    }),
    caption
      ? text({
          id: `${id}-caption`,
          frame: [56, 666, 1120, 22],
          text: caption,
          textStyle: { base: theme.textStyles.small, color: muted },
        })
      : null,
  ];
}
