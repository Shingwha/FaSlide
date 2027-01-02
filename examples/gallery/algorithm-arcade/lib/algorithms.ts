export interface Point {
  x: number;
  y: number;
}

export interface QuickFrame {
  values: number[];
  pivot: number;
  low: number;
  high: number;
}

export interface BinaryStep {
  low: number;
  high: number;
  mid: number;
  value: number;
  found: boolean;
}

export interface TreeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  depth: number;
}

export function bubbleFrames(input: readonly number[]): number[][] {
  const values = [...input];
  const frames = [[...values]];
  for (let pass = 0; pass < values.length - 1; pass += 1) {
    let swapped = false;
    for (let index = 0; index < values.length - 1 - pass; index += 1) {
      if (values[index]! > values[index + 1]!) {
        [values[index], values[index + 1]] = [values[index + 1]!, values[index]!];
        swapped = true;
      }
    }
    frames.push([...values]);
    if (!swapped) break;
  }
  return frames;
}

export function quickFrames(input: readonly number[]): QuickFrame[] {
  const values = [...input];
  const frames: QuickFrame[] = [{ values: [...values], pivot: -1, low: 0, high: values.length - 1 }];

  function sort(low: number, high: number): void {
    if (low >= high) return;
    const pivotValue = values[high]!;
    let store = low;
    for (let scan = low; scan < high; scan += 1) {
      if (values[scan]! < pivotValue) {
        [values[store], values[scan]] = [values[scan]!, values[store]!];
        store += 1;
      }
    }
    [values[store], values[high]] = [values[high]!, values[store]!];
    frames.push({ values: [...values], pivot: store, low, high: store });
    sort(low, store - 1);
    sort(store + 1, high);
  }

  sort(0, values.length - 1);
  return frames;
}

export function lifeFrames(rows = 8, columns = 14, generations = 4): boolean[][][] {
  let grid = Array.from({ length: rows }, () => Array<boolean>(columns).fill(false));
  const seed: Point[] = [
    { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 },
    { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 },
    { x: 6, y: 2 }, { x: 10, y: 5 }, { x: 11, y: 5 }, { x: 11, y: 6 },
  ];
  for (const cell of seed) grid[cell.y]![cell.x] = true;

  const frames: boolean[][][] = [];
  for (let generation = 0; generation < generations; generation += 1) {
    frames.push(grid.map((row) => [...row]));
    const next = Array.from({ length: rows }, () => Array<boolean>(columns).fill(false));
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        let neighbors = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < columns && ny >= 0 && ny < rows && grid[ny]![nx]) neighbors += 1;
          }
        }
        const alive = grid[y]![x] === true;
        next[y]![x] = neighbors === 3 || (alive && neighbors === 2);
      }
    }
    grid = next;
  }
  return frames;
}

const MAZE = [
  "###########",
  "#S....#...#",
  "#.##..#.#.#",
  "#.....#.#.#",
  "#.#####.#.#",
  "#.......#E#",
  "###########",
];

export function mazePath(): Point[] {
  const rows = MAZE.length;
  const columns = MAZE[0]!.length;
  const start = { x: 1, y: 1 };
  const queue: Point[] = [start];
  const visited = new Set<string>([`${start.x},${start.y}`]);
  const parent = new Map<string, Point>();

  while (queue.length) {
    const current = queue.shift()!;
    if (MAZE[current.y]![current.x] === "E") {
      const path: Point[] = [current];
      let cursor = current;
      while (cursor.x !== start.x || cursor.y !== start.y) {
        const previous = parent.get(`${cursor.x},${cursor.y}`);
        if (!previous) break;
        path.unshift(previous);
        cursor = previous;
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
      const next = { x: current.x + dx, y: current.y + dy };
      const key = `${next.x},${next.y}`;
      if (next.y < 0 || next.y >= rows || next.x < 0 || next.x >= columns) continue;
      if (MAZE[next.y]![next.x] === "#" || visited.has(key)) continue;
      visited.add(key);
      parent.set(key, current);
      queue.push(next);
    }
  }
  return [];
}

export function binarySteps(values: readonly number[], target: number): BinaryStep[] {
  const steps: BinaryStep[] = [];
  let low = 0;
  let high = values.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const value = values[mid]!;
    steps.push({ low, high, mid, value, found: value === target });
    if (value === target) break;
    if (value < target) low = mid + 1;
    else high = mid - 1;
  }
  return steps;
}

export function recursionSegments(depth = 5): TreeSegment[] {
  const segments: TreeSegment[] = [];
  function grow(x: number, y: number, length: number, angle: number, level: number): void {
    if (level > depth) return;
    const radians = (angle * Math.PI) / 180;
    const x2 = x + Math.cos(radians) * length;
    const y2 = y + Math.sin(radians) * length;
    segments.push({ x1: x, y1: y, x2, y2, depth: level });
    grow(x2, y2, length * 0.72, angle - 27, level + 1);
    grow(x2, y2, length * 0.72, angle + 27, level + 1);
  }
  grow(0, 0, 132, -90, 1);
  return segments;
}
