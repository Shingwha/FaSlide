import { path, rect, type AnimationSpec, type ColorValue, type PathCommand } from "@faslide/sdk";
import { flowStreamlines, type StreamTone } from "../lib/flow";
import { polylineCommands } from "../lib/math";
import theme from "../theme";
import { PLATE, plateSlide } from "../ui/frame";
import { platePanel, scaleBar } from "../ui/marks";

const TONE_COLORS: Record<StreamTone, `#${string}`> = {
  ink: "#111214",
  ultra: "#2140FF",
  vermilion: "#FF4A1F",
};

function streamPaths() {
  const bounds = { x: PLATE.x, y: PLATE.y, width: PLATE.width, height: PLATE.height };
  const lines = flowStreamlines(bounds, { cols: 16, rows: 8, step: 4.4, maxSteps: 140 });
  const groups = new Map<string, { key: string; batch: number; tone: StreamTone; width: number; opacity: number; commands: PathCommand[] }>();

  for (const line of lines) {
    const key = `${line.batch}-${line.tone}-${line.width}-${line.opacity}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, batch: line.batch, tone: line.tone, width: line.width, opacity: line.opacity, commands: [] };
      groups.set(key, group);
    }
    group.commands.push(...polylineCommands(line.points));
  }

  const ordered = [...groups.values()].sort(
    (left, right) => left.batch - right.batch || left.tone.localeCompare(right.tone) || left.opacity - right.opacity,
  );
  let firstOfBatchZero = true;
  return ordered.map((group) => {
    let animation: AnimationSpec;
    if (group.batch === 0) {
      animation = firstOfBatchZero
        ? { effect: "fadeIn", start: "onClick", duration: 420 }
        : { effect: "fadeIn", start: "withPrevious", duration: 420 };
      firstOfBatchZero = false;
    } else {
      animation = { effect: "fadeIn", start: "withPrevious", delay: group.batch * 340, duration: 420 };
    }
    const color: ColorValue = TONE_COLORS[group.tone];
    return path({
      id: `flow-${group.key}`,
      frame: [0, 0, 1200, 800],
      viewBox: { width: 1200, height: 800 },
      commands: group.commands,
      style: { fill: "none", stroke: { color, width: group.width, opacity: group.opacity, linecap: "round", linejoin: "round" } },
      animation,
    });
  });
}

function plateGrid() {
  const nodes = [];
  const stepX = PLATE.width / 20;
  const stepY = PLATE.height / 12;
  for (let column = 1; column < 20; column++) {
    nodes.push(rect({
      id: `flow-grid-v-${column}`,
      frame: [PLATE.x + column * stepX, PLATE.y + 1, 1, PLATE.height - 2],
      style: { fill: "#D8DDE6", stroke: "none" },
    }));
  }
  for (let row = 1; row < 12; row++) {
    nodes.push(rect({
      id: `flow-grid-h-${row}`,
      frame: [PLATE.x + 1, PLATE.y + row * stepY, PLATE.width - 2, 1],
      style: { fill: "#D8DDE6", stroke: "none" },
    }));
  }
  return nodes;
}

export function flowSlide() {
  return plateSlide({
    id: "flow",
    page: "02 / 12",
    fig: "01",
    title: "FLOW FIELD",
    cnTitle: "流场",
    phrase: "流函数的 128 条 RK4 流线",
    footerRight: "FASLIDE — CURVA / 01",
    notes: "Click once: streamlines enter in three passes. Each line is a fourth-order Runge-Kutta integral of the unit velocity field derived from the stream function psi.",
    children: [
      ...platePanel({ id: "flow", fill: theme.colors.panel! }),
      ...plateGrid(),
      ...streamPaths(),
      rect({ id: "flow-scale-box", frame: [PLATE.x + 14, PLATE.y + PLATE.height - 52, 330, 40], style: { fill: theme.colors.white, stroke: { color: theme.colors.ink!, width: 0.9 } } }),
      ...scaleBar({ id: "flow-scale", x: PLATE.x + 26, y: PLATE.y + PLATE.height - 36, length: 200, label: "200 px / 128 STREAMLINES / RK4 STEP 4.4", color: theme.colors.ink!, textColor: theme.colors.inkSoft! }),
    ],
  });
}
