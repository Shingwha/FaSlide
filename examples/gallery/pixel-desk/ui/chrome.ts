import { line, rect, text, type AuthorChild, type ColorValue } from "@faslide/sdk";
import { cursorRows, desktopIconRows, PIXEL_PALETTE, startFlagRows, type DesktopIcon } from "../lib/art";
import { pixelArt } from "../lib/pixel";
import theme from "../theme";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PixelWindowOptions {
  id: string;
  frame: [number, number, number, number];
  title: string;
  titleFill?: ColorValue;
  titleColor?: ColorValue;
  clientFill?: ColorValue;
  menu?: readonly string[];
  shadow?: boolean;
  buttons?: boolean;
}

export function pixelWindow({
  id,
  frame,
  title,
  titleFill = theme.colors.teal!,
  titleColor = theme.colors.white!,
  clientFill = theme.colors.white!,
  menu,
  shadow = true,
  buttons = true,
}: PixelWindowOptions): { nodes: AuthorChild[]; client: Box } {
  const [x, y, width, height] = frame;
  const border = 4;
  const titleHeight = 44;
  const menuHeight = menu ? 32 : 0;
  const nodes: AuthorChild[] = [];

  if (shadow) {
    nodes.push(rect({ id: `${id}-shadow`, frame: [x + 8, y + 8, width, height], style: { fill: theme.colors.ink, stroke: "none" } }));
  }
  nodes.push(rect({ id: `${id}-frame`, frame: [x, y, width, height], style: { fill: theme.colors.ink, stroke: "none" } }));
  nodes.push(rect({ id: `${id}-titlebar`, frame: [x + border, y + border, width - border * 2, titleHeight], style: { fill: titleFill, stroke: "none" } }));
  nodes.push(text({
    id: `${id}-title`,
    frame: [x + 16, y + 10, width - (buttons ? 140 : 32), 32],
    text: title,
    textStyle: { base: theme.textStyles.ui, color: titleColor },
    verticalAnchor: "middle",
  }));

  if (buttons) {
    const buttonY = y + border + (titleHeight - 24) / 2;
    const closeX = x + width - border - 12 - 24;
    const maxX = closeX - 28;
    const minX = maxX - 28;
    for (const [suffix, buttonX] of [["min", minX], ["max", maxX], ["close", closeX]] as const) {
      nodes.push(rect({ id: `${id}-btn-${suffix}`, frame: [buttonX, buttonY, 24, 24], style: { fill: titleColor, stroke: "none" } }));
    }
    nodes.push(rect({ id: `${id}-btn-min-mark`, frame: [minX + 6, buttonY + 15, 12, 4], style: { fill: theme.colors.ink, stroke: "none" } }));
    nodes.push(rect({ id: `${id}-btn-max-mark`, frame: [maxX + 6, buttonY + 6, 12, 12], style: { fill: "none", stroke: { color: theme.colors.ink!, width: 3 } } }));
    nodes.push(line({ id: `${id}-btn-close-a`, from: [closeX + 6, buttonY + 6], to: [closeX + 18, buttonY + 18], style: { stroke: { color: theme.colors.ink!, width: 3 } } }));
    nodes.push(line({ id: `${id}-btn-close-b`, from: [closeX + 18, buttonY + 6], to: [closeX + 6, buttonY + 18], style: { stroke: { color: theme.colors.ink!, width: 3 } } }));
  }

  let clientTop = y + border + titleHeight;
  if (menu) {
    nodes.push(rect({ id: `${id}-menubar`, frame: [x + border, clientTop, width - border * 2, menuHeight], style: { fill: theme.colors.paper, stroke: "none" } }));
    nodes.push(rect({ id: `${id}-menubar-rule`, frame: [x + border, clientTop + menuHeight - 2, width - border * 2, 2], style: { fill: theme.colors.ink, stroke: "none" } }));
    menu.forEach((label, index) => {
      nodes.push(text({
        id: `${id}-menu-${index}`,
        frame: [x + border + 14 + index * 76, clientTop + 5, 72, 24],
        text: label,
        textStyle: theme.textStyles.uiSmall,
      }));
    });
    clientTop += menuHeight;
  }
  const client: Box = {
    x: x + border,
    y: clientTop,
    width: width - border * 2,
    height: height - (clientTop - y) - border,
  };
  nodes.push(rect({ id: `${id}-client`, frame: [client.x, client.y, client.width, client.height], style: { fill: clientFill, stroke: "none" } }));
  return { nodes, client };
}

export function pixelButton({
  id,
  frame,
  label,
  fill = theme.colors.paper!,
  color = theme.colors.ink!,
  border = 3,
}: {
  id: string;
  frame: [number, number, number, number];
  label: string;
  fill?: ColorValue;
  color?: ColorValue;
  border?: number;
}): AuthorChild[] {
  const [x, y, width, height] = frame;
  return [
    rect({ id: `${id}-edge`, frame, style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: `${id}-fill`, frame: [x + border, y + border, width - border * 2, height - border * 2], style: { fill, stroke: "none" } }),
    text({
      id: `${id}-label`,
      frame: [x + border + 4, y + border + 2, width - (border + 4) * 2, height - (border + 2) * 2],
      text: label,
      textStyle: { base: theme.textStyles.button, color },
      textAlign: "center",
      verticalAnchor: "middle",
    }),
  ];
}

export function taskbar({ id, open, pressed = false }: { id: string; open?: string; pressed?: boolean }): AuthorChild[] {
  const nodes: AuthorChild[] = [
    rect({ id: `${id}-bar`, frame: [0, 720, 1024, 48], style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: `${id}-start`, frame: [8, 726, 108, 36], style: { fill: pressed ? theme.colors.coral : theme.colors.paper, stroke: "none" } }),
    ...pixelArt({ id: `${id}-flag`, rows: startFlagRows(), palette: PIXEL_PALETTE, x: 16, y: 734, cell: 2 }),
    text({ id: `${id}-start-label`, frame: [40, 731, 72, 24], text: "START", textStyle: { base: theme.textStyles.uiSmall, color: pressed ? theme.colors.white! : theme.colors.ink! } }),
  ];
  if (open) {
    nodes.push(rect({ id: `${id}-open`, frame: [124, 726, 196, 36], style: { fill: theme.colors.teal, stroke: "none" } }));
    nodes.push(text({ id: `${id}-open-label`, frame: [136, 733, 176, 24], text: open, textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.white } }));
  }
  nodes.push(text({ id: `${id}-clock`, frame: [880, 733, 128, 24], text: "09:41", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.white }, textAlign: "right" }));
  return nodes;
}

export function pageMark({
  id,
  index,
  total = 12,
  color = theme.colors.inkSoft!,
}: {
  id: string;
  index: string;
  total?: number;
  color?: ColorValue;
}): AuthorChild {
  return text({
    id,
    frame: [884, 16, 120, 24],
    text: `${index} / ${String(total).padStart(2, "0")}`,
    textStyle: { base: theme.textStyles.uiSmall, color },
    textAlign: "right",
  });
}

export function desktopIcon({
  id,
  x,
  y,
  kind,
  label,
  selected = false,
  labelColor = theme.colors.white!,
}: {
  id: string;
  x: number;
  y: number;
  kind: DesktopIcon;
  label: string;
  selected?: boolean;
  labelColor?: ColorValue;
}): AuthorChild[] {
  const nodes: AuthorChild[] = [];
  if (selected) {
    nodes.push(rect({ id: `${id}-select`, frame: [x - 6, y - 6, 54, 74], style: { fill: { color: theme.colors.ink!, opacity: 0.55 }, stroke: "none" } }));
  }
  nodes.push(...pixelArt({ id: `${id}-art`, rows: desktopIconRows(kind), palette: PIXEL_PALETTE, x, y, cell: 3 }));
  nodes.push(text({
    id: `${id}-label-shadow`,
    frame: [x - 15, y + 50, 76, 24],
    text: label,
    textStyle: { base: theme.textStyles.small, color: theme.colors.ink! },
    textAlign: "center",
  }));
  nodes.push(text({
    id: `${id}-label`,
    frame: [x - 17, y + 48, 76, 24],
    text: label,
    textStyle: { base: theme.textStyles.small, color: labelColor },
    textAlign: "center",
  }));
  return nodes;
}

export function pixelCursor({ id, x, y, cell = 2 }: { id: string; x: number; y: number; cell?: number }): AuthorChild[] {
  return pixelArt({ id, rows: cursorRows(), palette: PIXEL_PALETTE, x, y, cell });
}
