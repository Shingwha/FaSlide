import { rect, text } from "@faslide/sdk";
import type { Genus } from "../data/genera";
import { cloudArt } from "../lib/clouds";
import theme from "../theme";
import { altitudeBar, atlasSlide } from "../ui/frame";

export function genusSlide(genus: Genus, pageIndex: number) {
  const id = genus.id;
  const page = `${String(pageIndex).padStart(2, "0")} / 13`;
  const badgeX = 64 + genus.zh.length * 68 + 20;
  const metaRows = [
    { label: "ALTITUDE / 高度", value: genus.altitude },
    { label: "COMPOSITION / 组成", value: genus.composition },
    { label: "PRECIPITATION / 降水", value: genus.precipitation },
  ];

  return atlasSlide({
    id,
    label: `CLOUD ATLAS / PLATE ${genus.plate}`,
    page,
    notes: [
      `${genus.zh} ${genus.latin} (${genus.abbr}) — ${genus.altitude}.`,
      genus.description,
      `Illustration: stylized generative drawing from native shapes, not a photograph. Classification reference: WMO International Cloud Atlas.`,
    ].join("\n"),
    children: [
      cloudArt({ id: `${id}-art`, genus: genus.id, seed: genus.seed, x: 64, y: 88, width: 772, height: 430 }),
      rect({ id: `${id}-plate-frame`, frame: [64, 88, 772, 430], style: { fill: "none", stroke: { color: theme.colors.line!, width: 1 } } }),
      text({ id: `${id}-caption-left`, frame: [64, 532, 480, 20], text: `${genus.plate} · ${genus.zh} / ${genus.latin.toUpperCase()}`, textStyle: theme.textStyles.labelStrong }),
      text({ id: `${id}-caption-right`, frame: [500, 532, 336, 20], text: genus.altitude, textStyle: theme.textStyles.label, textAlign: "right" }),

      text({ id: `${id}-number`, frame: [64, 562, 90, 48], text: genus.plate, textStyle: theme.textStyles.plateNo }),
      text({ id: `${id}-zh`, frame: [64, 604, 480, 92], text: genus.zh, textStyle: theme.textStyles.cjkTitle }),
      rect({ id: `${id}-badge`, frame: [badgeX, 630, 60, 44], style: { fill: "none", stroke: { color: theme.colors.ochre!, width: 1.5 } } }),
      text({ id: `${id}-abbr`, frame: [badgeX, 636, 60, 32], text: genus.abbr, textStyle: { base: theme.textStyles.plateNo, fontSize: 26 }, textAlign: "center" }),
      text({ id: `${id}-latin`, frame: [64, 700, 460, 54], text: genus.latin, textStyle: theme.textStyles.latin }),

      ...metaRows.flatMap((row, index) => {
        const y = 564 + index * 62;
        return [
          rect({ id: `${id}-meta-rule-${index}`, frame: [536, y, 300, 1], style: { fill: theme.colors.line, stroke: "none" } }),
          text({ id: `${id}-meta-label-${index}`, frame: [536, y + 8, 300, 18], text: row.label, textStyle: { base: theme.textStyles.label, fontSize: 11, letterSpacing: 1.4 } }),
          text({ id: `${id}-meta-value-${index}`, frame: [536, y + 26, 300, 32], text: row.value, textStyle: theme.textStyles.metaValue }),
        ];
      }),

      ...altitudeBar({ id: `${id}-altitude`, bands: genus.bands }),
      text({ id: `${id}-description`, frame: [64, 836, 772, 104], text: genus.description, textStyle: theme.textStyles.cjkBody }),

      text({ id: `${id}-marks-label`, frame: [64, 956, 420, 20], text: "FIELD MARKS / 识别要点", textStyle: theme.textStyles.labelStrong }),
      ...genus.marks.flatMap((mark, index) => {
        const y = 990 + index * 36;
        return [
          rect({ id: `${id}-mark-dash-${index}`, frame: [64, y + 12, 12, 2], style: { fill: theme.colors.ochre, stroke: "none" } }),
          text({ id: `${id}-mark-${index}`, frame: [88, y, 748, 28], text: mark, textStyle: { base: theme.textStyles.cjkSmall, fontSize: 17 } }),
        ];
      }),
    ],
  });
}
