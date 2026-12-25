import type { AuthorChild, ColorValue } from "@faslide/sdk";
import { iEll, iLine, iPath, iRound, starCommands } from "./draw";

export interface IconOpts {
  id: string;
  x: number;
  y: number;
  size: number;
  line: ColorValue;
  fill: ColorValue;
  accent: ColorValue;
  accent2: ColorValue;
}

type Builder = (o: IconOpts) => AuthorChild[];

const sun: Builder = (o) => {
  const nodes: AuthorChild[] = [];
  for (let index = 0; index < 8; index++) {
    const angle = (index / 8) * Math.PI * 2;
    nodes.push(iLine(`${o.id}-ray-${index}`, o.x, o.y, o.size, 24 + Math.cos(angle) * 13, 24 + Math.sin(angle) * 13, 24 + Math.cos(angle) * 18.5, 24 + Math.sin(angle) * 18.5, { stroke: o.line, width: 4 }));
  }
  nodes.push(iEll(`${o.id}-disc`, o.x, o.y, o.size, 24, 24, 8, 8, { fill: o.accent, stroke: o.line, width: 4 }));
  return nodes;
};

const cloud: Builder = (o) => [
  iEll(`${o.id}-sun`, o.x, o.y, o.size, 35, 14, 5, 5, { fill: o.accent2, stroke: o.line, width: 3 }),
  iPath(`${o.id}-body`, o.x, o.y, o.size, [
    { type: "M", x: 13, y: 38 },
    { type: "C", c1x: 7.8, c1y: 38, c2x: 4, c2y: 33.9, x: 4, y: 28.8 },
    { type: "C", c1x: 4, c1y: 24.3, c2x: 7.1, c2y: 20.6, x: 11.4, y: 19.8 },
    { type: "C", c1x: 13.2, c1y: 14.2, c2x: 18.3, c2y: 10.2, x: 24.2, y: 10.2 },
    { type: "C", c1x: 30.8, c1y: 10.2, c2x: 36.1, c2y: 14.8, x: 37.3, y: 20.9 },
    { type: "C", c1x: 41.6, c1y: 21.8, c2x: 44.5, c2y: 25.5, x: 44.5, y: 29.8 },
    { type: "C", c1x: 44.5, c1y: 34.4, c2x: 40.9, c2y: 38, x: 36.2, y: 38 },
    { type: "Z" },
  ], { fill: o.fill, stroke: o.line, width: 4 }),
];

const moon: Builder = (o) => [
  iEll(`${o.id}-crescent`, o.x, o.y, o.size, 24, 24, 14, 14, { fill: o.accent, stroke: o.line, width: 4 }),
  iEll(`${o.id}-cut`, o.x, o.y, o.size, 32, 19.5, 13.5, 13.5, { fill: o.fill }),
  iPath(`${o.id}-star`, o.x, o.y, o.size, [
    { type: "M", x: 37, y: 7 },
    { type: "L", x: 38.6, y: 11.4 },
    { type: "L", x: 43, y: 13 },
    { type: "L", x: 38.6, y: 14.6 },
    { type: "L", x: 37, y: 19 },
    { type: "L", x: 35.4, y: 14.6 },
    { type: "L", x: 31, y: 13 },
    { type: "L", x: 35.4, y: 11.4 },
    { type: "Z" },
  ], { fill: o.accent2 }),
];

const camera: Builder = (o) => [
  iRound(`${o.id}-bump`, o.x, o.y, o.size, 16, 8, 14, 9, 4, { fill: o.accent, stroke: o.line, width: 4 }),
  iRound(`${o.id}-body`, o.x, o.y, o.size, 5, 14, 38, 26, 7, { fill: o.fill, stroke: o.line, width: 4 }),
  iEll(`${o.id}-lens`, o.x, o.y, o.size, 24, 27, 8, 8, { fill: o.fill, stroke: o.line, width: 4 }),
  iEll(`${o.id}-lens-core`, o.x, o.y, o.size, 24, 27, 3.4, 3.4, { fill: o.accent2 }),
  iEll(`${o.id}-flash`, o.x, o.y, o.size, 36, 20, 2.2, 2.2, { fill: o.accent }),
];

const music: Builder = (o) => [
  iEll(`${o.id}-head-a`, o.x, o.y, o.size, 15, 35, 6, 5, { fill: o.accent, stroke: o.line, width: 4 }),
  iEll(`${o.id}-head-b`, o.x, o.y, o.size, 35, 31, 6, 5, { fill: o.accent, stroke: o.line, width: 4 }),
  iLine(`${o.id}-stem-a`, o.x, o.y, o.size, 20, 34, 20, 12, { stroke: o.line, width: 4 }),
  iLine(`${o.id}-stem-b`, o.x, o.y, o.size, 40, 30, 40, 8, { stroke: o.line, width: 4 }),
  iPath(`${o.id}-beam`, o.x, o.y, o.size, [
    { type: "M", x: 20, y: 12 },
    { type: "L", x: 40, y: 8 },
    { type: "L", x: 40, y: 15 },
    { type: "L", x: 20, y: 19 },
    { type: "Z" },
  ], { fill: o.accent, stroke: o.line, width: 3 }),
];

const coffee: Builder = (o) => [
  iPath(`${o.id}-steam-a`, o.x, o.y, o.size, [
    { type: "M", x: 17, y: 10 },
    { type: "C", c1x: 15, c1y: 8, c2x: 19, c2y: 6.5, x: 17, y: 4.5 },
  ], { stroke: o.accent2, width: 3 }),
  iPath(`${o.id}-steam-b`, o.x, o.y, o.size, [
    { type: "M", x: 25, y: 10 },
    { type: "C", c1x: 23, c1y: 8, c2x: 27, c2y: 6.5, x: 25, y: 4.5 },
  ], { stroke: o.accent2, width: 3 }),
  iPath(`${o.id}-cup`, o.x, o.y, o.size, [
    { type: "M", x: 9, y: 15 },
    { type: "L", x: 33, y: 15 },
    { type: "L", x: 33, y: 29 },
    { type: "C", c1x: 33, c1y: 35.5, c2x: 28, c2y: 40, x: 21, y: 40 },
    { type: "C", c1x: 14, c1y: 40, c2x: 9, c2y: 35.5, x: 9, y: 29 },
    { type: "Z" },
  ], { fill: o.fill, stroke: o.line, width: 4 }),
  iPath(`${o.id}-handle`, o.x, o.y, o.size, [
    { type: "M", x: 33, y: 19 },
    { type: "C", c1x: 40, c1y: 19, c2x: 43, c2y: 22.5, x: 43, y: 26 },
    { type: "C", c1x: 43, c1y: 30, c2x: 40, c2y: 33, x: 33, y: 33 },
  ], { stroke: o.line, width: 4 }),
  iLine(`${o.id}-surface`, o.x, o.y, o.size, 12, 20, 30, 20, { stroke: o.accent, width: 4 }),
];

const rocket: Builder = (o) => [
  iPath(`${o.id}-fin-a`, o.x, o.y, o.size, [
    { type: "M", x: 14, y: 26 },
    { type: "L", x: 7, y: 33 },
    { type: "L", x: 7, y: 40 },
    { type: "L", x: 14, y: 36 },
    { type: "Z" },
  ], { fill: o.accent2, stroke: o.line, width: 3 }),
  iPath(`${o.id}-fin-b`, o.x, o.y, o.size, [
    { type: "M", x: 34, y: 26 },
    { type: "L", x: 41, y: 33 },
    { type: "L", x: 41, y: 40 },
    { type: "L", x: 34, y: 36 },
    { type: "Z" },
  ], { fill: o.accent2, stroke: o.line, width: 3 }),
  iPath(`${o.id}-flame`, o.x, o.y, o.size, [
    { type: "M", x: 19, y: 38 },
    { type: "C", c1x: 19, c1y: 43, c2x: 21.5, c2y: 45.5, x: 24, y: 47 },
    { type: "C", c1x: 26.5, c1y: 45.5, c2x: 29, c2y: 43, x: 29, y: 38 },
    { type: "Z" },
  ], { fill: o.accent }),
  iPath(`${o.id}-body`, o.x, o.y, o.size, [
    { type: "M", x: 24, y: 4 },
    { type: "C", c1x: 31, c1y: 10, c2x: 34, c2y: 18, x: 34, y: 26 },
    { type: "L", x: 34, y: 34 },
    { type: "L", x: 14, y: 34 },
    { type: "L", x: 14, y: 26 },
    { type: "C", c1x: 14, c1y: 18, c2x: 17, c2y: 10, x: 24, y: 4 },
    { type: "Z" },
  ], { fill: o.fill, stroke: o.line, width: 4 }),
  iEll(`${o.id}-window`, o.x, o.y, o.size, 24, 19, 5.5, 5.5, { fill: o.accent, stroke: o.line, width: 3 }),
];

const plant: Builder = (o) => [
  iPath(`${o.id}-leaf-a`, o.x, o.y, o.size, [
    { type: "M", x: 24, y: 18 },
    { type: "C", c1x: 18, c1y: 18, c2x: 13, c2y: 15.5, x: 10, y: 10 },
    { type: "C", c1x: 16, c1y: 9, c2x: 21.5, c2y: 12, x: 24, y: 18 },
    { type: "Z" },
  ], { fill: o.accent2, stroke: o.line, width: 3 }),
  iPath(`${o.id}-leaf-b`, o.x, o.y, o.size, [
    { type: "M", x: 24, y: 15 },
    { type: "C", c1x: 29, c1y: 15, c2x: 34, c2y: 12.5, x: 37, y: 7 },
    { type: "C", c1x: 31, c1y: 6, c2x: 26, c2y: 9, x: 24, y: 15 },
    { type: "Z" },
  ], { fill: o.accent2, stroke: o.line, width: 3 }),
  iPath(`${o.id}-leaf-c`, o.x, o.y, o.size, [
    { type: "M", x: 24, y: 12 },
    { type: "C", c1x: 21.5, c1y: 8, c2x: 21.5, c2y: 4.5, x: 24, y: 2 },
    { type: "C", c1x: 26.5, c1y: 4.5, c2x: 26.5, c2y: 8, x: 24, y: 12 },
    { type: "Z" },
  ], { fill: o.accent2, stroke: o.line, width: 3 }),
  iLine(`${o.id}-stem`, o.x, o.y, o.size, 24, 23, 24, 12, { stroke: o.line, width: 4 }),
  iPath(`${o.id}-pot`, o.x, o.y, o.size, [
    { type: "M", x: 13, y: 28 },
    { type: "L", x: 35, y: 28 },
    { type: "L", x: 32, y: 43 },
    { type: "L", x: 16, y: 43 },
    { type: "Z" },
  ], { fill: o.accent, stroke: o.line, width: 4 }),
  iRound(`${o.id}-rim`, o.x, o.y, o.size, 10, 23, 28, 7, 3.5, { fill: o.fill, stroke: o.line, width: 4 }),
];

const laptop: Builder = (o) => [
  iRound(`${o.id}-screen`, o.x, o.y, o.size, 9, 9, 30, 21, 3, { fill: o.fill, stroke: o.line, width: 4 }),
  iRound(`${o.id}-base`, o.x, o.y, o.size, 4, 33, 40, 7, 3.5, { fill: o.accent, stroke: o.line, width: 4 }),
  iEll(`${o.id}-dot`, o.x, o.y, o.size, 16, 19, 3, 3, { fill: o.accent2 }),
  iLine(`${o.id}-line-a`, o.x, o.y, o.size, 22, 16, 32, 16, { stroke: o.line, width: 3 }),
  iLine(`${o.id}-line-b`, o.x, o.y, o.size, 22, 21, 28, 21, { stroke: o.line, width: 3 }),
];

const phone: Builder = (o) => [
  iRound(`${o.id}-body`, o.x, o.y, o.size, 14, 4, 20, 40, 6, { fill: o.fill, stroke: o.line, width: 4 }),
  iLine(`${o.id}-speaker`, o.x, o.y, o.size, 21, 10, 27, 10, { stroke: o.line, width: 3 }),
  iEll(`${o.id}-dot`, o.x, o.y, o.size, 24, 26, 4, 4, { fill: o.accent }),
  iLine(`${o.id}-bar`, o.x, o.y, o.size, 19, 35, 29, 35, { stroke: o.line, width: 3 }),
];

const headphones: Builder = (o) => [
  iPath(`${o.id}-band`, o.x, o.y, o.size, [
    { type: "M", x: 8, y: 28 },
    { type: "C", c1x: 8, c1y: 16, c2x: 15, c2y: 8, x: 24, y: 8 },
    { type: "C", c1x: 33, c1y: 8, c2x: 40, c2y: 16, x: 40, y: 28 },
  ], { stroke: o.line, width: 4 }),
  iRound(`${o.id}-cup-a`, o.x, o.y, o.size, 5, 26, 9, 14, 4.5, { fill: o.accent, stroke: o.line, width: 4 }),
  iRound(`${o.id}-cup-b`, o.x, o.y, o.size, 34, 26, 9, 14, 4.5, { fill: o.accent, stroke: o.line, width: 4 }),
];

const heart: Builder = (o) => [
  iPath(`${o.id}-shape`, o.x, o.y, o.size, [
    { type: "M", x: 24, y: 41 },
    { type: "C", c1x: 24, c1y: 41, c2x: 6, c2y: 30, x: 6, y: 18.5 },
    { type: "C", c1x: 6, c1y: 12.5, c2x: 10.5, c2y: 8, x: 16, y: 8 },
    { type: "C", c1x: 19.5, c1y: 8, c2x: 22.5, c2y: 10, x: 24, y: 13 },
    { type: "C", c1x: 25.5, c1y: 10, c2x: 28.5, c2y: 8, x: 32, y: 8 },
    { type: "C", c1x: 37.5, c1y: 8, c2x: 42, c2y: 12.5, x: 42, y: 18.5 },
    { type: "C", c1x: 42, c1y: 30, c2x: 24, c2y: 41, x: 24, y: 41 },
    { type: "Z" },
  ], { fill: o.accent, stroke: o.line, width: 4 }),
];

const star: Builder = (o) => [
  iPath(`${o.id}-shape`, o.x, o.y, o.size, starCommands(24, 25, 18, 8, 5), { fill: o.accent, stroke: o.line, width: 4 }),
];

const bookmark: Builder = (o) => [
  iPath(`${o.id}-shape`, o.x, o.y, o.size, [
    { type: "M", x: 12, y: 6 },
    { type: "L", x: 36, y: 6 },
    { type: "L", x: 36, y: 42 },
    { type: "L", x: 24, y: 34 },
    { type: "L", x: 12, y: 42 },
    { type: "Z" },
  ], { fill: o.accent, stroke: o.line, width: 4 }),
];

const bell: Builder = (o) => [
  iEll(`${o.id}-knob`, o.x, o.y, o.size, 24, 7, 2.4, 2.4, { fill: o.accent2 }),
  iPath(`${o.id}-body`, o.x, o.y, o.size, [
    { type: "M", x: 10, y: 34 },
    { type: "C", c1x: 13, c1y: 30, c2x: 13, c2y: 26, x: 13, y: 22 },
    { type: "C", c1x: 13, c1y: 15.5, c2x: 17.5, c2y: 10, x: 24, y: 10 },
    { type: "C", c1x: 30.5, c1y: 10, c2x: 35, c2y: 15.5, x: 35, y: 22 },
    { type: "C", c1x: 35, c1y: 26, c2x: 35, c2y: 30, x: 38, y: 34 },
    { type: "Z" },
  ], { fill: o.fill, stroke: o.line, width: 4 }),
  iEll(`${o.id}-clapper`, o.x, o.y, o.size, 24, 38, 3.4, 3.4, { fill: o.accent, stroke: o.line, width: 3 }),
];

const calendar: Builder = (o) => {
  const nodes: AuthorChild[] = [
    iRound(`${o.id}-body`, o.x, o.y, o.size, 6, 10, 36, 32, 6, { fill: o.fill, stroke: o.line, width: 4 }),
    iLine(`${o.id}-header`, o.x, o.y, o.size, 6, 20, 42, 20, { stroke: o.line, width: 4 }),
    iLine(`${o.id}-ring-a`, o.x, o.y, o.size, 16, 6, 16, 13, { stroke: o.line, width: 4 }),
    iLine(`${o.id}-ring-b`, o.x, o.y, o.size, 32, 6, 32, 13, { stroke: o.line, width: 4 }),
  ];
  const dots: readonly (readonly [number, number])[] = [[16, 28], [24, 28], [32, 28], [16, 35], [24, 35]];
  dots.forEach(([cx, cy], index) => nodes.push(iEll(`${o.id}-dot-${index}`, o.x, o.y, o.size, cx, cy, 2.3, 2.3, { fill: o.line })));
  nodes.push(iEll(`${o.id}-today`, o.x, o.y, o.size, 32, 35, 3, 3, { fill: o.accent2 }));
  return nodes;
};

const chat: Builder = (o) => [
  iPath(`${o.id}-body`, o.x, o.y, o.size, [
    { type: "M", x: 14, y: 8 },
    { type: "L", x: 34, y: 8 },
    { type: "C", c1x: 39, c1y: 8, c2x: 43, c2y: 12, x: 43, y: 17 },
    { type: "L", x: 43, y: 23 },
    { type: "C", c1x: 43, c1y: 28, c2x: 39, c2y: 32, x: 34, y: 32 },
    { type: "L", x: 24, y: 32 },
    { type: "L", x: 14, y: 41 },
    { type: "L", x: 14, y: 32 },
    { type: "C", c1x: 9, c1y: 31, c2x: 5, c2y: 27, x: 5, y: 22 },
    { type: "L", x: 5, y: 17 },
    { type: "C", c1x: 5, c1y: 12, c2x: 9, c2y: 8, x: 14, y: 8 },
    { type: "Z" },
  ], { fill: o.fill, stroke: o.line, width: 4 }),
  iEll(`${o.id}-dot-a`, o.x, o.y, o.size, 17, 20, 2.5, 2.5, { fill: o.accent }),
  iEll(`${o.id}-dot-b`, o.x, o.y, o.size, 24, 20, 2.5, 2.5, { fill: o.accent }),
  iEll(`${o.id}-dot-c`, o.x, o.y, o.size, 31, 20, 2.5, 2.5, { fill: o.accent }),
];

const pin: Builder = (o) => [
  iPath(`${o.id}-body`, o.x, o.y, o.size, [
    { type: "M", x: 24, y: 44 },
    { type: "C", c1x: 24, c1y: 44, c2x: 38, c2y: 29, x: 38, y: 18 },
    { type: "C", c1x: 38, c1y: 10.5, c2x: 31.7, c2y: 5, x: 24, y: 5 },
    { type: "C", c1x: 16.3, c1y: 5, c2x: 10, c2y: 10.5, x: 10, y: 18 },
    { type: "C", c1x: 10, c1y: 29, c2x: 24, c2y: 44, x: 24, y: 44 },
    { type: "Z" },
  ], { fill: o.fill, stroke: o.line, width: 4 }),
  iEll(`${o.id}-dot`, o.x, o.y, o.size, 24, 18, 6, 6, { fill: o.accent }),
];

const lock: Builder = (o) => [
  iPath(`${o.id}-shackle`, o.x, o.y, o.size, [
    { type: "M", x: 15, y: 21 },
    { type: "L", x: 15, y: 15 },
    { type: "C", c1x: 15, c1y: 10, c2x: 19, c2y: 6.5, x: 24, y: 6.5 },
    { type: "C", c1x: 29, c1y: 6.5, c2x: 33, c2y: 10, x: 33, y: 15 },
    { type: "L", x: 33, y: 21 },
  ], { stroke: o.line, width: 4 }),
  iRound(`${o.id}-body`, o.x, o.y, o.size, 8, 20, 32, 24, 7, { fill: o.accent, stroke: o.line, width: 4 }),
  iEll(`${o.id}-hole`, o.x, o.y, o.size, 24, 30, 3, 3, { fill: o.fill }),
  iRound(`${o.id}-slot`, o.x, o.y, o.size, 22.6, 31, 2.8, 6, 1.4, { fill: o.fill }),
];

const bulb: Builder = (o) => [
  iPath(`${o.id}-body`, o.x, o.y, o.size, [
    { type: "M", x: 24, y: 6 },
    { type: "C", c1x: 16.5, c1y: 6, c2x: 11, c2y: 11.5, x: 11, y: 19 },
    { type: "C", c1x: 11, c1y: 23.5, c2x: 13.5, c2y: 27, x: 17, y: 29.5 },
    { type: "L", x: 17, y: 33 },
    { type: "L", x: 31, y: 33 },
    { type: "L", x: 31, y: 29.5 },
    { type: "C", c1x: 34.5, c1y: 27, c2x: 37, c2y: 23.5, x: 37, y: 19 },
    { type: "C", c1x: 37, c1y: 11.5, c2x: 31.5, c2y: 6, x: 24, y: 6 },
    { type: "Z" },
  ], { fill: o.fill, stroke: o.line, width: 4 }),
  iEll(`${o.id}-glow`, o.x, o.y, o.size, 24, 19, 4, 4, { fill: o.accent }),
  iLine(`${o.id}-base-a`, o.x, o.y, o.size, 18, 37, 30, 37, { stroke: o.line, width: 4 }),
  iLine(`${o.id}-base-b`, o.x, o.y, o.size, 20, 42, 28, 42, { stroke: o.line, width: 4 }),
];

const gift: Builder = (o) => [
  iPath(`${o.id}-bow-a`, o.x, o.y, o.size, [
    { type: "M", x: 24, y: 13 },
    { type: "C", c1x: 21, c1y: 7, c2x: 13, c2y: 7, x: 13, y: 10.5 },
    { type: "C", c1x: 13, c1y: 13.5, c2x: 19, c2y: 14, x: 24, y: 13 },
    { type: "Z" },
  ], { fill: o.accent2, stroke: o.line, width: 3 }),
  iPath(`${o.id}-bow-b`, o.x, o.y, o.size, [
    { type: "M", x: 24, y: 13 },
    { type: "C", c1x: 27, c1y: 7, c2x: 35, c2y: 7, x: 35, y: 10.5 },
    { type: "C", c1x: 35, c1y: 13.5, c2x: 29, c2y: 14, x: 24, y: 13 },
    { type: "Z" },
  ], { fill: o.accent2, stroke: o.line, width: 3 }),
  iRound(`${o.id}-box`, o.x, o.y, o.size, 7, 20, 34, 22, 5, { fill: o.fill, stroke: o.line, width: 4 }),
  iRound(`${o.id}-lid`, o.x, o.y, o.size, 5, 13, 38, 9, 4, { fill: o.accent, stroke: o.line, width: 4 }),
  iLine(`${o.id}-ribbon`, o.x, o.y, o.size, 24, 13, 24, 42, { stroke: o.line, width: 4 }),
];

const clock: Builder = (o) => [
  iEll(`${o.id}-face`, o.x, o.y, o.size, 24, 24, 17, 17, { fill: o.fill, stroke: o.line, width: 4 }),
  iLine(`${o.id}-hand-a`, o.x, o.y, o.size, 24, 24, 24, 14, { stroke: o.line, width: 4 }),
  iLine(`${o.id}-hand-b`, o.x, o.y, o.size, 24, 24, 31, 28, { stroke: o.line, width: 4 }),
  iEll(`${o.id}-pin`, o.x, o.y, o.size, 24, 24, 2.4, 2.4, { fill: o.accent }),
];

const compass: Builder = (o) => [
  iEll(`${o.id}-ring`, o.x, o.y, o.size, 24, 24, 18, 18, { fill: o.fill, stroke: o.line, width: 4 }),
  iPath(`${o.id}-north`, o.x, o.y, o.size, [{ type: "M", x: 24, y: 10 }, { type: "L", x: 29, y: 24 }, { type: "L", x: 19, y: 24 }, { type: "Z" }], { fill: o.accent }),
  iPath(`${o.id}-south`, o.x, o.y, o.size, [{ type: "M", x: 24, y: 38 }, { type: "L", x: 29, y: 24 }, { type: "L", x: 19, y: 24 }, { type: "Z" }], { fill: o.accent2, opacity: 0.85 }),
  iEll(`${o.id}-pin`, o.x, o.y, o.size, 24, 24, 2, 2, { fill: o.fill }),
];

const search: Builder = (o) => [
  iEll(`${o.id}-glass`, o.x, o.y, o.size, 20, 20, 12, 12, { fill: o.fill, stroke: o.line, width: 4 }),
  iLine(`${o.id}-handle`, o.x, o.y, o.size, 29.5, 29.5, 41, 41, { stroke: o.line, width: 5 }),
];

const play: Builder = (o) => [
  iEll(`${o.id}-disc`, o.x, o.y, o.size, 24, 24, 18, 18, { fill: o.accent, stroke: o.line, width: 4 }),
  iPath(`${o.id}-tri`, o.x, o.y, o.size, [{ type: "M", x: 20, y: 15 }, { type: "L", x: 34, y: 24 }, { type: "L", x: 20, y: 33 }, { type: "Z" }], { fill: o.fill }),
];

const check: Builder = (o) => [
  iEll(`${o.id}-disc`, o.x, o.y, o.size, 24, 24, 18, 18, { fill: o.accent, stroke: o.line, width: 4 }),
  iPath(`${o.id}-tick`, o.x, o.y, o.size, [
    { type: "M", x: 15, y: 24 },
    { type: "L", x: 22, y: 31 },
    { type: "L", x: 34, y: 17 },
  ], { stroke: o.fill, width: 5 }),
];

const wifi: Builder = (o) => [
  iPath(`${o.id}-arc-a`, o.x, o.y, o.size, [
    { type: "M", x: 7, y: 20 },
    { type: "C", c1x: 13, c1y: 13, c2x: 35, c2y: 13, x: 41, y: 20 },
  ], { stroke: o.line, width: 4 }),
  iPath(`${o.id}-arc-b`, o.x, o.y, o.size, [
    { type: "M", x: 12, y: 26 },
    { type: "C", c1x: 17, c1y: 21, c2x: 31, c2y: 21, x: 36, y: 26 },
  ], { stroke: o.line, width: 4 }),
  iPath(`${o.id}-arc-c`, o.x, o.y, o.size, [
    { type: "M", x: 17, y: 32 },
    { type: "C", c1x: 21, c1y: 28, c2x: 27, c2y: 28, x: 31, y: 32 },
  ], { stroke: o.line, width: 4 }),
  iEll(`${o.id}-dot`, o.x, o.y, o.size, 24, 38, 3, 3, { fill: o.accent }),
];

const home: Builder = (o) => [
  iPath(`${o.id}-roof`, o.x, o.y, o.size, [
    { type: "M", x: 7, y: 23 },
    { type: "L", x: 24, y: 8 },
    { type: "L", x: 41, y: 23 },
  ], { stroke: o.line, width: 4 }),
  iPath(`${o.id}-walls`, o.x, o.y, o.size, [
    { type: "M", x: 12, y: 21 },
    { type: "L", x: 12, y: 39 },
    { type: "L", x: 36, y: 39 },
    { type: "L", x: 36, y: 21 },
  ], { stroke: o.line, width: 4 }),
  iRound(`${o.id}-door`, o.x, o.y, o.size, 20, 29, 8, 10, 2, { fill: o.accent }),
];

const chart: Builder = (o) => [
  iRound(`${o.id}-bar-a`, o.x, o.y, o.size, 9, 26, 7, 14, 2.5, { fill: o.accent }),
  iRound(`${o.id}-bar-b`, o.x, o.y, o.size, 20.5, 16, 7, 24, 2.5, { fill: o.accent2 }),
  iRound(`${o.id}-bar-c`, o.x, o.y, o.size, 32, 10, 7, 30, 2.5, { fill: o.accent }),
  iLine(`${o.id}-base`, o.x, o.y, o.size, 6, 42, 42, 42, { stroke: o.line, width: 4 }),
];

const wallet: Builder = (o) => [
  iRound(`${o.id}-body`, o.x, o.y, o.size, 6, 12, 36, 27, 6, { fill: o.fill, stroke: o.line, width: 4 }),
  iLine(`${o.id}-fold`, o.x, o.y, o.size, 6, 21, 42, 21, { stroke: o.line, width: 4 }),
  iRound(`${o.id}-slot`, o.x, o.y, o.size, 29, 27, 13, 8, 4, { fill: o.accent, stroke: o.line, width: 3 }),
];

const sliders: Builder = (o) => {
  const nodes: AuthorChild[] = [
    iLine(`${o.id}-line-a`, o.x, o.y, o.size, 8, 14, 40, 14, { stroke: o.line, width: 4 }),
    iLine(`${o.id}-line-b`, o.x, o.y, o.size, 8, 24, 40, 24, { stroke: o.line, width: 4 }),
    iLine(`${o.id}-line-c`, o.x, o.y, o.size, 8, 34, 40, 34, { stroke: o.line, width: 4 }),
  ];
  nodes.push(iEll(`${o.id}-knob-a`, o.x, o.y, o.size, 18, 14, 4.2, 4.2, { fill: o.accent, stroke: o.line, width: 3 }));
  nodes.push(iEll(`${o.id}-knob-b`, o.x, o.y, o.size, 30, 24, 4.2, 4.2, { fill: o.accent, stroke: o.line, width: 3 }));
  nodes.push(iEll(`${o.id}-knob-c`, o.x, o.y, o.size, 22, 34, 4.2, 4.2, { fill: o.accent, stroke: o.line, width: 3 }));
  return nodes;
};

const arrowUp: Builder = (o) => [
  iLine(`${o.id}-stem`, o.x, o.y, o.size, 24, 38, 24, 10, { stroke: o.line, width: 5 }),
  iPath(`${o.id}-head`, o.x, o.y, o.size, [
    { type: "M", x: 13, y: 21 },
    { type: "L", x: 24, y: 10 },
    { type: "L", x: 35, y: 21 },
  ], { stroke: o.line, width: 5 }),
];

const arrowDown: Builder = (o) => [
  iLine(`${o.id}-stem`, o.x, o.y, o.size, 24, 10, 24, 38, { stroke: o.line, width: 5 }),
  iPath(`${o.id}-head`, o.x, o.y, o.size, [
    { type: "M", x: 13, y: 27 },
    { type: "L", x: 24, y: 38 },
    { type: "L", x: 35, y: 27 },
  ], { stroke: o.line, width: 5 }),
];

const mail: Builder = (o) => [
  iRound(`${o.id}-body`, o.x, o.y, o.size, 5, 11, 38, 26, 7, { fill: o.fill, stroke: o.line, width: 4 }),
  iPath(`${o.id}-flap`, o.x, o.y, o.size, [
    { type: "M", x: 8, y: 15 },
    { type: "L", x: 24, y: 27 },
    { type: "L", x: 40, y: 15 },
  ], { stroke: o.line, width: 4 }),
];

const user: Builder = (o) => [
  iEll(`${o.id}-head`, o.x, o.y, o.size, 24, 16, 7, 7, { fill: o.fill, stroke: o.line, width: 4 }),
  iPath(`${o.id}-body`, o.x, o.y, o.size, [
    { type: "M", x: 9, y: 42 },
    { type: "C", c1x: 9, c1y: 33, c2x: 15, c2y: 29, x: 24, y: 29 },
    { type: "C", c1x: 33, c1y: 29, c2x: 39, c2y: 33, x: 39, y: 42 },
  ], { fill: o.fill, stroke: o.line, width: 4 }),
];

const card: Builder = (o) => [
  iRound(`${o.id}-body`, o.x, o.y, o.size, 5, 12, 38, 26, 6, { fill: o.fill, stroke: o.line, width: 4 }),
  iLine(`${o.id}-stripe`, o.x, o.y, o.size, 5, 20, 43, 20, { stroke: o.line, width: 4 }),
  iRound(`${o.id}-chip`, o.x, o.y, o.size, 10, 28, 11, 5, 2, { fill: o.accent }),
];

const target: Builder = (o) => [
  iEll(`${o.id}-outer`, o.x, o.y, o.size, 24, 24, 17, 17, { fill: o.fill, stroke: o.line, width: 4 }),
  iEll(`${o.id}-mid`, o.x, o.y, o.size, 24, 24, 10, 10, { fill: o.fill, stroke: o.line, width: 4 }),
  iEll(`${o.id}-core`, o.x, o.y, o.size, 24, 24, 3.5, 3.5, { fill: o.accent }),
];

const plus: Builder = (o) => [
  iLine(`${o.id}-v`, o.x, o.y, o.size, 24, 10, 24, 38, { stroke: o.line, width: 5 }),
  iLine(`${o.id}-h`, o.x, o.y, o.size, 10, 24, 38, 24, { stroke: o.line, width: 5 }),
];

export const ICONS = {
  sun, cloud, moon, camera, music, coffee, rocket, plant, laptop, phone,
  headphones, heart, star, bookmark, bell, calendar, chat, pin, lock, bulb,
  gift, clock, compass, search, play, check, wifi, home, chart, wallet,
  sliders, arrowUp, arrowDown, mail, user, card, target, plus,
} as const;

export type IconName = keyof typeof ICONS;

export function renderIcon(name: IconName, opts: IconOpts): AuthorChild[] {
  return ICONS[name](opts);
}
