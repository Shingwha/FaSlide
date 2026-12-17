#!/usr/bin/env node
// Generate FaSlide's compact preset-shape metadata from open-pptd and ECMA-376.
// Usage: node scripts/gen-preset-shapes.mjs <open-pptd preset-geometry.data.js> <presetShapeDefinitions.xml> <out.ts>
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [dataPath, xmlPath, outPath] = process.argv.slice(2);
if (!dataPath || !xmlPath || !outPath) {
  console.error("Usage: node scripts/gen-preset-shapes.mjs <preset-geometry.data.js> <presetShapeDefinitions.xml> <out.ts>");
  process.exit(1);
}

const { PRESET_SHAPES } = await import(pathToFileURL(resolve(dataPath)).href);
const xml = readFileSync(xmlPath, "utf8");
const CONNECTORS = new Set([
  "line", "straightConnector1",
  "bentConnector2", "bentConnector3", "bentConnector4", "bentConnector5",
  "curvedConnector2", "curvedConnector3", "curvedConnector4", "curvedConnector5",
]);

function baseGuides(w, h) {
  const g = { l: 0, t: 0, r: w, b: h, w, h, hc: w / 2, vc: h / 2 };
  for (const n of [2, 3, 4, 5, 6, 8, 10, 12, 32]) {
    g[`wd${n}`] = w / n;
    g[`hd${n}`] = h / n;
  }
  g.ls = Math.max(w, h);
  g.ss = Math.min(w, h);
  for (const n of [2, 4, 6, 8, 16, 32]) g[`ssd${n}`] = g.ss / n;
  g.cd2 = 10800000;
  g.cd4 = 5400000;
  g.cd8 = 2700000;
  g._3cd4 = 16200000;
  g._3cd8 = 8100000;
  g._5cd8 = 13500000;
  g._7cd8 = 18900000;
  return g;
}

function ref(g, name) {
  const value = g[name];
  if (typeof value === "number") return value;
  const angle = /^(\d+)cd(\d+)$/.exec(name);
  if (angle) return (Number(angle[1]) * 21600000) / Number(angle[2]);
  const numeric = Number(name);
  return Number.isFinite(numeric) ? numeric : 0;
}

function rad(angle60000) {
  return (angle60000 / 60000) * (Math.PI / 180);
}

function evalFormula(op, args, g) {
  const x = ref(g, args[0]);
  const y = args[1] == null ? 0 : ref(g, args[1]);
  const z = args[2] == null ? 0 : ref(g, args[2]);
  switch (op) {
    case "val": return x;
    case "*/": return (x * y) / z;
    case "+-": return x + y - z;
    case "+/": return (x + y) / z;
    case "?:": return x > 0 ? y : z;
    case "abs": return Math.abs(x);
    case "at2":
    case "atan2": return Math.atan2(y, x) * (180 / Math.PI) * 60000;
    case "cat2": return x * Math.cos(Math.atan2(z, y));
    case "cos": return x * Math.cos(rad(y));
    case "max": return Math.max(x, y);
    case "min": return Math.min(x, y);
    case "mod": return Math.sqrt(x * x + y * y + z * z);
    case "pin": return y < x ? x : y > z ? z : y;
    case "sat2": return x * Math.sin(Math.atan2(z, y));
    case "sin": return x * Math.sin(rad(y));
    case "sqrt": return Math.sqrt(x);
    case "tan": return x * Math.tan(rad(y));
    default: throw new Error(`Unsupported preset guide formula: ${op}`);
  }
}

function shapeBlock(name) {
  const match = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml);
  return match?.[1] ?? "";
}

function textRectFor(name, def) {
  const block = shapeBlock(name);
  const rect = /<rect\b([^>]*)\/>/.exec(block);
  if (!rect) {
    return {
      formula: { left: "l", top: "t", right: "r", bottom: "b" },
      value: { left: 0, top: 0, right: 100000, bottom: 100000 },
    };
  }
  const attrs = Object.fromEntries([...rect[1].matchAll(/(\w+)="([^"]+)"/g)].map((m) => [m[1], m[2]]));
  const g = baseGuides(100000, 100000);
  def.adjNames.forEach((adjName, index) => {
    g[adjName] = def.adjDefault[index] ?? 0;
  });
  for (const [guideName, op, args] of def.guides) g[guideName] = evalFormula(op, args, g);
  const value = (key) => {
    const result = ref(g, attrs[key]);
    if (!Number.isFinite(result)) throw new Error(`Invalid textRect.${key} for ${name}: ${attrs[key]}`);
    return Math.round(result);
  };
  return {
    formula: { left: attrs.l, top: attrs.t, right: attrs.r, bottom: attrs.b },
    value: { left: value("l"), top: value("t"), right: value("r"), bottom: value("b") },
  };
}

const entries = Object.entries(PRESET_SHAPES)
  .filter(([name]) => !CONNECTORS.has(name))
  .map(([name, def]) => ({
    name,
    label: def.label,
    category: def.category,
    adjustmentNames: def.adjNames,
    adjustmentDefaults: Object.fromEntries(def.adjNames.map((adjName, index) => [adjName, def.adjDefault[index] ?? 0])),
    guides: def.guides,
    textRectFormula: textRectFor(name, def).formula,
    textRect: textRectFor(name, def).value,
  }));

if (entries.length !== 177) throw new Error(`Expected 177 non-connector presets, got ${entries.length}`);

const names = entries.map((entry) => JSON.stringify(entry.name)).join(",\n  ");
const adjustmentKeys = entries.map((entry) => {
  const keys = entry.adjustmentNames.length ? entry.adjustmentNames.map((key) => JSON.stringify(key)).join(" | ") : "never";
  return `  ${entry.name}: ${keys};`;
}).join("\n");
const rows = entries.map((entry) => {
  const r = entry.textRect;
  return `  ${entry.name}: {\n` +
    `    label: ${JSON.stringify(entry.label)}, category: ${JSON.stringify(entry.category)},\n` +
    `    adjustmentNames: ${JSON.stringify(entry.adjustmentNames)},\n` +
    `    adjustmentDefaults: ${JSON.stringify(entry.adjustmentDefaults)},\n` +
    `    guides: ${JSON.stringify(entry.guides)},\n` +
    `    textRectFormula: ${JSON.stringify(entry.textRectFormula)},\n` +
    `    textRect: { left: ${r.left}, top: ${r.top}, right: ${r.right}, bottom: ${r.bottom} },\n` +
    `  },`;
}).join("\n");

const output = `/* Generated by scripts/gen-preset-shapes.mjs. Do not edit by hand. */\n` +
`export const PRESET_SHAPE_NAMES = [\n  ${names},\n] as const;\n\n` +
`export type PresetShapeName = typeof PRESET_SHAPE_NAMES[number];\n\n` +
`export type PresetGuideFormula = readonly [name: string, op: string, args: readonly (string | number)[]];\n\n` +
`export interface PresetShapeDef {\n` +
`  readonly label: string;\n` +
`  readonly category: string;\n` +
`  readonly adjustmentNames: readonly string[];\n` +
`  readonly adjustmentDefaults: Readonly<Record<string, number>>;\n` +
`  readonly guides: readonly PresetGuideFormula[];\n` +
`  readonly textRectFormula: { readonly left: string; readonly top: string; readonly right: string; readonly bottom: string };\n` +
`  readonly textRect: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };\n` +
`}\n\n` +
`export type PresetAdjustmentNames = {\n${adjustmentKeys}\n};\n\n` +
`export type PresetAdjustmentName<N extends PresetShapeName> = PresetAdjustmentNames[N];\n\n` +
`export const PRESET_SHAPES: Record<PresetShapeName, PresetShapeDef> = {\n${rows}\n};\n\n` +
`export function isPresetShapeName(value: string): value is PresetShapeName {\n` +
`  return Object.prototype.hasOwnProperty.call(PRESET_SHAPES, value);\n` +
`}\n`;

writeFileSync(outPath, output);
console.log(`Generated ${entries.length} preset shapes -> ${outPath}`);
