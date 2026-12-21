export interface PresetShapePath {
  d: string;
  fill: string | null;
  stroke: boolean;
}

export function shapePaths(
  shapeName: string,
  width: number,
  height: number,
  adjustments?: readonly number[] | Record<string, number>,
): PresetShapePath[] | null;

export function shapeMenuIcon(
  shapeName: string,
  options?: { size?: number; pad?: number },
): string;
