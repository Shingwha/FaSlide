import { line, rect, text, type AuthorChild, type ColorValue } from "@faslide/sdk";
import { genera, type Band } from "../data/genera";
import theme from "../theme";
import { atlasSlide } from "../ui/frame";

function chip(id: string, x: number, y: number, width: number, label: string): AuthorChild[] {
  return [
    rect({ id: `${id}-bg`, frame: [x, y, width, 30], style: { fill: { color: theme.colors.surface!, opacity: 0.94 }, stroke: { color: theme.colors.line!, width: 1 } } }),
    text({ id: `${id}-text`, frame: [x + 8, y + 3, width - 16, 24], text: label, textStyle: { base: theme.textStyles.cjkSmall, fontSize: 13 }, verticalAnchor: "middle" }),
  ];
}

function bandColor(bands: readonly Band[]): ColorValue {
  if (bands.length > 1) return "#23322C";
  if (bands[0] === "high") return "#B78A45";
  if (bands[0] === "middle") return "#7E96A0";
  return "#93A88F";
}

const roots = [
  { root: "cirrus", meaning: "卷曲的发丝" },
  { root: "cumulus", meaning: "堆积、堆叠" },
  { root: "stratus", meaning: "铺展的层" },
  { root: "nimbus", meaning: "带来雨的" },
  { root: "alto", meaning: "中层的（拉丁语原意是高）" },
];

export function overviewSlide() {
  const gridCards = genera.flatMap((genus, index) => {
    const column = index % 5;
    const row = Math.floor(index / 5);
    const x = 64 + column * 157;
    const y = 872 + row * 112;
    return [
      rect({ id: `overview-card-${genus.id}`, frame: [x, y, 144, 100], style: { fill: theme.colors.surface, stroke: { color: theme.colors.line!, width: 1 } } }),
      text({ id: `overview-card-no-${genus.id}`, frame: [x + 12, y + 8, 44, 24], text: genus.plate, textStyle: { base: theme.textStyles.plateNo, fontSize: 20 } }),
      rect({ id: `overview-card-dot-${genus.id}`, frame: [x + 118, y + 14, 14, 14], style: { fill: bandColor(genus.bands), stroke: "none" } }),
      text({ id: `overview-card-zh-${genus.id}`, frame: [x + 12, y + 36, 124, 30], text: genus.zh, textStyle: { fontFamily: theme.fonts.body, fontSize: 22, lineHeight: 1.2, color: theme.colors.ink } }),
      text({ id: `overview-card-latin-${genus.id}`, frame: [x + 12, y + 68, 124, 24], text: genus.latin, textStyle: { fontFamily: theme.fonts.heading, fontSize: 16, fontStyle: "italic", lineHeight: 1.1, color: theme.colors.muted } }),
    ];
  });

  return atlasSlide({
    id: "overview",
    label: "CLOUD ATLAS / HOW TO READ",
    page: "02 / 13",
    notes: [
      "Overview: a schematic sky map of the ten cloud genera by altitude band, the Latin roots in cloud names, and an index of the ten plates.",
      "Altitude bands are mid-latitude references from WMO guidance; boundaries vary with latitude and overlap. The diagram is schematic, not to scale.",
      "Source: WMO International Cloud Atlas (cloudatlas.wmo.int).",
    ].join("\n"),
    children: [
      text({ id: "overview-title", frame: [64, 92, 772, 56], text: "如何读懂一朵云", textStyle: theme.textStyles.cjkHeading }),
      text({ id: "overview-sub", frame: [64, 148, 772, 40], text: "The ten genera and where they live", textStyle: { base: theme.textStyles.latin, fontSize: 26 } }),
      text({
        id: "overview-intro",
        frame: [64, 194, 772, 56],
        text: "云属按外形与云底高度分类。这张示意图把十个属放回天空；高度为中纬度参考值，实际会随纬度变化，各带之间也存在重叠。",
        textStyle: theme.textStyles.cjkSmall,
      }),

      // sky diagram
      rect({
        id: "overview-sky",
        frame: [64, 262, 772, 360],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: "#BBD6DE" },
              { position: 1, color: "#F2F8F7" },
            ],
          },
          stroke: { color: theme.colors.line!, width: 1 },
        },
      }),
      rect({ id: "overview-axis", frame: [64, 262, 96, 360], style: { fill: { color: theme.colors.surface!, opacity: 0.9 }, stroke: "none" } }),
      rect({ id: "overview-axis-rule", frame: [160, 262, 1, 360], style: { fill: theme.colors.line, stroke: "none" } }),
      text({ id: "overview-high", frame: [76, 296, 80, 20], text: "HIGH", textStyle: theme.textStyles.labelStrong }),
      text({ id: "overview-high-km", frame: [76, 316, 80, 20], text: "5–13 km", textStyle: { base: theme.textStyles.label, fontSize: 11 } }),
      text({ id: "overview-mid", frame: [76, 412, 80, 20], text: "MIDDLE", textStyle: theme.textStyles.labelStrong }),
      text({ id: "overview-mid-km", frame: [76, 432, 80, 20], text: "2–7 km", textStyle: { base: theme.textStyles.label, fontSize: 11 } }),
      text({ id: "overview-low", frame: [76, 528, 80, 20], text: "LOW", textStyle: theme.textStyles.labelStrong }),
      text({ id: "overview-low-km", frame: [76, 548, 80, 20], text: "0–2 km", textStyle: { base: theme.textStyles.label, fontSize: 11 } }),
      line({ id: "overview-divider-a", from: [160, 392], to: [836, 392], style: { stroke: { color: theme.colors.line!, width: 1, dasharray: "4 6" } } }),
      line({ id: "overview-divider-b", from: [160, 506], to: [836, 506], style: { stroke: { color: theme.colors.line!, width: 1, dasharray: "4 6" } } }),

      ...chip("overview-chip-ci", 176, 330, 118, "卷云 · Cirrus Ci"),
      ...chip("overview-chip-cc", 306, 330, 178, "卷积云 · Cirrocumulus Cc"),
      ...chip("overview-chip-cs", 496, 330, 172, "卷层云 · Cirrostratus Cs"),
      ...chip("overview-chip-ac", 220, 432, 172, "高积云 · Altocumulus Ac"),
      ...chip("overview-chip-as", 404, 432, 164, "高层云 · Altostratus As"),
      ...chip("overview-chip-st", 176, 552, 126, "层云 · Stratus St"),
      ...chip("overview-chip-sc", 314, 552, 184, "层积云 · Stratocumulus Sc"),
      ...chip("overview-chip-ns", 510, 552, 178, "雨层云 · Nimbostratus Ns"),
      text({ id: "overview-vertical-label", frame: [706, 300, 130, 18], text: "VERTICAL / 直展", textStyle: { base: theme.textStyles.label, fontSize: 10, letterSpacing: 1.2 } }),
      ...chip("overview-chip-cb", 710, 326, 96, "积雨云 Cb"),
      ...chip("overview-chip-cu", 710, 552, 96, "积云 Cu"),
      line({ id: "overview-vertical-arrow", from: [700, 562], to: [700, 352], style: { stroke: { color: theme.colors.ochre!, width: 2 } }, endArrow: "triangle" }),
      text({ id: "overview-diagram-caption", frame: [64, 634, 772, 20], text: "示意图，非等比例 · SCHEMATIC, NOT TO SCALE · 高度为中纬度参考值（WMO）", textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.2 } }),

      // Latin roots
      text({ id: "overview-roots-label", frame: [64, 684, 772, 20], text: "THE LATIN INSIDE THE NAME / 名字里的拉丁语", textStyle: theme.textStyles.labelStrong }),
      ...roots.flatMap((entry, index) => {
        const x = 64 + index * 157;
        return [
          rect({ id: `overview-root-bg-${index}`, frame: [x, 714, 144, 96], style: { fill: theme.colors.surface, stroke: { color: theme.colors.line!, width: 1 } } }),
          text({ id: `overview-root-word-${index}`, frame: [x + 12, 724, 124, 34], text: entry.root, textStyle: { fontFamily: theme.fonts.heading, fontSize: 24, fontStyle: "italic", lineHeight: 1.1, color: theme.colors.ink } }),
          text({ id: `overview-root-meaning-${index}`, frame: [x + 12, 760, 120, 44], text: entry.meaning, textStyle: { base: theme.textStyles.cjkSmall, fontSize: 13.5, lineHeight: 1.45 } }),
        ];
      }),

      // ten plates
      text({ id: "overview-plates-label", frame: [64, 842, 772, 20], text: "TEN PLATES / 十个云属", textStyle: theme.textStyles.labelStrong }),
      ...gridCards,
    ],
  });
}
