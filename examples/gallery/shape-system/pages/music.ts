import { path, text, type AuthorChild } from "@faslide/sdk";
import { box, dot } from "../lib/draw";
import theme from "../theme";
import { shotSlide } from "../ui/frame";

const tracks: readonly { no: string; title: string; time: string; active?: boolean }[] = [
  { no: "01", title: "Midnight Shapes", time: "3:58", active: true },
  { no: "02", title: "Soft Geometry", time: "4:12" },
  { no: "03", title: "Paper Moon", time: "3:26" },
  { no: "04", title: "Afterglow", time: "5:04" },
];

export function musicSlide() {
  const grooves = [132, 120, 108, 96, 84, 72, 60];

  const nodes: AuthorChild[] = [
    box("music-panel", 64, 218, 952, 764, {
      fill: {
        kind: "linearGradient",
        angle: 135,
        stops: [
          { position: 0, color: "#101C30" },
          { position: 1, color: "#0A1220" },
        ],
      },
      radius: 44,
    }),
    text({ id: "music-studio-label", frame: [104, 250, 320, 18], text: "STUDIO 33 / SIDE A", textStyle: { base: theme.textStyles.label, fontSize: 11, color: theme.colors.lightMuted!, letterSpacing: 1.8 } }),

    // sleeve
    box("music-sleeve-shadow", 108, 420, 312, 312, { fill: "#060B14", opacity: 0.55, radius: 24 }),
    box("music-sleeve", 108, 408, 312, 312, { fill: theme.colors.coral!, radius: 24 }),
    box("music-sleeve-spine", 116, 418, 4, 292, { fill: "#FF9278", opacity: 0.7, radius: 2 }),
    dot("music-cover-circle", 194, 498, 64, 64, theme.colors.blue!),
    dot("music-cover-ring", 310, 520, 36, 36, "none", { stroke: "#F7FAFF", width: 12 }),
    box("music-cover-pill", 238, 588, 90, 28, { fill: theme.colors.amber!, radius: 14 }),
    dot("music-cover-dot", 364, 462, 9, 9, "#0E1726"),
    text({ id: "music-cover-title-a", frame: [136, 622, 220, 28], text: "MIDNIGHT", textStyle: { fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 1.1, color: "#FFFFFF", letterSpacing: 0.6 } }),
    text({ id: "music-cover-title-b", frame: [136, 648, 220, 28], text: "SHAPES", textStyle: { fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 1.1, color: "#FFFFFF", letterSpacing: 0.6 } }),
    text({ id: "music-cover-meta", frame: [136, 686, 240, 14], text: "SHAPE SYSTEM · 33 RPM", textStyle: { base: theme.textStyles.label, fontSize: 8, color: "#FFF2EE", letterSpacing: 1.4 } }),

    // vinyl record sliding out of the sleeve
    dot("music-record-shadow", 482, 608, 148, 148, "#060B14", { opacity: 0.55 }),
    dot("music-record", 482, 596, 148, 148, "#0A111E", { stroke: "#22314B", width: 2 }),
    ...grooves.map((radius, index) => dot(`music-groove-${index}`, 482, 596, radius, radius, "none", { stroke: "#1B2A42", width: 2 })),
    path({
      id: "music-sheen-a",
      frame: [348, 460, 100, 100],
      viewBox: { width: 100, height: 100 },
      commands: [
        { type: "M", x: 10, y: 92 },
        { type: "Q", cx: 41, cy: 44, x: 90, y: 12 },
      ],
      style: { fill: "none", stroke: { color: "#3B5A82", width: 3, opacity: 0.75, linecap: "round" } },
    }),
    path({
      id: "music-sheen-b",
      frame: [366, 492, 60, 60],
      viewBox: { width: 60, height: 60 },
      commands: [
        { type: "M", x: 8, y: 54 },
        { type: "Q", cx: 26, cy: 28, x: 48, y: 8 },
      ],
      style: { fill: "none", stroke: { color: "#3B5A82", width: 2.5, opacity: 0.55, linecap: "round" } },
    }),
    dot("music-label", 482, 596, 48, 48, theme.colors.coral!),
    dot("music-label-ring", 482, 596, 38, 38, "none", { stroke: "#FF9B86", width: 1.5 }),
    text({ id: "music-label-title", frame: [454, 570, 56, 12], text: "SHAPE", textStyle: { fontFamily: theme.fonts.display, fontSize: 8, lineHeight: 1.2, color: "#FFF2EE", letterSpacing: 1.6 }, textAlign: "center" }),
    text({ id: "music-label-speed", frame: [454, 606, 56, 12], text: "33 RPM", textStyle: { fontFamily: theme.fonts.display, fontSize: 7, lineHeight: 1.2, color: "#FFE3DC", letterSpacing: 1.2 }, textAlign: "center" }),
    dot("music-hole", 482, 596, 4, 4, "#0B1424"),
    dot("music-spindle", 482, 596, 1.8, 1.8, "#DCE7F5"),

    // now playing card
    box("music-card", 664, 340, 316, 176, { fill: "#F7FAFF", radius: 26 }),
    box("music-art", 684, 360, 112, 112, { fill: theme.colors.coral!, radius: 20 }),
    dot("music-art-circle", 724, 404, 26, 26, theme.colors.blue!),
    dot("music-art-ring", 748, 424, 12, 12, "none", { stroke: "#FFFFFF", width: 4 }),
    box("music-art-pill", 700, 440, 60, 12, { fill: theme.colors.amber!, radius: 6 }),
    text({ id: "music-card-kicker", frame: [812, 354, 150, 14], text: "NOW PLAYING", textStyle: { base: theme.textStyles.label, fontSize: 8, color: theme.colors.blue!, letterSpacing: 1.6 } }),
    text({ id: "music-track", frame: [812, 368, 150, 24], text: "Midnight Shapes", textStyle: { fontFamily: theme.fonts.body, fontSize: 17, lineHeight: 1.3, color: theme.colors.ink!, fontWeight: "bold" } }),
    text({ id: "music-artist", frame: [812, 394, 150, 18], text: "Shape System", textStyle: { base: theme.textStyles.tiny, fontSize: 12 } }),
    box("music-progress-track", 812, 426, 148, 6, { fill: theme.colors.line!, radius: 3 }),
    box("music-progress-fill", 812, 426, 53, 6, { fill: theme.colors.blue!, radius: 3 }),
    dot("music-progress-knob", 865, 429, 5.5, 5.5, theme.colors.ink!),
    text({ id: "music-time-a", frame: [812, 438, 50, 14], text: "1:24", textStyle: { base: theme.textStyles.tiny, fontSize: 10 } }),
    text({ id: "music-time-b", frame: [910, 438, 50, 14], text: "3:58", textStyle: { base: theme.textStyles.tiny, fontSize: 10 }, textAlign: "right" }),
    box("music-prev-bar", 844, 476, 3, 14, { fill: theme.colors.ink!, radius: 1.5 }),
    path({ id: "music-prev-tri", frame: [849, 476, 10, 14], viewBox: { width: 10, height: 14 }, commands: [{ type: "M", x: 10, y: 0 }, { type: "L", x: 0, y: 7 }, { type: "L", x: 10, y: 14 }, { type: "Z" }], style: { fill: theme.colors.ink!, stroke: "none" } }),
    dot("music-play", 898, 483, 16, 16, theme.colors.blue!),
    path({ id: "music-play-tri", frame: [893, 475, 11, 16], viewBox: { width: 11, height: 16 }, commands: [{ type: "M", x: 2, y: 0 }, { type: "L", x: 11, y: 8 }, { type: "L", x: 2, y: 16 }, { type: "Z" }], style: { fill: "#FFFFFF", stroke: "none" } }),
    path({ id: "music-next-tri", frame: [932, 476, 10, 14], viewBox: { width: 10, height: 14 }, commands: [{ type: "M", x: 0, y: 0 }, { type: "L", x: 10, y: 7 }, { type: "L", x: 0, y: 14 }, { type: "Z" }], style: { fill: theme.colors.ink!, stroke: "none" } }),
    box("music-next-bar", 945, 476, 3, 14, { fill: theme.colors.ink!, radius: 1.5 }),

    // tracklist card
    box("music-tracklist", 664, 536, 316, 284, { fill: "#16233B", stroke: "#24324D", width: 1.5, radius: 26 }),
    text({ id: "music-tracklist-label", frame: [688, 556, 160, 16], text: "TRACKLIST", textStyle: { base: theme.textStyles.label, fontSize: 10, color: theme.colors.lightMuted!, letterSpacing: 1.8 } }),
    text({ id: "music-tracklist-side", frame: [800, 556, 156, 16], text: "SIDE A · 16:40", textStyle: { base: theme.textStyles.label, fontSize: 10, color: theme.colors.lightMuted!, letterSpacing: 1.4 }, textAlign: "right" }),
    box("music-tracklist-rule", 688, 580, 268, 1, { fill: "#24324D" }),
    ...tracks.flatMap((track, index) => {
      const y = 588 + index * 52;
      const textColor = track.active ? "#FFFFFF" : "#C7D3E6";
      return [
        ...(track.active ? [box(`music-row-active-${index}`, 684, y, 276, 44, { fill: { color: "#4D8BFF", opacity: 0.16 }, radius: 12 })] : []),
        text({ id: `music-row-no-${index}`, frame: [696, y + 13, 28, 18], text: track.no, textStyle: { fontFamily: theme.fonts.display, fontSize: 11, lineHeight: 1.2, color: track.active ? theme.colors.blue! : theme.colors.lightMuted!, letterSpacing: 0.8 } }),
        text({ id: `music-row-title-${index}`, frame: [728, y + 10, 150, 22], text: track.title, textStyle: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 1.4, color: textColor, fontWeight: track.active ? "bold" : "normal" } }),
        ...(track.active
          ? [
              box("music-eq-a", 882, y + 21, 3, 8, { fill: theme.colors.blue!, radius: 1.5 }),
              box("music-eq-b", 888, y + 15, 3, 14, { fill: theme.colors.blue!, radius: 1.5 }),
              box("music-eq-c", 894, y + 19, 3, 10, { fill: theme.colors.blue!, radius: 1.5 }),
            ]
          : []),
        text({ id: `music-row-time-${index}`, frame: [908, y + 13, 44, 18], text: track.time, textStyle: { fontFamily: theme.fonts.display, fontSize: 11, lineHeight: 1.2, color: track.active ? "#FFFFFF" : theme.colors.lightMuted! }, textAlign: "right" }),
      ];
    }),
    text({ id: "music-vinyl-note", frame: [688, 796, 268, 14], text: "VINYL · 180 G · 33 RPM · STEREO", textStyle: { base: theme.textStyles.label, fontSize: 8, color: theme.colors.lightMuted!, letterSpacing: 1.4 } }),

    text({ id: "music-caption", frame: [104, 944, 620, 18], text: "STUDIO 33 / 60+ NATIVE SHAPES · 0 IMAGES", textStyle: { base: theme.textStyles.label, fontSize: 11, color: theme.colors.lightMuted!, letterSpacing: 1.4 } }),
    text({ id: "music-caption-right", frame: [780, 944, 200, 18], text: "ILLUSTRATION 02", textStyle: { base: theme.textStyles.label, fontSize: 11, color: theme.colors.lightMuted!, letterSpacing: 1.4 }, textAlign: "right" }),
  ];

  return shotSlide({
    id: "music",
    index: "06",
    kicker: "05 / MUSIC",
    title: "Sound, in circles",
    subtitle: "黑胶唱片、播放卡片与曲目单：圆形、圆角与克制的配色。",
    notes: [
      "Studio 33 music scene: an album sleeve with a vinyl record sliding out on the left, aligned with a now-playing card and a four-track tracklist on the right.",
      "The palette is limited to deep navy, light text, blue and a coral sleeve; every element is a native shape.",
    ].join("\n"),
    children: nodes,
  });
}
