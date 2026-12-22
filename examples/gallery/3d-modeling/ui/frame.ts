import { line, roundRect, text, type AuthorChildren, type ColorValue } from "@faslide/sdk";
import theme from "../theme";

export function header(id: string, eyebrow: string, title: string, subtitle: string): AuthorChildren {
  return [
    text({ id: `${id}-eyebrow`, box: [56, 42, 760, 22], text: eyebrow, style: theme.textStyles.label }),
    text({ id: `${id}-title`, box: [54, 78, 1040, 54], text: title, style: theme.textStyles.title }),
    text({ id: `${id}-subtitle`, box: [56, 142, 1060, 30], text: subtitle, style: theme.textStyles.small }),
  ];
}

export function footer(id: string, index: string, note: string): AuthorChildren {
  return [
    line({ id: `${id}-rule`, from: [56, 654], to: [1224, 654], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
    text({ id: `${id}-note`, box: [56, 666, 1040, 22], text: note, style: theme.textStyles.small }),
    text({ id: `${id}-index`, box: [1116, 660, 108, 28], text: index, style: theme.textStyles.label, textAlign: "end" }),
  ];
}

export function panel(id: string, x: number, y: number, width: number, height: number, title?: string): AuthorChildren {
  return [
    roundRect({ id: `${id}-panel`, box: [x, y, width, height], style: { fill: theme.colors.surface, stroke: { color: theme.colors.line!, width: 1 }, borderRadius: 16 } }),
    title ? text({ id: `${id}-title`, box: [x + 18, y + 14, width - 36, 24], text: title, style: { base: theme.textStyles.small, color: theme.colors.muted, fontWeight: "bold", letterSpacing: 1.1 } }) : null,
  ];
}

export function metric(id: string, x: number, y: number, value: string, label: string, width = 220): AuthorChildren {
  return [
    text({ id: `${id}-value`, box: [x, y, width, 50], text: value, style: { base: theme.textStyles.body, fontSize: 25, fontWeight: "bold", color: theme.colors.text } }),
    text({ id: `${id}-label`, box: [x, y + 54, width, 22], text: label, style: theme.textStyles.small }),
  ];
}

export function swatch(id: string, x: number, y: number, label: string, color: ColorValue): AuthorChildren {
  return [
    roundRect({ id: `${id}-swatch`, box: [x, y, 18, 18], style: { fill: color, stroke: "none", borderRadius: 4 } }),
    text({ id: `${id}-label`, box: [x + 28, y - 2, 150, 22], text: label, style: theme.textStyles.small }),
  ];
}

export function callout(id: string, x: number, y: number, title: string, color: ColorValue = theme.colors.primary!): AuthorChildren {
  return [
    roundRect({ id: `${id}-dot`, box: [x, y + 5, 8, 8], style: { fill: color, stroke: "none", borderRadius: 4 } }),
    text({ id: `${id}-text`, box: [x + 18, y, 180, 24], text: title, style: { base: theme.textStyles.small, color: theme.colors.text, fontWeight: "bold" } }),
  ];
}
