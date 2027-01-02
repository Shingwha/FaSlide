import { path, text, type AuthorChild, type ColorValue } from "@faslide/sdk";
import { box, dot, iPath, iLine } from "../lib/draw";
import { renderIcon, type IconName } from "../lib/icons";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

interface Mini {
  label: string;
  build: (id: string, x: number, y: number) => AuthorChild[];
}

function iconMini(name: IconName, accent: ColorValue, accent2: ColorValue): Mini {
  return {
    label: name.toUpperCase(),
    build: (id, x, y) => renderIcon(name, {
      id: `${id}-${name}`,
      x: x + 14,
      y: y + 14,
      size: 44,
      line: theme.colors.ink!,
      fill: theme.colors.tint!,
      accent,
      accent2,
    }),
  };
}

function recordMini(): Mini {
  return {
    label: "RECORD",
    build: (id, x, y) => [
      dot(`${id}-disc`, x + 36, y + 36, 22, 22, theme.colors.ink!),
      dot(`${id}-groove-a`, x + 36, y + 36, 16, 16, "none", { stroke: "#334766", width: 1.5 }),
      dot(`${id}-groove-b`, x + 36, y + 36, 11, 11, "none", { stroke: "#334766", width: 1.5 }),
      dot(`${id}-label`, x + 36, y + 36, 6.5, 6.5, theme.colors.coral!),
      dot(`${id}-hole`, x + 36, y + 36, 2, 2, theme.colors.surface!),
    ],
  };
}

function toggleMini(): Mini {
  return {
    label: "TOGGLE",
    build: (id, x, y) => [
      box(`${id}-track`, x + 10, y + 22, 52, 28, { fill: theme.colors.blue!, radius: 14 }),
      dot(`${id}-knob`, x + 48, y + 36, 10, 10, theme.colors.surface!),
    ],
  };
}

function batteryMini(): Mini {
  return {
    label: "BATTERY",
    build: (id, x, y) => [
      box(`${id}-shell`, x + 8, y + 15, 46, 26, { fill: theme.colors.surface!, stroke: theme.colors.ink!, width: 3, radius: 8 }),
      box(`${id}-fill`, x + 14, y + 21, 26, 14, { fill: theme.colors.mint!, radius: 4 }),
      box(`${id}-cap`, x + 56, y + 23, 5, 10, { fill: theme.colors.ink!, radius: 2 }),
    ],
  };
}

function linkMini(): Mini {
  return {
    label: "LINK",
    build: (id, x, y) => [
      box(`${id}-a`, x + 8, y + 24, 34, 22, { stroke: theme.colors.blue!, width: 4, radius: 11 }),
      box(`${id}-b`, x + 30, y + 16, 34, 22, { stroke: theme.colors.coral!, width: 4, radius: 11 }),
    ],
  };
}

function warningMini(): Mini {
  return {
    label: "WARNING",
    build: (id, x, y) => [
      iPath(`${id}-tri`, x + 10, y + 10, 52, [
        { type: "M", x: 24, y: 5 },
        { type: "L", x: 45, y: 41 },
        { type: "L", x: 3, y: 41 },
        { type: "Z" },
      ], { fill: theme.colors.amber!, stroke: theme.colors.ink!, width: 4 }),
      iLine(`${id}-bar`, x + 10, y + 10, 52, 24, 18, 24, 30, { stroke: theme.colors.ink!, width: 4 }),
      dot(`${id}-dot`, x + 36, y + 46, 2.4, 2.4, theme.colors.ink!),
    ],
  };
}

function flagMini(): Mini {
  return {
    label: "FLAG",
    build: (id, x, y) => [
      iLine(`${id}-pole`, x + 14, y + 14, 44, 10, 4, 10, 42, { stroke: theme.colors.ink!, width: 4 }),
      path({
        id: `${id}-flag`,
        frame: [x + 24, y + 18, 34, 24],
        viewBox: { width: 34, height: 24 },
        commands: [
          { type: "M", x: 0, y: 0 },
          { type: "L", x: 34, y: 12 },
          { type: "L", x: 0, y: 24 },
          { type: "Z" },
        ],
        style: { fill: theme.colors.coral!, stroke: { color: theme.colors.ink!, width: 3 } },
      }),
    ],
  };
}

interface CardSpec {
  id: string;
  label: string;
  cjk: string;
  accent: ColorValue;
  accentKey: "blue" | "coral" | "amber" | "mint";
  primitive: (x: number, y: number) => AuthorChild;
  primitiveCaption: string;
  minis: readonly Mini[];
  caption: string;
}

const cards: readonly CardSpec[] = [
  {
    id: "circle",
    label: "CIRCLE",
    cjk: "圆",
    accent: theme.colors.blue!,
    accentKey: "blue",
    primitive: (x, y) => dot("primitive-circle", x + 101, y + 186, 62, 62, theme.colors.blue!),
    primitiveCaption: "r = 62",
    minis: [iconMini("clock", theme.colors.blue!, theme.colors.amber!), recordMini(), iconMini("sun", theme.colors.amber!, theme.colors.coral!)],
    caption: "circle → clock · record · sun",
  },
  {
    id: "square",
    label: "ROUNDED SQUARE",
    cjk: "圆角方",
    accent: theme.colors.coral!,
    accentKey: "coral",
    primitive: (x, y) => box("primitive-square", x + 41, y + 126, 120, 120, { fill: theme.colors.coral!, radius: 32 }),
    primitiveCaption: "120 × 120 · r 32",
    minis: [iconMini("camera", theme.colors.blue!, theme.colors.coral!), iconMini("calendar", theme.colors.blue!, theme.colors.coral!), iconMini("gift", theme.colors.coral!, theme.colors.amber!)],
    caption: "square → camera · calendar · gift",
  },
  {
    id: "pill",
    label: "PILL",
    cjk: "胶囊",
    accent: theme.colors.amber!,
    accentKey: "amber",
    primitive: (x, y) => box("primitive-pill", x + 26, y + 150, 150, 72, { fill: theme.colors.amber!, radius: 36 }),
    primitiveCaption: "150 × 72 · r 36",
    minis: [toggleMini(), batteryMini(), linkMini()],
    caption: "pill → toggle · battery · link",
  },
  {
    id: "triangle",
    label: "TRIANGLE",
    cjk: "三角",
    accent: theme.colors.mint!,
    accentKey: "mint",
    primitive: (x, y) => iPath("primitive-triangle", x + 31, y + 116, 140, [
      { type: "M", x: 24, y: 6 },
      { type: "L", x: 44, y: 40 },
      { type: "L", x: 4, y: 40 },
      { type: "Z" },
    ], { fill: theme.colors.mint!, stroke: theme.colors.mint!, width: 8 }),
    primitiveCaption: "140 × 122",
    minis: [iconMini("play", theme.colors.blue!, theme.colors.surface!), flagMini(), warningMini()],
    caption: "triangle → play · flag · warning",
  },
];

export function primitivesSlide() {
  const nodes: AuthorChild[] = [];
  cards.forEach((card, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = 64 + column * 486;
    const y = 218 + row * 390;
    nodes.push(box(`prim-card-${card.id}`, x, y, 466, 370, { fill: theme.colors.surface, stroke: theme.colors.line, width: 1.5, radius: 32 }));
    nodes.push(text({ id: `prim-label-${card.id}`, frame: [x + 32, y + 28, 300, 18], text: card.label, textStyle: { base: theme.textStyles.labelStrong, color: card.accent } }));
    nodes.push(text({ id: `prim-index-${card.id}`, frame: [x + 402, y + 28, 32, 22], text: `0${index + 1}`, textStyle: { base: theme.textStyles.label, fontSize: 14 }, textAlign: "right" }));
    nodes.push(text({ id: `prim-cjk-${card.id}`, frame: [x + 32, y + 50, 200, 32], text: card.cjk, textStyle: { base: theme.textStyles.cjkTitle, fontSize: 22, fontWeight: "bold" } }));
    nodes.push(card.primitive(x, y));
    nodes.push(text({ id: `prim-caption-${card.id}`, frame: [x + 26, y + 288, 150, 18], text: card.primitiveCaption, textStyle: { base: theme.textStyles.label, fontSize: 10, letterSpacing: 1.2 }, textAlign: "center" }));
    card.minis.forEach((mini, miniIndex) => {
      const tx = x + 180 + miniIndex * 82;
      const ty = y + 150;
      nodes.push(box(`prim-tile-${card.id}-${miniIndex}`, tx, ty, 72, 72, { fill: theme.colors.tint, radius: 20 }));
      nodes.push(...mini.build(`prim-mini-${card.id}-${miniIndex}`, tx, ty));
      nodes.push(text({ id: `prim-mini-label-${card.id}-${miniIndex}`, frame: [tx - 4, ty + 78, 80, 18], text: mini.label, textStyle: { base: theme.textStyles.label, fontSize: 9, letterSpacing: 1.2 }, textAlign: "center" }));
    });
    nodes.push(text({ id: `prim-foot-${card.id}`, frame: [x + 32, y + 326, 402, 22], text: card.caption, textStyle: { base: theme.textStyles.small, color: theme.colors.muted } }));
  });

  return shotSlide({
    id: "primitives",
    index: "04",
    kicker: "03 / SHAPE LANGUAGE",
    title: "Four shapes, many things",
    subtitle: "圆、圆角方、胶囊与三角，是整套图形的四个基本音。",
    notes: "Shape language page: each primitive card shows the base shape and three objects derived from it using the same icon language.",
    children: nodes,
  });
}
