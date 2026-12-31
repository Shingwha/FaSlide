import type { PatternPreset } from "@faslide/contracts";

const BAYER8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

function blankTile(): boolean[][] {
  return Array.from({ length: 8 }, () => Array<boolean>(8).fill(false));
}

function fillTile(rule: (x: number, y: number) => boolean): boolean[][] {
  const tile = blankTile();
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) tile[y]![x] = rule(x, y);
  return tile;
}

/** Approximate OOXML preset patterns as deterministic 8×8 tiles for browser preview. */
function tileFor(name: PatternPreset): boolean[][] {
  const pct = /^pct(\d+)$/.exec(name);
  if (pct) {
    const count = Math.round((64 * Number(pct[1])) / 100);
    return fillTile((x, y) => BAYER8[y]![x]! < count);
  }
  switch (name) {
    case "horz": return fillTile((_x, y) => y % 4 === 0);
    case "vert": return fillTile((x, _y) => x % 4 === 0);
    case "ltHorz": return fillTile((_x, y) => y % 8 === 0);
    case "ltVert": return fillTile((x, _y) => x % 8 === 0);
    case "dkHorz": return fillTile((_x, y) => y % 4 < 2);
    case "dkVert": return fillTile((x, _y) => x % 4 < 2);
    case "narHorz": return fillTile((_x, y) => y % 2 === 0);
    case "narVert": return fillTile((x, _y) => x % 2 === 0);
    case "dashHorz": return fillTile((x, y) => y % 4 === 0 && x % 4 < 2);
    case "dashVert": return fillTile((x, y) => x % 4 === 0 && y % 4 < 2);
    case "cross": return fillTile((x, y) => x % 4 === 0 || y % 4 === 0);
    case "diagCross": return fillTile((x, y) => (x + y) % 4 === 0 || (x - y + 8) % 4 === 0);
    case "dnDiag": return fillTile((x, y) => (x - y + 8) % 4 === 0);
    case "upDiag": return fillTile((x, y) => (x + y) % 4 === 0);
    case "ltDnDiag": return fillTile((x, y) => (x - y + 8) % 8 === 0);
    case "ltUpDiag": return fillTile((x, y) => (x + y) % 8 === 0);
    case "dkDnDiag": return fillTile((x, y) => (x - y + 8) % 4 < 2);
    case "dkUpDiag": return fillTile((x, y) => (x + y) % 4 < 2);
    case "wdDnDiag": return fillTile((x, y) => (x - y + 8) % 8 < 2);
    case "wdUpDiag": return fillTile((x, y) => (x + y) % 8 < 2);
    case "dashDnDiag": return fillTile((x, y) => (x - y + 8) % 4 === 0 && x % 2 === 0);
    case "dashUpDiag": return fillTile((x, y) => (x + y) % 4 === 0 && x % 2 === 0);
    case "smCheck": return fillTile((x, y) => (x + y) % 2 === 0);
    case "lgCheck": return fillTile((x, y) => (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0);
    case "smGrid": return fillTile((x, y) => x % 4 === 0 || y % 4 === 0);
    case "lgGrid": return fillTile((x, y) => x % 8 === 0 || y % 8 === 0);
    case "dotGrid": return fillTile((x, y) => x % 4 === 0 && y % 4 === 0);
    case "smConfetti": return fillTile((x, y) => BAYER8[y]![x]! < 8);
    case "lgConfetti": return fillTile((x, y) => BAYER8[y]![x]! < 16);
    case "horzBrick": return fillTile((x, y) => y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 4) % 8 === 0);
    case "diagBrick": return fillTile((x, y) => (x + y) % 4 === 0 || (x - y + 8) % 8 === 0);
    case "solidDmnd": return fillTile((x, y) => Math.abs((x % 4) - 2) + Math.abs((y % 4) - 2) <= 1);
    case "openDmnd": return fillTile((x, y) => Math.abs((x % 4) - 2) + Math.abs((y % 4) - 2) === 1);
    case "dotDmnd": return fillTile((x, y) => x % 4 === 2 && y % 4 === 2);
    case "plaid": return fillTile((x, y) => x % 4 < 2 || y % 4 < 2);
    case "sphere": return fillTile((x, y) => x % 4 === 0 && y % 4 === 0);
    case "weave": return fillTile((x, y) => (Math.floor(x / 2) + Math.floor(y / 2)) % 2 === 0);
    case "divot": return fillTile((x, y) => (x + y) % 4 === 0 && x % 2 === 0);
    case "shingle": return fillTile((x, y) => y % 4 === 0 || (x + (y < 4 ? 0 : 4)) % 8 === 0);
    case "wave": {
      const offsets = [0, 0, 1, 1, 0, 0, 7, 7];
      return fillTile((x, y) => (x + offsets[y]!) % 4 === 0);
    }
    case "trellis": return fillTile((x, y) => (x + y) % 4 === 0 || (x - y + 8) % 4 === 2);
    case "zigZag": return fillTile((x, y) => (x + y) % 4 < 2 || (x - y + 8) % 4 < 2);
    default: return blankTile();
  }
}

export function patternDef(pattern: PatternPreset, foreground: string, background: string, id: string): string {
  const tile = tileFor(pattern);
  let d = "";
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) if (tile[y]![x]) d += `M${x} ${y}h1v1h-1z`;
  }
  return (
    `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse">` +
    `<rect width="8" height="8" fill="${background}"/>` +
    (d ? `<path d="${d}" fill="${foreground}"/>` : "") +
    `</pattern>`
  );
}
