import { line, path, rect, text, type FillValue } from "@faslide/sdk";
import { polylineCommands } from "../lib/math";
import { superformulaPoints } from "../lib/superformula";
import theme from "../theme";
import { PLATE, plateSlide } from "../ui/frame";
import { platePanel } from "../ui/marks";

const COLS = 4;
const ROWS = 3;
const CELL_W = PLATE.width / COLS;
const CELL_H = PLATE.height / ROWS;
const FIT_RADIUS = 64;
const M_VALUES = [3, 5, 6, 8] as const;
const N1_VALUES = [0.35, 0.8, 1.8] as const;
const N_FIXED = 7;

function fillForColumn(column: number): FillValue {
  if (column === 0) return theme.colors.ultraSoft!;
  if (column === 2) return theme.colors.vermilionSoft!;
  if (column === 3) return theme.colors.ultra!;
  return "none";
}

export function superformulaSlide() {
  const cells = [];
  let index = 0;
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      index += 1;
      const cx = PLATE.x + CELL_W * (col + 0.5);
      const cy = PLATE.y + CELL_H * row + 82;
      const m = M_VALUES[col]!;
      const n1 = N1_VALUES[row]!;
      const points = superformulaPoints(cx, cy, FIT_RADIUS, { m, n1, n2: N_FIXED, n3: N_FIXED }, 200);
      const fill = fillForColumn(col);
      cells.push(path({
        id: `superformula-shape-${index}`,
        frame: [0, 0, 1200, 800],
        viewBox: { width: 1200, height: 800 },
        commands: polylineCommands(points, true),
        style: {
          fill,
          stroke: col === 3 ? { color: theme.colors.white!, width: 1.4 } : { color: theme.colors.ink!, width: 1.9, linejoin: "round" },
        },
      }));
      cells.push(text({
        id: `superformula-label-${index}`,
        frame: [PLATE.x + CELL_W * col, PLATE.y + CELL_H * row + 162, CELL_W, 16],
        text: `m ${m} · n₁ ${n1}`,
        textStyle: { base: theme.textStyles.tiny, fontSize: 10, color: theme.colors.muted, letterSpacing: 0.6 },
        textAlign: "center",
      }));
    }
  }

  const separators = [
    ...[1, 2, 3].map((col) => line({
      id: `superformula-sep-v-${col}`,
      from: [PLATE.x + CELL_W * col, PLATE.y],
      to: [PLATE.x + CELL_W * col, PLATE.y + PLATE.height],
      style: { stroke: { color: theme.colors.line!, width: 1 } },
    })),
    ...[1, 2].map((row) => line({
      id: `superformula-sep-h-${row}`,
      from: [PLATE.x, PLATE.y + CELL_H * row],
      to: [PLATE.x + PLATE.width, PLATE.y + CELL_H * row],
      style: { stroke: { color: theme.colors.line!, width: 1 } },
    })),
  ];

  return plateSlide({
    id: "superformula",
    page: "09 / 12",
    fig: "08",
    title: "SUPERFORMULA",
    cnTitle: "超公式",
    phrase: "m 与 n₁ 扫出的 12 种形态",
    footerRight: "FASLIDE — CURVA / 08",
    notes: "Twelve superformula shapes after Johan Gielis. Columns vary m over 3, 5, 6 and 8; rows vary n1 over 0.35, 0.8 and 1.8, with n2 and n3 fixed at 7. Every shape is normalized to a 64 px maximum radius.",
    children: [
      ...platePanel({ id: "superformula", fill: theme.colors.white! }),
      ...separators,
      ...cells,
      rect({ id: "superformula-frame", frame: [PLATE.x, PLATE.y, PLATE.width, PLATE.height], style: { fill: "none", stroke: { color: theme.colors.ink!, width: 1.2 } } }),
    ],
  });
}
