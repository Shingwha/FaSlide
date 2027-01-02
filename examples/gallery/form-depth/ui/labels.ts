import { text, type AuthorChild } from "@faslide/sdk";
import theme from "../theme";

export function StudyTitle({ id, title, subtitle, inverse = false }: { id: string; title: string; subtitle: string; inverse?: boolean }): AuthorChild[] {
  const color = inverse ? theme.colors.onInverse : theme.colors.ink;
  const muted = inverse ? theme.colors.inverseMuted : theme.colors.mid;
  return [
    text({
      id: `${id}-title`,
      frame: [56, 88, 520, 54],
      text: title,
      textStyle: { base: theme.textStyles.title, color },
    }),
    text({
      id: `${id}-subtitle`,
      frame: [58, 146, 560, 28],
      text: subtitle,
      textStyle: { base: theme.textStyles.caption, color: muted },
    }),
  ];
}

export function ObjectLabel({ id, x, y, text: label, inverse = false, width = 220 }: { id: string; x: number; y: number; text: string; inverse?: boolean; width?: number }): AuthorChild {
  return text({
    id,
    frame: [x - width / 2, y, width, 22],
    text: label,
    textStyle: {
      base: theme.textStyles.label,
      color: inverse ? theme.colors.inverseMuted : theme.colors.mid,
      letterSpacing: 1.4,
    },
    textAlign: "center",
  });
}
