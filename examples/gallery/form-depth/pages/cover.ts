import { group, line, defineSlide, type Slide, text } from "@faslide/sdk";
import { TAU, type Vec3 } from "../lib/math";
import { twistedRibbonFaces } from "../lib/geometry";
import { renderFaces, renderPolyline } from "../lib/render";
import theme from "../theme";

export function coverSlide(): Slide {
  const camera = { yaw: -0.45, pitch: 0.38, scale: 0.95, centerX: 905, centerY: 350, distance: 950, perspective: true };
  const ribbon = twistedRibbonFaces({
    center: { x: 0, y: 0, z: 0 },
    length: 560,
    width: 140,
    amplitude: 60,
    twist: 7.5,
    segments: 64,
    phase: 0.4,
  });
  const halo: Vec3[] = Array.from({ length: 97 }, (_, index) => ({
    x: Math.cos((index / 96) * TAU) * 300,
    y: -10,
    z: Math.sin((index / 96) * TAU) * 300,
  }));

  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.inverse,
    children: [
      renderPolyline({ id: "cover-halo", points: halo, camera, color: "#333333", width: 0.8, opacity: 0.8, closed: true }),
      group({
        id: "cover-object",
        children: renderFaces({ id: "cover-ribbon", faces: ribbon, camera, toneRange: [0.58, 1], outline: true, outlineColor: "#444444", outlineWidth: 0.55 }),
        animation: { effect: "fade", duration: 900 },
      }),
      text({
        id: "cover-kicker",
        frame: [72, 72, 520, 24],
        text: "SPATIAL STUDIES / 2026",
        textStyle: { base: theme.textStyles.label, color: theme.colors.inverseMuted },
        animation: { effect: "fade", duration: 500, delay: 120 },
      }),
      text({
        id: "cover-title",
        frame: [68, 166, 540, 220],
        text: "FORM\nDEPTH",
        textStyle: { base: theme.textStyles.display, fontSize: 86, lineHeight: 0.96, color: theme.colors.onInverse, letterSpacing: -1.8 },
        animation: { effect: "fade", duration: 700, delay: 180 },
      }),
      text({
        id: "cover-subtitle",
        frame: [72, 414, 500, 58],
        text: "A study in form, light, and space.",
        textStyle: { base: theme.textStyles.body, color: theme.colors.onInverse },
        animation: { effect: "fade", duration: 600, delay: 320 },
      }),
      text({
        id: "cover-cn",
        frame: [72, 474, 500, 30],
        text: "形体 · 光线 · 空间",
        textStyle: { base: theme.textStyles.caption, color: theme.colors.inverseMuted, letterSpacing: 2 },
      }),
      line({ id: "cover-rule", from: [72, 596], to: [520, 596], style: { stroke: { color: theme.colors.inverseLine!, width: 1 } } }),
      text({
        id: "cover-meta",
        frame: [72, 612, 520, 22],
        text: "12 SPATIAL STUDIES  /  MONOCHROME",
        textStyle: { base: theme.textStyles.small, color: theme.colors.inverseMuted, letterSpacing: 1.2 },
      }),
    ],
  });
}

export function finaleSlide(): Slide {
  const camera = { yaw: -0.35, pitch: 0.42, scale: 0.78, centerX: 640, centerY: 252, distance: 900, perspective: true };
  const ribbon = twistedRibbonFaces({
    center: { x: 0, y: 0, z: 0 },
    length: 430,
    width: 92,
    amplitude: 34,
    twist: 6.4,
    segments: 56,
    phase: 0.2,
  });
  return defineSlide({
    id: "finale",
    transition: { effect: "fade" },
    background: theme.colors.background,
    children: [
      renderFaces({ id: "finale-ribbon", faces: ribbon, camera, toneRange: [0.08, 0.72], outline: true, outlineColor: "#555555", outlineWidth: 0.5 }),
      text({
        id: "finale-title",
        frame: [240, 402, 800, 82],
        text: "FORM DEPTH",
        textStyle: { base: theme.textStyles.display, fontSize: 58, letterSpacing: -0.8 },
        textAlign: "center",
      }),
      text({
        id: "finale-subtitle",
        frame: [240, 494, 800, 30],
        text: "A study in form, light, and space.",
        textStyle: { base: theme.textStyles.caption, color: theme.colors.mid },
        textAlign: "center",
      }),
      line({ id: "finale-rule", from: [520, 552], to: [760, 552], style: { stroke: { color: theme.colors.line!, width: 1 } } }),
      text({
        id: "finale-index",
        frame: [520, 572, 240, 22],
        text: "12 / 12",
        textStyle: { base: theme.textStyles.label, color: theme.colors.mid },
        textAlign: "center",
      }),
    ],
  });
}
