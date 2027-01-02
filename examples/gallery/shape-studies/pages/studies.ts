import { ellipse, line, path, presetShape, rect, roundRect, text, type PathCommand } from "@faslide/sdk";
import theme from "../theme";
import { StudySlide } from "../ui/frame";

function StudyIntro({ id, index, title, caption }: { id: string; index: string; title: string; caption: string }) {
  return [
    text({ id: `${id}-plate`, frame: [72, 112, 240, 14], text: `PLATE ${index}`, textStyle: theme.textStyles.label }),
    text({ id: `${id}-title`, frame: [68, 134, 320, 72], text: title, textStyle: { base: theme.textStyles.title, fontSize: 64, lineHeight: 0.96 } }),
    text({ id: `${id}-caption`, frame: [74, 216, 230, 64], text: caption, textStyle: { base: theme.textStyles.body, fontSize: 14, lineHeight: 1.55, color: theme.colors.muted } }),
    line({ id: `${id}-rule`, from: [72, 300], to: [220, 300], style: { stroke: { color: theme.colors.ink!, width: 1, opacity: 0.15 } } }),
  ];
}

function rotatedHalfEllipseCommands(cx: number, cy: number, rx: number, ry: number, angleDeg: number, front: boolean): PathCommand[] {
  const k = 0.5523;
  const a = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const pt = (x: number, y: number) => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos });
  const sign = front ? 1 : -1;
  const pLeft = pt(-rx, 0);
  const c1 = pt(-rx, sign * k * ry);
  const c2 = pt(-k * rx, sign * ry);
  const pMid = pt(0, sign * ry);
  const c3 = pt(k * rx, sign * ry);
  const c4 = pt(rx, sign * k * ry);
  const pRight = pt(rx, 0);
  return [
    { type: "M", x: pLeft.x, y: pLeft.y },
    { type: "C", c1x: c1.x, c1y: c1.y, c2x: c2.x, c2y: c2.y, x: pMid.x, y: pMid.y },
    { type: "C", c1x: c3.x, c1y: c3.y, c2x: c4.x, c2y: c4.y, x: pRight.x, y: pRight.y },
  ];
}

export function orbitSlide() {
  const cx = 700;
  const cy = 320;
  const ringStyle = { fill: "none" as const, stroke: { color: theme.colors.vermilion!, width: 4.5, linecap: "round" as const } };
  return StudySlide({
    id: "orbit",
    index: "01",
    title: "Orbit",
    page: "03",
    notes: "Orbit：钴蓝行星与倾斜细赤道环，前半段在球前、后半段在球后。",
    children: [
      ...StudyIntro({ id: "orbit", index: "01", title: "Orbit", caption: "A thin tilted ring around the equator." }),
      path({
        id: "orbit-ring-back",
        frame: [0, 0, 1280, 720],
        viewBox: { width: 1280, height: 720 },
        commands: rotatedHalfEllipseCommands(cx, cy, 360, 95, -20, false),
        style: ringStyle,
      }),
      ellipse({ id: "orbit-disc", frame: [540, 160, 320, 320], style: { fill: theme.colors.cobalt!, stroke: "none" } }),
      path({
        id: "orbit-ring-front",
        frame: [0, 0, 1280, 720],
        viewBox: { width: 1280, height: 720 },
        commands: rotatedHalfEllipseCommands(cx, cy, 360, 95, -20, true),
        style: ringStyle,
      }),
    ],
  });
}

export function balanceSlide() {
  return StudySlide({
    id: "balance",
    index: "02",
    title: "Balance",
    page: "04",
    background: theme.colors.mintTint,
    notes: "Balance：浅薄荷底上的朱红圆与钴蓝三角。",
    children: [
      ...StudyIntro({ id: "balance", index: "02", title: "Balance", caption: "A circle settles on a single point." }),
      ellipse({ id: "balance-circle", frame: [540, 100, 300, 300], style: { fill: theme.colors.vermilion!, stroke: "none" } }),
      presetShape({ id: "balance-triangle", preset: "triangle", frame: [490, 400, 400, 210], style: { fill: theme.colors.cobalt!, stroke: "none" } }),
    ],
  });
}

function waveBandCommands(): PathCommand[] {
  return [
    { type: "M", x: 0, y: 40 },
    { type: "C", c1x: 120, c1y: 0, c2x: 240, c2y: 80, x: 380, y: 40 },
    { type: "C", c1x: 520, c1y: 0, c2x: 640, c2y: 80, x: 760, y: 40 },
    { type: "L", x: 760, y: 100 },
    { type: "C", c1x: 640, c1y: 140, c2x: 520, c2y: 60, x: 380, y: 100 },
    { type: "C", c1x: 240, c1y: 140, c2x: 120, c2y: 60, x: 0, y: 100 },
    { type: "Z" },
  ];
}

export function waveSlide() {
  const commands = waveBandCommands();
  const bands = [
    { color: theme.colors.cobalt!, y: 120 },
    { color: theme.colors.vermilion!, y: 290 },
    { color: theme.colors.aqua!, y: 460 },
  ];
  return StudySlide({
    id: "wave",
    index: "03",
    title: "Wave",
    page: "05",
    background: theme.colors.lilacTint,
    notes: "Wave：三条自定义曲线波带。",
    children: [
      ...StudyIntro({ id: "wave", index: "03", title: "Wave", caption: "Three currents, one rhythm." }),
      ...bands.map((band, i) => path({
        id: `wave-band-${i}`,
        frame: [420, band.y, 760, 140],
        viewBox: { width: 760, height: 140 },
        commands,
        style: { fill: band.color, stroke: "none" },
      })),
    ],
  });
}

export function rhythmSlide() {
  const heights = [360, 280, 420, 240, 340];
  const colors = [theme.colors.cobalt!, theme.colors.violet!, theme.colors.vermilion!, theme.colors.blush!, theme.colors.aqua!];
  return StudySlide({
    id: "rhythm",
    index: "04",
    title: "Rhythm",
    page: "06",
    notes: "Rhythm：五个高低不同的纯色胶囊。",
    children: [
      ...StudyIntro({ id: "rhythm", index: "04", title: "Rhythm", caption: "Five intervals, one repeating beat." }),
      ...heights.map((height, i) => roundRect({
        id: `rhythm-pill-${i}`,
        frame: [430 + i * 150, 560 - height, 110, height],
        style: { fill: colors[i]!, stroke: "none", borderRadius: 55 },
      })),
    ],
  });
}

export function tensionSlide() {
  return StudySlide({
    id: "tension",
    index: "05",
    title: "Tension",
    page: "07",
    background: theme.colors.blushTint,
    notes: "Tension：浅粉底上的钴蓝圆与朱红方块。",
    children: [
      ...StudyIntro({ id: "tension", index: "05", title: "Tension", caption: "Two forms almost touch at every corner." }),
      ellipse({ id: "tension-circle", frame: [500, 130, 400, 400], style: { fill: theme.colors.cobalt!, stroke: "none" } }),
      rect({ id: "tension-square", frame: [560, 190, 280, 280], style: { fill: theme.colors.vermilion!, stroke: "none" } }),
    ],
  });
}

export function echoSlide() {
  return StudySlide({
    id: "echo",
    index: "06",
    title: "Echo",
    page: "08",
    background: theme.colors.ice,
    notes: "Echo：浅冰蓝底上的三层嵌套方形。",
    children: [
      ...StudyIntro({ id: "echo", index: "06", title: "Echo", caption: "A shape repeats until it disappears." }),
      rect({ id: "echo-1", frame: [500, 120, 400, 400], style: { fill: theme.colors.cobalt!, stroke: "none" } }),
      rect({ id: "echo-2", frame: [580, 200, 240, 240], style: { fill: theme.colors.vermilion!, stroke: "none" } }),
      rect({ id: "echo-3", frame: [660, 280, 80, 80], style: { fill: theme.colors.ink!, stroke: "none" } }),
    ],
  });
}

export function sunSlide() {
  return StudySlide({
    id: "sun",
    index: "07",
    title: "Sun",
    page: "09",
    notes: "Sun：白底上的朱红圆。",
    children: [
      ...StudyIntro({ id: "sun", index: "07", title: "Sun", caption: "A warm center on white." }),
      ellipse({ id: "sun-disc", frame: [460, 160, 360, 360], style: { fill: theme.colors.vermilion!, stroke: "none" } }),
    ],
  });
}

function archCommands(w: number, h: number, t: number): PathCommand[] {
  const r = w / 2;
  const ri = r - t;
  const k = 0.5523;
  return [
    { type: "M", x: 0, y: h },
    { type: "L", x: 0, y: r },
    { type: "C", c1x: 0, c1y: r - k * r, c2x: r - k * r, c2y: 0, x: r, y: 0 },
    { type: "C", c1x: r + k * r, c1y: 0, c2x: w, c2y: r - k * r, x: w, y: r },
    { type: "L", x: w, y: h },
    { type: "L", x: w - t, y: h },
    { type: "L", x: w - t, y: r },
    { type: "C", c1x: w - t, c1y: r - k * ri, c2x: r + k * ri, c2y: t, x: r, y: t },
    { type: "C", c1x: r - k * ri, c1y: t, c2x: t, c2y: r - k * ri, x: t, y: r },
    { type: "L", x: t, y: h },
    { type: "Z" },
  ];
}

export function archSlide() {
  return StudySlide({
    id: "arch",
    index: "08",
    title: "Arch",
    page: "10",
    notes: "Arch：两个交叠的自定义拱形。",
    children: [
      ...StudyIntro({ id: "arch", index: "08", title: "Arch", caption: "Two curves share a single base." }),
      path({ id: "arch-outer", frame: [530, 160, 420, 380], viewBox: { width: 420, height: 380 }, commands: archCommands(420, 380, 56), style: { fill: theme.colors.cobalt!, stroke: "none" } }),
      path({ id: "arch-inner", frame: [614, 244, 252, 296], viewBox: { width: 252, height: 296 }, commands: archCommands(252, 296, 56), style: { fill: theme.colors.vermilion!, stroke: "none" } }),
    ],
  });
}

function petalCommands(cx: number, cy: number, angle: number, length: number, width: number): PathCommand[] {
  const rotate = (x: number, y: number) => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: cx + x * cos - y * sin, y: cy + x * sin + y * cos };
  };
  const base = rotate(0, 0);
  const c1 = rotate(-width, -length * 0.35);
  const c2 = rotate(-width, -length * 0.8);
  const tip = rotate(0, -length);
  const c3 = rotate(width, -length * 0.8);
  const c4 = rotate(width, -length * 0.35);
  return [
    { type: "M", x: base.x, y: base.y },
    { type: "C", c1x: c1.x, c1y: c1.y, c2x: c2.x, c2y: c2.y, x: tip.x, y: tip.y },
    { type: "C", c1x: c3.x, c1y: c3.y, c2x: c4.x, c2y: c4.y, x: base.x, y: base.y },
    { type: "Z" },
  ];
}

export function bloomSlide() {
  const cx = 740;
  const cy = 350;
  const colors = [theme.colors.cobalt!, theme.colors.vermilion!, theme.colors.aqua!, theme.colors.violet!];
  return StudySlide({
    id: "bloom",
    index: "09",
    title: "Bloom",
    page: "11",
    background: theme.colors.lilacTint,
    notes: "Bloom：浅紫底上的四片纯色花瓣。",
    children: [
      ...StudyIntro({ id: "bloom", index: "09", title: "Bloom", caption: "Four petals turn around a center." }),
      ...colors.map((color, i) => path({
        id: `bloom-petal-${i}`,
        frame: [0, 0, 1280, 720],
        viewBox: { width: 1280, height: 720 },
        commands: petalCommands(cx, cy, (i * Math.PI) / 2, 210, 105),
        style: { fill: color, stroke: "none" },
      })),
    ],
  });
}
