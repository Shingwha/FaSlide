import { ellipse, rect, defineSlide, type Slide, text } from "@faslide/sdk";
import { planets } from "../lib/data";
import theme from "../theme";

export function coverSlide(): Slide {
  const orbitSizes = [150, 210, 270, 330, 410, 480, 550, 620];
  return defineSlide({
    id: "cover",
    transition: { effect: "fade" },
    background: theme.colors.background,
    notes: "封面：SOLAR DISPATCH / 太阳系数据快报。数据来自 NASA NSSDCA 行星事实表。",
    children: [
      rect({ id: "cover-red-bar", frame: [0, 0, 14, 720], style: { fill: theme.colors.red, stroke: "none" } }),
      text({ id: "cover-kicker", frame: [64, 46, 720, 24], text: "DATA DISPATCH / ISSUE 01", textStyle: theme.textStyles.label }),
      text({ id: "cover-date", frame: [960, 46, 256, 24], text: "22 DEC 2026", textStyle: theme.textStyles.code, textAlign: "right" }),
      text({ id: "cover-title", frame: [64, 126, 700, 190], text: "SOLAR\nDISPATCH", textStyle: theme.textStyles.display, animation: { effect: "fade", duration: 500 } }),
      text({ id: "cover-subtitle", frame: [64, 346, 640, 70], text: "用八颗行星的时钟、轨道与温度，做一份看得懂的太阳系数据快报。", textStyle: theme.textStyles.body }),
      rect({ id: "cover-rule", frame: [64, 446, 620, 3], style: { fill: theme.colors.ink, stroke: "none" } }),
      text({ id: "cover-meta", frame: [64, 468, 640, 28], text: "8 PLANETS　/　4 PERSPECTIVES　/　1 SOLAR SYSTEM", textStyle: { base: theme.textStyles.label, color: theme.colors.blue } }),
      text({ id: "cover-deck", frame: [64, 520, 620, 56], text: "从一天的长度到一年的旅程，再到温度与尺度，重新认识我们的太阳系。", textStyle: theme.textStyles.small }),
      ellipse({ id: "cover-sun", frame: [1004, 294, 72, 72], style: { fill: theme.colors.yellow, stroke: { color: theme.colors.ink, width: 2 } }, animation: { effect: "pulse", scale: 1.05, duration: 900 } }),
      ...orbitSizes.map((size, index) => ellipse({
        id: `cover-orbit-${index}`,
        frame: [1040 - size / 2, 330 - size / 4, size, size / 2],
        style: { fill: "none", stroke: { color: theme.colors.border, width: index % 2 === 0 ? 1 : 0.7, opacity: 0.45 } },
      })),
      ...planets.map((planet, index) => {
        const angle = -0.8 + index * 0.72;
        const radiusX = orbitSizes[index]! / 2;
        const radiusY = orbitSizes[index]! / 4;
        const size = index < 4 ? 12 : 18;
        return ellipse({
          id: `cover-planet-${planet.id}`,
          frame: [1040 + Math.cos(angle) * radiusX - size / 2, 330 + Math.sin(angle) * radiusY - size / 2, size, size],
          style: { fill: planet.color, stroke: { color: theme.colors.ink, width: 1 } },
          animation: { effect: "fade", duration: 220, delay: 200 + index * 80 },
        });
      }),
      text({ id: "cover-scale-note", frame: [860, 572, 360, 20], text: "ORBIT DIAGRAM / NOT TO SCALE", textStyle: theme.textStyles.code, textAlign: "right" }),
      text({ id: "cover-footer", frame: [64, 676, 900, 20], text: "SOURCE: NASA NSSDCA · PLANETARY FACT SHEET (METRIC)", textStyle: theme.textStyles.code }),
    ],
  });
}
