import { ellipse, paragraph, rect, defineSlide, type Slide, span, text, type AuthorChild, type ColorRef } from "@faslide/sdk";
import { buildConfetti, layoutNumeral, type ConfettiColor, type Particle } from "../lib/confetti";
import theme from "../theme";

const M = 88;
const CW = 1024;
const BASELINE_Y = 664;

export interface ConfettiCard {
  id: string;
  cardNo: number;
  year: string;
  mode: "dissolve" | "assemble";
  headlineTail: string;
  subline: string;
  caption: string;
  seed: number;
  notes: string;
}

const PARTICLE_COLOR: Record<ConfettiColor, ColorRef> = {
  ink: theme.colors.ink!,
  coral: theme.colors.coral!,
  cobalt: theme.colors.cobalt!,
  amber: theme.colors.amber!,
};

function particleNode(particle: Particle): AuthorChild {
  const fill = { color: PARTICLE_COLOR[particle.color], opacity: particle.opacity };
  if (particle.square) {
    const side = particle.size;
    return rect({
      id: particle.id,
      frame: [particle.x - side / 2, particle.y - side / 2, side, side],
      style: { fill, stroke: "none" },
    });
  }
  const radius = particle.size / 2;
  return ellipse({
    id: particle.id,
    frame: [particle.x - radius, particle.y - radius, particle.size, particle.size],
    style: { fill, stroke: "none" },
  });
}

export function confettiCard(card: ConfettiCard): Slide {
  const layout = layoutNumeral(card.year, M, CW, BASELINE_Y, -8);
  const particles = buildConfetti({
    layout,
    mode: card.mode,
    seed: card.seed,
    step: 13,
    streamCount: 168,
  });

  return defineSlide({
    id: card.id,
    transition: { effect: "fade" },
    background: theme.colors.paper,
    notes: card.notes,
    children: [
      // Confetti numeral
      ...particles.map(particleNode),

      // Header
      text({
        id: "header-left",
        frame: [M, 70, 700, 22],
        text: [paragraph({
          parts: [
            span("跨年", { fontFamily: theme.fonts.body!, fontSize: 15, letterSpacing: 2 }),
            span("  ·  2026 → 2027", { fontFamily: theme.fonts.display! }),
          ],
        })],
        textStyle: theme.textStyles.header,
      }),
      text({ id: "header-right", frame: [M + CW - 140, 70, 140, 22], text: `${String(card.cardNo).padStart(2, "0")} / 02`, textStyle: { base: theme.textStyles.header, color: theme.colors.muted! }, textAlign: "right" }),
      rect({ id: "header-rule", frame: [M, 108, CW, 1], style: { fill: theme.colors.line!, stroke: "none" } }),

      // Statement
      text({
        id: "headline",
        frame: [M, 962, CW, 132],
        text: [paragraph({
          parts: [
            span(card.year, { fontFamily: theme.fonts.display!, fontSize: 118 }),
            span("，", { letterSpacing: -26 }),
            span(card.headlineTail, { fontFamily: theme.fonts.body!, fontWeight: "bold" }),
          ],
        })],
        textStyle: theme.textStyles.headline,
      }),
      text({ id: "subline", frame: [M, 1112, CW, 24], text: card.subline, textStyle: theme.textStyles.headlineEn }),
      text({ id: "caption", frame: [M, 1158, CW, 40], text: card.caption, textStyle: theme.textStyles.captionCn }),

      // Palette legend, right-aligned with the caption
      rect({ id: "legend-coral", frame: [M + CW - 48, 1168, 14, 14], style: { fill: theme.colors.coral!, stroke: "none" } }),
      rect({ id: "legend-cobalt", frame: [M + CW - 29, 1168, 14, 14], style: { fill: theme.colors.cobalt!, stroke: "none" } }),
      rect({ id: "legend-amber", frame: [M + CW - 10, 1168, 14, 14], style: { fill: theme.colors.amber!, stroke: "none" } }),
      text({ id: "legend-label", frame: [M + CW - 360, 1167, 300, 18], text: "CONFETTI — 3 COLORS", textStyle: { base: theme.textStyles.footer, color: theme.colors.muted! }, textAlign: "right" }),

      // Footer
      rect({ id: "footer-rule", frame: [M, 1418, CW, 1], style: { fill: theme.colors.line!, stroke: "none" } }),
      text({ id: "footer-left", frame: [M, 1434, 700, 18], text: "FASLIDE — CONFETTI YEAR", textStyle: theme.textStyles.footer }),
      text({ id: "footer-right", frame: [M + CW - 140, 1434, 140, 18], text: "2027", textStyle: theme.textStyles.footer, textAlign: "right" }),
    ],
  });
}
