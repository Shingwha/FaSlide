import { group, rect, defineSlide, type Slide, text, type AuthorChild, type AnimationSpec } from "@faslide/sdk";
import {
  cursorRows,
  desktopIconRows,
  floppyRows,
  PIXEL_PALETTE,
  smileyRows,
  wallpaperRows,
  type DesktopIcon,
} from "../lib/art";
import { logicalGroup } from "../lib/group";
import { pixelArt } from "../lib/pixel";
import theme from "../theme";
import { desktopIcon, pageMark, pixelButton, pixelWindow, taskbar } from "../ui/chrome";

function wallpaper(id: string): AuthorChild[] {
  return pixelArt({ id, rows: wallpaperRows(), palette: PIXEL_PALETTE, x: 0, y: 0, cell: 32 });
}

function cursorGroup(id: string, x: number, y: number, animation?: AnimationSpec): AuthorChild {
  return group({
    id,
    frame: [x, y, 24, 36],
    ...(animation ? { animation } : {}),
    children: pixelArt({ id: `${id}-px`, rows: cursorRows(), palette: PIXEL_PALETTE, x: 0, y: 0, cell: 2 }),
  });
}

export function desktopSlide(): Slide {
  return defineSlide({
    id: "desktop",
    transition: { effect: "fade" },
    background: theme.colors.teal,
    notes: [
      "Desktop. Click to move the cursor toward PIXEL PAINT.",
      "Wallpaper, icons, taskbar, and cursor are native rectangles and pixel text.",
    ].join("\n"),
    children: [
      ...wallpaper("desktop-wallpaper"),
      ...desktopIcon({ id: "desktop-icon-computer", x: 64, y: 84, kind: "computer", label: "我的电脑" }),
      ...desktopIcon({ id: "desktop-icon-paint", x: 64, y: 184, kind: "paint", label: "画图", selected: true }),
      ...desktopIcon({ id: "desktop-icon-terminal", x: 64, y: 284, kind: "terminal", label: "终端" }),
      ...desktopIcon({ id: "desktop-icon-trash", x: 64, y: 384, kind: "trash", label: "回收站" }),

      rect({ id: "desktop-tooltip", frame: [148, 190, 156, 28], style: { fill: theme.colors.ink, stroke: "none" } }),
      rect({ id: "desktop-tooltip-notch", frame: [140, 198, 8, 8], style: { fill: theme.colors.ink, stroke: "none" } }),
      text({ id: "desktop-tooltip-text", frame: [160, 192, 140, 24], text: "PIXEL PAINT", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.white! } }),

      cursorGroup("desktop-cursor", 420, 420, {
        effect: "motionPath",
        start: "onClick",
        path: { type: "custom", segments: [{ type: "L", x: -328, y: -216 }] },
        duration: 900,
      }),
      pageMark({ id: "desktop-page", index: "03", color: theme.colors.white! }),
      ...taskbar({ id: "desktop" }),
    ],
  });
}

interface MenuItem {
  label: string;
  icon: DesktopIcon | "smiley";
}

const startItems: MenuItem[] = [
  { label: "Programs", icon: "folder" },
  { label: "Documents", icon: "document" },
  { label: "Settings", icon: "gear" },
  { label: "Find", icon: "search" },
  { label: "Help", icon: "help" },
];

const programItems: MenuItem[] = [
  { label: "Pixel Paint", icon: "paint" },
  { label: "Pixel Term", icon: "terminal" },
  { label: "Pixel Puzzle", icon: "smiley" },
  { label: "Pixel Files", icon: "folder" },
];

function menuIcon(id: string, kind: DesktopIcon | "smiley", x: number, y: number): AuthorChild[] {
  return kind === "smiley"
    ? pixelArt({ id, rows: smileyRows(), palette: PIXEL_PALETTE, x: x + 2, y: y + 2, cell: 2 })
    : pixelArt({ id, rows: desktopIconRows(kind), palette: PIXEL_PALETTE, x, y, cell: 2 });
}

export function startMenuSlide(): Slide {
  const submenu: AuthorChild[] = [
    rect({ id: "submenu-shadow", frame: [300, 408, 232, 176], style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: "submenu-edge", frame: [292, 400, 232, 176], style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: "submenu-face", frame: [296, 404, 224, 168], style: { fill: theme.colors.paper, stroke: "none" } }),
    rect({ id: "submenu-select", frame: [300, 406, 216, 36], style: { fill: theme.colors.blue, stroke: "none" } }),
    ...programItems.flatMap((item, index) => {
      const itemY = 410 + index * 40;
      return [
        ...menuIcon(`submenu-icon-${index}`, item.icon, 304, itemY + 6),
        text({
          id: `submenu-label-${index}`,
          frame: [340, itemY + 7, 168, 26],
          text: item.label,
          textStyle: { base: theme.textStyles.uiSmall, color: index === 0 ? theme.colors.white! : theme.colors.ink! },
        }),
      ];
    }),
    cursorGroup("submenu-cursor", 424, 434),
  ];

  return defineSlide({
    id: "start-menu",
    transition: { effect: "fade" },
    background: theme.colors.teal,
    notes: [
      "Start menu open. Click to open the Programs submenu.",
      "The left banner is a vertical stack of native pixel text.",
    ].join("\n"),
    children: [
      ...wallpaper("start-wallpaper"),
      ...taskbar({ id: "start", pressed: true }),
      pageMark({ id: "start-page", index: "04", color: theme.colors.white! }),

      rect({ id: "start-shadow", frame: [16, 396, 280, 332], style: { fill: theme.colors.ink, stroke: "none" } }),
      rect({ id: "start-edge", frame: [8, 388, 280, 332], style: { fill: theme.colors.ink, stroke: "none" } }),
      rect({ id: "start-face", frame: [12, 392, 272, 324], style: { fill: theme.colors.paper, stroke: "none" } }),
      rect({ id: "start-banner", frame: [12, 392, 40, 324], style: { fill: theme.colors.coral, stroke: "none" } }),
      text({
        id: "start-banner-text",
        frame: [12, 430, 40, 240],
        text: "P\nI\nX\nE\nL\n \nD\nE\nS\nK",
        textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.white! },
        textAlign: "center",
      }),
      rect({ id: "start-select", frame: [64, 400, 212, 38], style: { fill: theme.colors.paperShade, stroke: "none" } }),
      ...startItems.flatMap((item, index) => {
        const itemY = 400 + index * 40;
        return [
          ...menuIcon(`start-icon-${index}`, item.icon, 72, itemY + 6),
          text({ id: `start-label-${index}`, frame: [112, itemY + 6, 172, 32], text: item.label, textStyle: theme.textStyles.ui }),
        ];
      }),
      rect({ id: "start-divider", frame: [68, 606, 204, 2], style: { fill: theme.colors.ink, stroke: "none" } }),
      ...menuIcon("start-icon-power", "power", 72, 620),
      text({ id: "start-label-power", frame: [112, 620, 172, 32], text: "Shut Down", textStyle: theme.textStyles.ui }),

      logicalGroup({
        id: "start-submenu",
        frame: [292, 400, 240, 184],
        animation: { effect: "zoom", start: "onClick", duration: 240 },
        children: submenu,
      }),
    ],
  });
}

export function saveDialogSlide(): Slide {
  const dialog = pixelWindow({
    id: "dialog",
    frame: [256, 248, 512, 264],
    title: "PIXEL PAINT",
    titleFill: theme.colors.coral!,
    clientFill: theme.colors.paper!,
  });
  const { client } = dialog;
  const nodes: AuthorChild[] = [
    ...dialog.nodes,
    ...pixelArt({ id: "dialog-floppy", rows: floppyRows(), palette: PIXEL_PALETTE, x: client.x + 28, y: client.y + 48, cell: 5 }),
    text({ id: "dialog-question", frame: [client.x + 140, client.y + 42, 336, 84], text: "Save changes to\nUNTITLED.BMP?", textStyle: theme.textStyles.body }),
    text({ id: "dialog-sub", frame: [client.x + 140, client.y + 126, 336, 24], text: "Your pixel masterpiece awaits.", textStyle: { base: theme.textStyles.small, color: theme.colors.greyDark! } }),
    ...pixelButton({ id: "dialog-yes", frame: [332, 452, 112, 44], label: "Yes", fill: theme.colors.coral!, color: theme.colors.white! }),
    ...pixelButton({ id: "dialog-no", frame: [456, 452, 112, 44], label: "No" }),
    ...pixelButton({ id: "dialog-cancel", frame: [580, 452, 112, 44], label: "Cancel" }),
    cursorGroup("dialog-cursor", 434, 464),
  ];

  return defineSlide({
    id: "save-dialog",
    transition: { effect: "zoom" },
    background: theme.colors.teal,
    notes: [
      "Modal dialog over a dimmed desktop. Click to pop the dialog in.",
      "Classic save prompt with a native floppy-disk pixel sprite.",
    ].join("\n"),
    children: [
      ...wallpaper("dialog-wallpaper"),
      ...taskbar({ id: "dialog" }),
      rect({ id: "dialog-dim", frame: [0, 0, 1024, 768], style: { fill: { color: theme.colors.ink!, opacity: 0.55 }, stroke: "none" } }),
      pageMark({ id: "dialog-page", index: "06", color: theme.colors.white! }),
      logicalGroup({
        id: "dialog-window",
        frame: [256, 248, 528, 272],
        animation: { effect: "zoom", start: "onClick", duration: 240 },
        children: nodes,
      }),
    ],
  });
}

const files = [
  { name: "PIXEL_DESK.PPTX" },
  { name: "CLOUD_ATLAS.PPTX" },
  { name: "PROOFS.PPTX" },
  { name: "SHANJU.PPTX" },
  { name: "TERRA_FORMA.PPTX" },
  { name: "README.TXT" },
];

export function fileManagerSlide(): Slide {
  const win = pixelWindow({
    id: "files",
    frame: [112, 84, 800, 584],
    title: "MY DECKS",
    titleFill: theme.colors.blue!,
    menu: ["File", "Edit", "View", "Help"],
  });
  const { client } = win;

  const treeItems = ["Desktop", "My Decks", "Cloud Atlas", "Proofs", "Shanju", "Terra Forma"];
  const treeNodes: AuthorChild[] = [
    rect({ id: "files-tree-edge", frame: [client.x + 12, client.y + 60, 176, client.height - 104], style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: "files-tree-face", frame: [client.x + 14, client.y + 62, 172, client.height - 108], style: { fill: theme.colors.paper, stroke: "none" } }),
    ...treeItems.flatMap((label, index) => {
      const itemY = client.y + 76 + index * 32;
      const selected = index === 1;
      return [
        ...(selected ? [rect({ id: "files-tree-select", frame: [client.x + 18, itemY - 4, 164, 28], style: { fill: theme.colors.blue, stroke: "none" } })] : []),
        rect({ id: `files-tree-icon-${index}`, frame: [client.x + 28, itemY + 4, 12, 12], style: { fill: selected ? theme.colors.white! : theme.colors.teal!, stroke: "none" } }),
        text({
          id: `files-tree-label-${index}`,
          frame: [client.x + 50, itemY, 124, 24],
          text: label,
          textStyle: { base: theme.textStyles.small, color: selected ? theme.colors.white! : theme.colors.ink! },
        }),
      ];
    }),
    text({
      id: "files-tree-foot",
      frame: [client.x + 28, client.y + client.height - 72, 150, 24],
      text: "C: 120 MB FREE",
      textStyle: { base: theme.textStyles.small, color: theme.colors.greyDark! },
    }),
  ];

  const gridNodes: AuthorChild[] = files.flatMap((file, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const cellX = 328 + column * 200;
    const cellY = 232 + row * 120;
    const selected = index === 0;
    const iconX = cellX + 61;
    const iconY = cellY;
    return [
      ...(selected ? [rect({ id: "files-select", frame: [cellX - 8, cellY - 6, 186, 114], style: { fill: theme.colors.blue, stroke: "none" } })] : []),
      ...(index === 5
        ? pixelArt({ id: "files-icon-5", rows: desktopIconRows("document"), palette: PIXEL_PALETTE, x: cellX + 64, y: iconY + 3, cell: 3 })
        : pixelArt({ id: `files-icon-${index}`, rows: floppyRows(), palette: PIXEL_PALETTE, x: iconX, y: iconY, cell: 3 })),
      text({
        id: `files-label-${index}`,
        frame: [cellX - 7, cellY + 58, 184, 52],
        text: file.name,
        textStyle: { base: theme.textStyles.uiSmall, color: selected ? theme.colors.white! : theme.colors.ink! },
        textAlign: "center",
      }),
    ];
  });

  const properties: AuthorChild[] = [
    rect({ id: "files-pop-shadow", frame: [720, 244, 192, 156], style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: "files-pop-edge", frame: [712, 236, 192, 156], style: { fill: theme.colors.ink, stroke: "none" } }),
    rect({ id: "files-pop-face", frame: [716, 240, 184, 148], style: { fill: theme.colors.paper, stroke: "none" } }),
    text({ id: "files-pop-title", frame: [728, 250, 164, 24], text: "PIXEL_DESK.PPTX", textStyle: theme.textStyles.uiSmall }),
    rect({ id: "files-pop-rule", frame: [728, 278, 160, 2], style: { fill: theme.colors.ink, stroke: "none" } }),
    text({ id: "files-pop-1", frame: [728, 290, 168, 24], text: "12 pages", textStyle: theme.textStyles.small }),
    text({ id: "files-pop-2", frame: [728, 314, 168, 24], text: "1024 × 768 · 4:3", textStyle: theme.textStyles.small }),
    text({ id: "files-pop-3", frame: [728, 338, 168, 24], text: "Native shapes only", textStyle: { base: theme.textStyles.small, color: theme.colors.teal! } }),
    text({ id: "files-pop-4", frame: [728, 362, 168, 24], text: "0 images", textStyle: { base: theme.textStyles.small, color: theme.colors.coral! } }),
  ];

  return defineSlide({
    id: "file-manager",
    transition: { effect: "fade" },
    background: theme.colors.teal,
    notes: [
      "File manager window with a tree panel and a two-column icon grid.",
      "Click to reveal the properties popover for PIXEL_DESK.PPTX.",
    ].join("\n"),
    children: [
      ...taskbar({ id: "files", open: "MY DECKS" }),
      pageMark({ id: "files-page", index: "08", color: theme.colors.white! }),
      ...win.nodes,
      rect({ id: "files-address", frame: [client.x + 12, client.y + 12, client.width - 24, 36], style: { fill: theme.colors.paperShade, stroke: "none" } }),
      text({ id: "files-address-text", frame: [client.x + 26, client.y + 19, 520, 24], text: "C:\\FASLIDE\\GALLERY", textStyle: theme.textStyles.uiSmall }),
      text({ id: "files-address-count", frame: [client.x + client.width - 144, client.y + 19, 118, 24], text: "6 OBJECTS", textStyle: { base: theme.textStyles.uiSmall, color: theme.colors.greyDark! }, textAlign: "right" }),
      ...treeNodes,
      ...gridNodes,
      rect({ id: "files-status", frame: [client.x, client.y + client.height - 32, client.width, 32], style: { fill: theme.colors.paperShade, stroke: "none" } }),
      text({ id: "files-status-text", frame: [client.x + 14, client.y + client.height - 25, 500, 24], text: "6 objects · 3.1 MB · 0 images", textStyle: theme.textStyles.uiSmall }),
      logicalGroup({
        id: "files-popover",
        frame: [712, 236, 200, 164],
        animation: { effect: "fade", start: "onClick", duration: 240 },
        children: properties,
      }),
      cursorGroup("files-cursor", 448, 312),
    ],
  });
}
