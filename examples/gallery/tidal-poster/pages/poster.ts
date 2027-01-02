import { container, ellipse, picture, rect, defineSlide, type Slide, text } from "@faslide/sdk";
import { tideCurve } from "../lib/tide";
import theme from "../theme";

const columns = [
  { id: "watch", number: "01", title: "WATCH", copy: "Follow the line where water meets air." },
  { id: "trace", number: "02", title: "TRACE", copy: "Draw the rhythm, not a single moment." },
  { id: "return", number: "03", title: "RETURN", copy: "Every wave is a variation on a theme." },
];

export function posterSlide(): Slide {
  return defineSlide({
    id: "tidal-poster",
    background: theme.colors.background,
    notes: [
      "TIDAL — a single-page coastal field-note poster.",
      "Photo: Saral Shots, Waves in sea, CC0 1.0 Universal Public Domain Dedication.",
      "Source: https://commons.wikimedia.org/wiki/File:Waves_in_sea.jpg",
      "The photograph is cropped natively by FaSlide. The tide curve is illustrative and is not observed data.",
    ].join("\n"),
    children: [
      picture({
        id: "tidal-photo",
        src: "assets/waves-in-sea.jpg",
        frame: [0, 0, 1080, 1440],
        objectFit: "cover",
        crop: { left: 0.12, right: 0.12, top: 0, bottom: 0 },
        alt: "Turquoise sea waves meeting a pale sandbar under a soft blue sky.",
      }),
      ellipse({
        id: "tidal-sun",
        frame: [872, 92, 118, 118],
        style: { fill: theme.colors.primary, stroke: "none" },
      }),
      text({
        id: "tidal-kicker",
        frame: [64, 58, 720, 24],
        text: "COASTAL FIELD NOTES / NO. 01",
        textStyle: theme.textStyles.label,
      }),
      text({
        id: "tidal-title",
        frame: [56, 126, 980, 210],
        text: "TIDAL",
        textStyle: theme.textStyles.display,
      }),
      text({
        id: "tidal-subtitle",
        frame: [64, 356, 760, 44],
        text: "A study of water, light & rhythm.",
        textStyle: { base: theme.textStyles.body, fontSize: 24, letterSpacing: 0.4 },
      }),
      text({
        id: "tidal-deck",
        frame: [64, 414, 720, 34],
        text: "A visual field note in three movements.",
        textStyle: { base: theme.textStyles.body, fontSize: 20, color: theme.colors.fog },
      }),
      rect({
        id: "tidal-accent-rule",
        frame: [64, 476, 96, 5],
        style: { fill: theme.colors.primary, stroke: "none" },
      }),
      text({
        id: "tidal-image-caption",
        frame: [64, 726, 620, 28],
        text: "THE SEA REPEATS / NEVER THE SAME WAY",
        textStyle: { base: theme.textStyles.label, color: theme.colors.foam, fontSize: 12 },
      }),
      rect({
        id: "tidal-bottom-gradient",
        frame: [0, 720, 1080, 720],
        style: {
          fill: {
            kind: "linearGradient",
            angle: 90,
            stops: [
              { position: 0, color: theme.colors.background!, opacity: 0 },
              { position: 0.3, color: theme.colors.background!, opacity: 0.56 },
              { position: 0.65, color: theme.colors.background!, opacity: 0.82 },
              { position: 1, color: theme.colors.background!, opacity: 0.93 },
            ],
          },
          stroke: "none",
        },
      }),
      text({
        id: "tidal-section-label",
        frame: [64, 956, 952, 24],
        text: "A VISUAL FIELD NOTE",
        textStyle: theme.textStyles.label,
      }),
      container({
        id: "tidal-columns",
        frame: [64, 1004, 952, 178],
        display: "flex",
        flexDirection: "row",
        gap: 34,
        children: columns.map((column) => container({
          id: `tidal-column-${column.id}`,
          size: { width: 294, height: 178 },
          display: "flex",
          flexDirection: "column",
          gap: 8,
          children: [
            text({ id: `tidal-${column.id}-number`, size: { width: 294, height: 58 }, text: column.number, textStyle: theme.textStyles.number }),
            text({ id: `tidal-${column.id}-title`, size: { width: 294, height: 26 }, text: column.title, textStyle: theme.textStyles.columnTitle }),
            text({ id: `tidal-${column.id}-copy`, size: { width: 294, height: 72 }, text: column.copy, textStyle: theme.textStyles.body }),
          ],
        })),
      }),
      text({
        id: "tidal-curve-label",
        frame: [64, 1210, 952, 22],
        text: "ILLUSTRATIVE TIDE CURVE / NOT OBSERVED DATA",
        textStyle: { base: theme.textStyles.small, fontSize: 11, letterSpacing: 1.2 },
      }),
      ...tideCurve({
        id: "tidal-curve",
        frame: [64, 1242, 952, 104],
        color: theme.colors.sea!,
        accent: theme.colors.primary,
      }),
      text({
        id: "tidal-credit",
        frame: [64, 1382, 700, 20],
        text: "Photo: Saral Shots · CC0 · Wikimedia Commons",
        textStyle: theme.textStyles.credit,
      }),
      text({
        id: "tidal-colophon",
        frame: [764, 1382, 252, 20],
        text: "FaSlide / native poster study",
        textStyle: theme.textStyles.credit,
        textAlign: "right",
      }),
    ],
  });
}
