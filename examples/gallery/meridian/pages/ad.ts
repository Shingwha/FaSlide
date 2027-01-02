import { path, rect, defineSlide, type Slide, text } from "@faslide/sdk";
import { round1, segment, semicircle } from "../lib/geometry";
import { theme } from "../theme";
import { adStars } from "../ui/art";

const C = theme.colors;

export function adSlide(): Slide {
  const reflections = [
    { width: 304, y: 532, opacity: 0.5 },
    { width: 228, y: 548, opacity: 0.38 },
    { width: 152, y: 564, opacity: 0.26 },
  ];

  return defineSlide({
    id: "back-page",
    transition: { effect: "fade" },
    background: C.midnight!,
    notes: "Back page — a fictional full-page advertisement for Nocturne night trains. Sun, rings, stars and ticket are all native shapes and paths.",
    children: [
      ...adStars({ id: "ad-left", x: 56, y: 76, w: 210, h: 380, count: 24, seed: 41 }),
      ...adStars({ id: "ad-right", x: 1014, y: 76, w: 210, h: 380, count: 24, seed: 58 }),

      rect({ id: "ad-frame-outer", frame: [24, 24, 1232, 672], style: { fill: "none", stroke: { color: C.goldLight!, width: 1, opacity: 0.6 } } }),
      rect({ id: "ad-frame-inner", frame: [32, 32, 1216, 656], style: { fill: "none", stroke: { color: C.goldLight!, width: 0.75, opacity: 0.3 } } }),
      text({ id: "ad-label", frame: [56, 48, 300, 12], text: "ADVERTISEMENT", textStyle: theme.textStyles.labelDark }),
      text({ id: "ad-label-right", frame: [924, 48, 300, 12], text: "NOCTURNE — WINTER 2026/27", textStyle: theme.textStyles.labelDark, textAlign: "right" }),

      path({
        id: "ad-ring",
        frame: [0, 0, 1280, 720],
        viewBox: { width: 1280, height: 720 },
        commands: semicircle(640, 520, 218),
        style: { fill: "none", stroke: { color: C.goldLight!, width: 1, opacity: 0.35 } },
      }),
      path({
        id: "ad-sun",
        frame: [0, 0, 1280, 720],
        viewBox: { width: 1280, height: 720 },
        commands: semicircle(640, 520, 190),
        style: { fill: C.goldLight!, stroke: "none" },
      }),
      rect({ id: "ad-horizon", frame: [64, 520, 1152, 1.2], style: { fill: { color: C.goldLight!, opacity: 0.7 }, stroke: "none" } }),
      ...reflections.map((line, index) =>
        rect({
          id: `ad-refl-${index}`,
          frame: [round1(640 - line.width / 2), line.y, line.width, 2],
          style: { fill: { color: C.goldLight!, opacity: line.opacity }, stroke: "none" },
        }),
      ),

      text({
        id: "ad-wordmark",
        frame: [140, 92, 1000, 118],
        text: "NOCTURNE",
        textStyle: { base: theme.textStyles.displayDark, fontSize: 100, letterSpacing: 6 },
        textAlign: "center",
      }),
      text({
        id: "ad-tagline",
        frame: [140, 218, 1000, 40],
        text: "Depart at dusk. Arrive at dawn.",
        textStyle: { base: theme.textStyles.subheadDark, fontSize: 32, color: C.goldLight! },
        textAlign: "center",
      }),
      text({
        id: "ad-sub",
        frame: [240, 266, 800, 22],
        text: "35 sleeper routes across 28 cities. Berths from €89.",
        textStyle: { base: theme.textStyles.bodyDark, fontSize: 13.5 },
        textAlign: "center",
      }),

      rect({
        id: "ad-ticket",
        frame: [400, 580, 480, 78],
        style: { fill: C.midnightSoft!, stroke: { color: C.goldLight!, width: 1, dasharray: "5 4" } },
      }),
      path({
        id: "ad-ticket-divider",
        frame: [0, 0, 1280, 720],
        viewBox: { width: 1280, height: 720 },
        commands: segment(748, 590, 748, 648),
        style: { fill: "none", stroke: { color: C.goldLight!, width: 1, dasharray: "3 3", opacity: 0.7 } },
      }),
      text({ id: "ad-ticket-label", frame: [418, 590, 300, 12], text: "NOCTURNE — BOARDING PASS", textStyle: { base: theme.textStyles.labelDark, fontSize: 8.5 } }),
      text({ id: "ad-ticket-route", frame: [416, 604, 310, 28], text: "Vienna – Venice", textStyle: { base: theme.textStyles.subheadDark, fontSize: 22 } }),
      text({ id: "ad-ticket-time", frame: [418, 634, 310, 14], text: "21:25 · PLATFORM 4 · CAR 7", textStyle: { base: theme.textStyles.captionDark, fontSize: 9.5, letterSpacing: 1 } }),
      text({ id: "ad-ticket-berth", frame: [762, 604, 108, 28], text: "BERTH 12", textStyle: { base: theme.textStyles.subheadDark, fontSize: 22, color: C.goldLight! } }),
      text({ id: "ad-ticket-berth-note", frame: [762, 634, 108, 14], text: "LOWER · CAR 7", textStyle: { base: theme.textStyles.captionDark, fontSize: 9, letterSpacing: 1 } }),

      text({
        id: "ad-url",
        frame: [240, 666, 800, 12],
        text: "NOCTURNE.EU — SLEEPER BERTHS FROM €89 — WINTER TIMETABLE 2026/27",
        textStyle: { base: theme.textStyles.labelDark, fontSize: 8.5 },
        textAlign: "center",
      }),
    ],
  });
}
