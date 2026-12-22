import { path, type AuthorChild, type AuthorChildren, type ColorValue, type PathCommand } from "@faslide/sdk";
import { seeded } from "./math";

interface IsoPoint {
  x: number;
  y: number;
}

interface VoxelCityOptions {
  id: string;
  originX: number;
  originY: number;
  grid: number;
  tileWidth: number;
  tileHeight: number;
  cubeHeight: number;
  palette: readonly ColorValue[];
  seed?: number;
}

export function voxelCity({ id, originX, originY, grid, tileWidth, tileHeight, cubeHeight, palette, seed = 79 }: VoxelCityOptions): AuthorChildren {
  const random = seeded(seed);
  const project = (x: number, y: number, z: number): IsoPoint => ({
    x: originX + (x - y) * tileWidth / 2,
    y: originY + (x + y) * tileHeight / 2 - z * cubeHeight,
  });
  const face = (faceId: string, points: IsoPoint[], color: ColorValue, opacity: number): AuthorChild => {
    const commands: PathCommand[] = points.map((point, index) => index === 0 ? { type: "M", x: point.x, y: point.y } : { type: "L", x: point.x, y: point.y });
    commands.push({ type: "Z" });
    return path({
      id: `${id}-${faceId}`,
      frame: [0, 0, 1280, 720],
      viewBox: { width: 1280, height: 720 },
      commands,
      style: { fill: { color, opacity }, stroke: "none" },
    });
  };
  const cubes: Array<{ x: number; y: number; z: number }> = [];
  for (let y = 0; y < grid; y++) {
    for (let x = 0; x < grid; x++) {
      const wave = Math.sin(x * 0.72 + seed) + Math.cos(y * 0.61 - seed * 0.2) + Math.sin((x + y) * 0.35);
      const height = 1 + Math.max(0, Math.min(4, Math.floor((wave + 3) / 6 * 4)));
      if (random() < 0.08) continue;
      for (let z = 0; z < height; z++) cubes.push({ x, y, z });
    }
  }
  cubes.sort((left, right) => (left.x + left.y + left.z * 0.01) - (right.x + right.y + right.z * 0.01));
  const out: AuthorChild[] = [];
  cubes.forEach((cube, index) => {
    const { x, y, z } = cube;
    const top = [project(x, y, z + 1), project(x + 1, y, z + 1), project(x + 1, y + 1, z + 1), project(x, y + 1, z + 1)];
    const left = [project(x, y + 1, z + 1), project(x + 1, y + 1, z + 1), project(x + 1, y + 1, z), project(x, y + 1, z)];
    const right = [project(x + 1, y, z + 1), project(x + 1, y + 1, z + 1), project(x + 1, y + 1, z), project(x + 1, y, z)];
    const color = palette[(x + y + z) % palette.length]!;
    out.push(face(`voxel-${index}-left`, left, color, 0.42));
    out.push(face(`voxel-${index}-right`, right, color, 0.62));
    out.push(face(`voxel-${index}-top`, top, color, 0.9));
  });
  return out;
}
